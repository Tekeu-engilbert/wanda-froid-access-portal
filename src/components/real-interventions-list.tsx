import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { canManageBusinessRecords } from "@/lib/role-access";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

type InterventionRow = Tables<"interventions">;
type InterventionInsert = TablesInsert<"interventions">;
type ClientOption = { id: string; display_name: string };
type SiteOption = { id: string; client_id: string; name: string; city: string };
type EquipmentOption = { id: string; client_id: string; site_id: string | null; asset_code: string; designation: string; status: string };
type TechnicianOption = { id: string; prenom: string | null; nom: string | null };

const statusLabels: Record<string, string> = {
  planifiee: "Planifiée", confirmee: "Confirmée", en_route: "En route",
  en_cours: "En cours", en_attente: "En attente", terminee: "Terminée", annulee: "Annulée",
};
const urgencyLabels: Record<string, string> = { normale: "Normale", urgente: "Urgente", critique: "Critique" };
const typeLabels: Record<string, string> = {
  depannage: "Dépannage", diagnostic: "Diagnostic", maintenance_preventive: "Maintenance préventive",
  installation: "Installation", controle: "Contrôle", autre: "Autre",
};
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
const technicianName = (t: TechnicianOption) => [t.prenom, t.nom].filter(Boolean).join(" ") || "Technicien";

export function RealInterventionsList() {
  const { roles } = useRole();
  const canCreate = canManageBusinessRecords(roles);
  const isTechnicianOnly = roles.includes("technicien") && !roles.some((r) => r === "admin" || r === "secretaire");
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("tous");
  const [urgency, setUrgency] = useState("tous");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    client_id: "", site_id: "", equipment_id: "", title: "", description: "",
    intervention_type: "depannage", urgency: "normale", planned_date: today(),
    start_time: "08:00", end_time: "09:00", assigned_technician_id: "",
    internal_notes: "",
  });

  const authQuery = useQuery({
    queryKey: ["auth", "current-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error("Session expirée. Reconnectez-vous.");
      return data.user;
    },
    staleTime: 60_000,
  });
  const clientsQuery = useQuery({
    queryKey: ["business", "clients", "active-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id,display_name").eq("status", "actif").order("display_name");
      if (error) throw error;
      return data as ClientOption[];
    },
    enabled: showForm && canCreate,
  });
  const sitesQuery = useQuery({
    queryKey: ["business", "intervention-sites", form.client_id],
    queryFn: async () => {
      const { data, error } = await supabase.from("client_sites").select("id,client_id,name,city").eq("client_id", form.client_id).eq("status", "actif").order("name");
      if (error) throw error;
      return data as SiteOption[];
    },
    enabled: showForm && !!form.client_id,
  });
  const equipmentQuery = useQuery({
    queryKey: ["business", "intervention-equipment", form.client_id, form.site_id],
    queryFn: async () => {
      let request = supabase.from("equipments").select("id,client_id,site_id,asset_code,designation,status").eq("client_id", form.client_id).neq("status", "retire");
      if (form.site_id) request = request.or(`site_id.eq.${form.site_id},site_id.is.null`);
      const { data, error } = await request.order("designation");
      if (error) throw error;
      return data as EquipmentOption[];
    },
    enabled: showForm && !!form.client_id,
  });
  const techniciansQuery = useQuery({
    queryKey: ["business", "active-technicians"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_active_technicians");
      if (error) throw error;
      return (data ?? []) as TechnicianOption[];
    },
    enabled: showForm && canCreate && !isTechnicianOnly,
  });
  const interventionsQuery = useQuery({
    queryKey: ["business", "interventions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("interventions").select("*").order("planned_start", { ascending: true });
      if (error) throw error;
      return data as InterventionRow[];
    },
  });
  const labelsQuery = useQuery({
    queryKey: ["business", "interventions", "labels"],
    queryFn: async () => {
      const [clients, sites, equipment, profiles] = await Promise.all([
        supabase.from("clients").select("id,display_name"),
        supabase.from("client_sites").select("id,name"),
        supabase.from("equipments").select("id,asset_code,designation"),
        supabase.from("profiles").select("id,prenom,nom"),
      ]);
      const error = clients.error || sites.error || equipment.error || profiles.error;
      if (error) throw error;
      return {
        clients: new Map((clients.data ?? []).map((x) => [x.id, x.display_name])),
        sites: new Map((sites.data ?? []).map((x) => [x.id, x.name])),
        equipment: new Map((equipment.data ?? []).map((x) => [x.id, `${x.asset_code} · ${x.designation}`])),
        technicians: new Map((profiles.data ?? []).map((x) => [x.id, [x.prenom, x.nom].filter(Boolean).join(" ") || "Technicien"])),
      };
    },
  });

  const createIntervention = useMutation({
    mutationFn: async () => {
      const user = authQuery.data;
      if (!user) throw new Error("Session expirée. Reconnectez-vous.");
      if (new Date(`${form.planned_date}T${form.end_time}:00`) <= new Date(`${form.planned_date}T${form.start_time}:00`)) {
        throw new Error("L'heure de fin doit être postérieure à l'heure de début.");
      }
      const payload: InterventionInsert = {
        client_id: form.client_id,
        site_id: form.site_id,
        equipment_id: form.equipment_id || null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        intervention_type: form.intervention_type,
        urgency: form.urgency,
        status: "planifiee",
        planned_start: new Date(`${form.planned_date}T${form.start_time}:00`).toISOString(),
        planned_end: new Date(`${form.planned_date}T${form.end_time}:00`).toISOString(),
        assigned_technician_id: isTechnicianOnly ? user.id : form.assigned_technician_id || null,
        internal_notes: form.internal_notes.trim() || null,
      };
      const { data, error } = await supabase.from("interventions").insert(payload).select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions"] });
      setShowForm(false);
      setForm({ client_id: "", site_id: "", equipment_id: "", title: "", description: "", intervention_type: "depannage", urgency: "normale", planned_date: today(), start_time: "08:00", end_time: "09:00", assigned_technician_id: "", internal_notes: "" });
      toast.success("Intervention enregistrée dans la base partagée.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer l'intervention."),
  });

  const rows = useMemo(() => (interventionsQuery.data ?? []).filter((i) =>
    (status === "tous" || i.status === status)
    && (urgency === "tous" || i.urgency === urgency)
    && [i.reference, i.title, i.description ?? ""].join(" ").toLocaleLowerCase("fr-FR").includes(search.trim().toLocaleLowerCase("fr-FR"))
  ), [interventionsQuery.data, search, status, urgency]);

  const updateForm = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Interventions</h1><p className="mt-1 text-sm text-muted-foreground">Dossiers opérationnels synchronisés avec les clients, sites et équipements.</p></div>
      {canCreate && <Button onClick={() => setShowForm((v) => !v)}><Plus className="mr-2 h-4 w-4" />{showForm ? "Fermer" : "Nouvelle intervention"}</Button>}
    </div>

    {canCreate && showForm && <Card><CardContent className="p-5">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!form.client_id || !form.site_id || !form.title.trim() || !form.planned_date) { toast.error("Client, site, objet et date sont obligatoires."); return; } if (!isTechnicianOnly && form.assigned_technician_id === "") { toast.error("Affectez un technicien actif."); return; } createIntervention.mutate(); }}>
        <div className="space-y-1"><Label>Client *</Label><Select value={form.client_id} onValueChange={(v) => updateForm({ client_id: v, site_id: "", equipment_id: "" })}><SelectTrigger><SelectValue placeholder="Choisir un client actif" /></SelectTrigger><SelectContent>{(clientsQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.display_name}</SelectItem>)}</SelectContent></Select>{clientsQuery.isError && <p className="text-xs text-destructive">Impossible de charger les clients.</p>}</div>
        <div className="space-y-1"><Label>Site *</Label><Select value={form.site_id} onValueChange={(v) => updateForm({ site_id: v, equipment_id: "" })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Choisir un site actif" /></SelectTrigger><SelectContent>{(sitesQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.name} · {x.city}</SelectItem>)}</SelectContent></Select>{sitesQuery.isError && <p className="text-xs text-destructive">Impossible de charger les sites.</p>}</div>
        <div className="space-y-1"><Label>Équipement (facultatif)</Label><Select value={form.equipment_id || "aucun"} onValueChange={(v) => updateForm({ equipment_id: v === "aucun" ? "" : v })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Associer un équipement" /></SelectTrigger><SelectContent><SelectItem value="aucun">Aucun équipement précis</SelectItem>{(equipmentQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.asset_code} · {x.designation}</SelectItem>)}</SelectContent></Select>{equipmentQuery.isError && <p className="text-xs text-destructive">Impossible de charger les équipements.</p>}</div>
        <div className="space-y-1"><Label>Objet *</Label><Input required maxLength={180} value={form.title} onChange={(e) => updateForm({ title: e.target.value })} placeholder="Ex. : panne chambre froide" /></div>
        <div className="space-y-1"><Label>Type *</Label><Select value={form.intervention_type} onValueChange={(v) => updateForm({ intervention_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(typeLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Urgence *</Label><Select value={form.urgency} onValueChange={(v) => updateForm({ urgency: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(urgencyLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Date prévue *</Label><Input type="date" required value={form.planned_date} onChange={(e) => updateForm({ planned_date: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Début *</Label><Input type="time" required value={form.start_time} onChange={(e) => updateForm({ start_time: e.target.value })} /></div><div className="space-y-1"><Label>Fin *</Label><Input type="time" required value={form.end_time} onChange={(e) => updateForm({ end_time: e.target.value })} /></div></div>
        {!isTechnicianOnly && <div className="space-y-1"><Label>Technicien *</Label><Select value={form.assigned_technician_id} onValueChange={(v) => updateForm({ assigned_technician_id: v })}><SelectTrigger><SelectValue placeholder="Affecter un technicien" /></SelectTrigger><SelectContent>{(techniciansQuery.data ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{technicianName(t)}</SelectItem>)}</SelectContent></Select>{techniciansQuery.isError && <p className="text-xs text-destructive">Impossible de charger les techniciens.</p>}</div>}
        <div className="space-y-1 sm:col-span-2"><Label>Description</Label><Input maxLength={2000} value={form.description} onChange={(e) => updateForm({ description: e.target.value })} placeholder="Précisions utiles pour l'intervention" /></div>
        <div className="space-y-1 sm:col-span-2"><Label>Notes internes</Label><Input maxLength={2000} value={form.internal_notes} onChange={(e) => updateForm({ internal_notes: e.target.value })} placeholder="Visible uniquement par le personnel habilité" /></div>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" disabled={createIntervention.isPending || clientsQuery.isPending || sitesQuery.isPending || (!isTechnicianOnly && techniciansQuery.isPending)}>{createIntervention.isPending ? "Enregistrement…" : "Créer l'intervention"}</Button><Button type="button" variant="outline" disabled={createIntervention.isPending} onClick={() => setShowForm(false)}>Annuler</Button></div>
      </form>
    </CardContent></Card>}

    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher par référence ou objet…" aria-label="Rechercher une intervention" className="bg-card pl-8" /></div>
      <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filtrer par statut" className="bg-card sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les statuts</SelectItem>{Object.entries(statusLabels).map(([v,l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
      <Select value={urgency} onValueChange={setUrgency}><SelectTrigger aria-label="Filtrer par urgence" className="bg-card sm:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Toutes urgences</SelectItem>{Object.entries(urgencyLabels).map(([v,l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
    {interventionsQuery.isPending ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement des interventions…</CardContent></Card>
      : interventionsQuery.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger les interventions.</p><p className="text-sm text-muted-foreground">{interventionsQuery.error instanceof Error ? interventionsQuery.error.message : "Vérifiez vos droits et votre connexion."}</p><Button variant="outline" onClick={() => void interventionsQuery.refetch()}>Réessayer</Button></CardContent></Card>
      : <><p className="text-sm text-muted-foreground">{rows.length} intervention{rows.length > 1 ? "s" : ""} · données partagées</p><Card className="divide-y overflow-hidden p-0">
        {rows.length === 0 && <p className="p-8 text-center text-muted-foreground">Aucune intervention ne correspond aux filtres.</p>}
        {rows.map((i) => <Link key={i.id} to="/app/interventions/$id" params={{ id: i.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-muted/60">
          <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium text-navy">{i.reference} · {i.title}</span><span className="text-xs text-muted-foreground">{urgencyLabels[i.urgency]}</span></div>
            <p className="truncate text-sm text-muted-foreground">{labelsQuery.data?.clients.get(i.client_id) ?? "Client"} · {labelsQuery.data?.sites.get(i.site_id) ?? "Site"} · {i.equipment_id ? labelsQuery.data?.equipment.get(i.equipment_id) ?? "Équipement" : "Sans équipement"}</p>
            <p className="text-xs text-muted-foreground">{new Date(i.planned_start).toLocaleString("fr-FR")} · {labelsQuery.data?.technicians.get(i.assigned_technician_id ?? "") ?? "Non affectée"} · {statusLabels[i.status] ?? i.status}</p>
          </div><ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>)}
      </Card></>}
  </div>;
}      const [clients, sites, equipment, technicians] = await Promise.all([
        supabase.from("clients").select("id,display_name"),
        supabase.from("client_sites").select("id,name"),
        supabase.from("equipments").select("id,asset_code,designation"),
        supabase.rpc("list_active_technicians"),
      ]);
      const error = clients.error || sites.error || equipment.error || technicians.error;
      if (error) throw error;
      return {
        clients: new Map((clients.data ?? []).map((x) => [x.id, x.display_name])),
        sites: new Map((sites.data ?? []).map((x) => [x.id, x.name])),
        equipment: new Map((equipment.data ?? []).map((x) => [x.id, `${x.asset_code} · ${x.designation}`])),
        technicians: new Map((technicians.data ?? []).map((x) => [x.id, [x.prenom, x.nom].filter(Boolean).join(" ") || "Technicien"])),
      };
    },
  });
  const labelsQuery = useQuery({
    queryKey: ["business", "interventions", "labels"],
    queryFn: async () => {
      const [clients, sites, equipment, profiles] = await Promise.all([
        supabase.from("clients").select("id,display_name"),
        supabase.from("client_sites").select("id,name"),
        supabase.from("equipments").select("id,asset_code,designation"),
        supabase.from("profiles").select("id,prenom,nom"),
      ]);
      const error = clients.error || sites.error || equipment.error || profiles.error;
      if (error) throw error;
      return {
        clients: new Map((clients.data ?? []).map((x) => [x.id, x.display_name])),
        sites: new Map((sites.data ?? []).map((x) => [x.id, x.name])),
        equipment: new Map((equipment.data ?? []).map((x) => [x.id, `${x.asset_code} · ${x.designation}`])),
        technicians: new Map((profiles.data ?? []).map((x) => [x.id, [x.prenom, x.nom].filter(Boolean).join(" ") || "Technicien"])),
      };
    },
  });

  const createIntervention = useMutation({
    mutationFn: async () => {
      const user = authQuery.data;
      if (!user) throw new Error("Session expirée. Reconnectez-vous.");
      if (new Date(`${form.planned_date}T${form.end_time}:00`) <= new Date(`${form.planned_date}T${form.start_time}:00`)) {
        throw new Error("L'heure de fin doit être postérieure à l'heure de début.");
      }
      const payload: InterventionInsert = {
        client_id: form.client_id,
        site_id: form.site_id,
        equipment_id: form.equipment_id || null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        intervention_type: form.intervention_type,
        urgency: form.urgency,
        status: "planifiee",
        planned_start: new Date(`${form.planned_date}T${form.start_time}:00`).toISOString(),
        planned_end: new Date(`${form.planned_date}T${form.end_time}:00`).toISOString(),
        assigned_technician_id: isTechnicianOnly ? user.id : form.assigned_technician_id || null,
        internal_notes: form.internal_notes.trim() || null,
      };
      const { data, error } = await supabase.from("interventions").insert(payload).select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions"] });
      setShowForm(false);
      setForm({ client_id: "", site_id: "", equipment_id: "", title: "", description: "", intervention_type: "depannage", urgency: "normale", planned_date: today(), start_time: "08:00", end_time: "09:00", assigned_technician_id: "", internal_notes: "" });
      toast.success("Intervention enregistrée dans la base partagée.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer l'intervention."),
  });

  const rows = useMemo(() => (interventionsQuery.data ?? []).filter((i) =>
    (status === "tous" || i.status === status)
    && (urgency === "tous" || i.urgency === urgency)
    && [i.reference, i.title, i.description ?? ""].join(" ").toLocaleLowerCase("fr-FR").includes(search.trim().toLocaleLowerCase("fr-FR"))
  ), [interventionsQuery.data, search, status, urgency]);

  const updateForm = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Interventions</h1><p className="mt-1 text-sm text-muted-foreground">Dossiers opérationnels synchronisés avec les clients, sites et équipements.</p></div>
      {canCreate && <Button onClick={() => setShowForm((v) => !v)}><Plus className="mr-2 h-4 w-4" />{showForm ? "Fermer" : "Nouvelle intervention"}</Button>}
    </div>

    {canCreate && showForm && <Card><CardContent className="p-5">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!form.client_id || !form.site_id || !form.title.trim() || !form.planned_date) { toast.error("Client, site, objet et date sont obligatoires."); return; } if (!isTechnicianOnly && form.assigned_technician_id === "") { toast.error("Affectez un technicien actif."); return; } createIntervention.mutate(); }}>
        <div className="space-y-1"><Label>Client *</Label><Select value={form.client_id} onValueChange={(v) => updateForm({ client_id: v, site_id: "", equipment_id: "" })}><SelectTrigger><SelectValue placeholder="Choisir un client actif" /></SelectTrigger><SelectContent>{(clientsQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.display_name}</SelectItem>)}</SelectContent></Select>{clientsQuery.isError && <p className="text-xs text-destructive">Impossible de charger les clients.</p>}</div>
        <div className="space-y-1"><Label>Site *</Label><Select value={form.site_id} onValueChange={(v) => updateForm({ site_id: v, equipment_id: "" })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Choisir un site actif" /></SelectTrigger><SelectContent>{(sitesQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.name} · {x.city}</SelectItem>)}</SelectContent></Select>{sitesQuery.isError && <p className="text-xs text-destructive">Impossible de charger les sites.</p>}</div>
        <div className="space-y-1"><Label>Équipement (facultatif)</Label><Select value={form.equipment_id || "aucun"} onValueChange={(v) => updateForm({ equipment_id: v === "aucun" ? "" : v })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Associer un équipement" /></SelectTrigger><SelectContent><SelectItem value="aucun">Aucun équipement précis</SelectItem>{(equipmentQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.asset_code} · {x.designation}</SelectItem>)}</SelectContent></Select>{equipmentQuery.isError && <p className="text-xs text-destructive">Impossible de charger les équipements.</p>}</div>
        <div className="space-y-1"><Label>Objet *</Label><Input required maxLength={180} value={form.title} onChange={(e) => updateForm({ title: e.target.value })} placeholder="Ex. : panne chambre froide" /></div>
        <div className="space-y-1"><Label>Type *</Label><Select value={form.intervention_type} onValueChange={(v) => updateForm({ intervention_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(typeLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Urgence *</Label><Select value={form.urgency} onValueChange={(v) => updateForm({ urgency: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(urgencyLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Date prévue *</Label><Input type="date" required value={form.planned_date} onChange={(e) => updateForm({ planned_date: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Début *</Label><Input type="time" required value={form.start_time} onChange={(e) => updateForm({ start_time: e.target.value })} /></div><div className="space-y-1"><Label>Fin *</Label><Input type="time" required value={form.end_time} onChange={(e) => updateForm({ end_time: e.target.value })} /></div></div>
        {!isTechnicianOnly && <div className="space-y-1"><Label>Technicien *</Label><Select value={form.assigned_technician_id} onValueChange={(v) => updateForm({ assigned_technician_id: v })}><SelectTrigger><SelectValue placeholder="Affecter un technicien" /></SelectTrigger><SelectContent>{(techniciansQuery.data ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{technicianName(t)}</SelectItem>)}</SelectContent></Select>{techniciansQuery.isError && <p className="text-xs text-destructive">Impossible de charger les techniciens.</p>}</div>}
        <div className="space-y-1 sm:col-span-2"><Label>Description</Label><Input maxLength={2000} value={form.description} onChange={(e) => updateForm({ description: e.target.value })} placeholder="Précisions utiles pour l'intervention" /></div>
        <div className="space-y-1 sm:col-span-2"><Label>Notes internes</Label><Input maxLength={2000} value={form.internal_notes} onChange={(e) => updateForm({ internal_notes: e.target.value })} placeholder="Visible uniquement par le personnel habilité" /></div>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" disabled={createIntervention.isPending || clientsQuery.isPending || sitesQuery.isPending || (!isTechnicianOnly && techniciansQuery.isPending)}>{createIntervention.isPending ? "Enregistrement…" : "Créer l'intervention"}</Button><Button type="button" variant="outline" disabled={createIntervention.isPending} onClick={() => setShowForm(false)}>Annuler</Button></div>
      </form>
    </CardContent></Card>}

    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher par référence ou objet…" aria-label="Rechercher une intervention" className="bg-card pl-8" /></div>
      <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filtrer par statut" className="bg-card sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les statuts</SelectItem>{Object.entries(statusLabels).map(([v,l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
      <Select value={urgency} onValueChange={setUrgency}><SelectTrigger aria-label="Filtrer par urgence" className="bg-card sm:w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Toutes urgences</SelectItem>{Object.entries(urgencyLabels).map(([v,l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
    {interventionsQuery.isPending ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement des interventions…</CardContent></Card>
      : interventionsQuery.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger les interventions.</p><p className="text-sm text-muted-foreground">{interventionsQuery.error instanceof Error ? interventionsQuery.error.message : "Vérifiez vos droits et votre connexion."}</p><Button variant="outline" onClick={() => void interventionsQuery.refetch()}>Réessayer</Button></CardContent></Card>
      : <><p className="text-sm text-muted-foreground">{rows.length} intervention{rows.length > 1 ? "s" : ""} · données partagées</p><Card className="divide-y overflow-hidden p-0">
        {rows.length === 0 && <p className="p-8 text-center text-muted-foreground">Aucune intervention ne correspond aux filtres.</p>}
        {rows.map((i) => <Link key={i.id} to="/app/interventions/$id" params={{ id: i.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-muted/60">
          <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium text-navy">{i.reference} · {i.title}</span><span className="text-xs text-muted-foreground">{urgencyLabels[i.urgency]}</span></div>
            <p className="truncate text-sm text-muted-foreground">{labelsQuery.data?.clients.get(i.client_id) ?? "Client"} · {labelsQuery.data?.sites.get(i.site_id) ?? "Site"} · {i.equipment_id ? labelsQuery.data?.equipment.get(i.equipment_id) ?? "Équipement" : "Sans équipement"}</p>
            <p className="text-xs text-muted-foreground">{new Date(i.planned_start).toLocaleString("fr-FR")} · {labelsQuery.data?.technicians.get(i.assigned_technician_id ?? "") ?? "Non affectée"} · {statusLabels[i.status] ?? i.status}</p>
          </div><ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>)}
      </Card></>}
  </div>;
}
