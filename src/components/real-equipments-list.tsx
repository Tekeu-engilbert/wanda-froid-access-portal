import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { canManageCustomerRecords } from "@/lib/role-access";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function RealEquipmentsList() {
  const { roles } = useRole();
  const canManage = canManageCustomerRecords(roles);
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("tous");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ client_id: "", site_id: "", category: "Climatisation", designation: "", brand: "", model: "", serial_number: "", capacity_kw: "", installation_date: "" });
  const clientsQuery = useQuery({ queryKey: ["business", "clients", "select"], queryFn: async () => { const { data, error } = await supabase.from("clients").select("id,display_name,status").eq("status", "actif").order("display_name"); if (error) throw error; return data; } });
  const sitesQuery = useQuery({ queryKey: ["business", "sites", form.client_id], enabled: !!form.client_id, queryFn: async () => { const { data, error } = await supabase.from("client_sites").select("id,name,city").eq("client_id", form.client_id).eq("status", "actif").order("name"); if (error) throw error; return data; } });
  const allClientsQuery = useQuery({ queryKey: ["business", "clients", "labels"], queryFn: async () => { const { data, error } = await supabase.from("clients").select("id,display_name"); if (error) throw error; return data; } });
  const allSitesQuery = useQuery({ queryKey: ["business", "sites", "labels"], queryFn: async () => { const { data, error } = await supabase.from("client_sites").select("id,name,city"); if (error) throw error; return data; } });
  const equipmentsQuery = useQuery({ queryKey: ["business", "equipments"], queryFn: async () => { const { data, error } = await supabase.from("equipments").select("id,client_id,site_id,asset_code,category,designation,brand,model,serial_number,capacity_kw,installation_date,status,created_at,updated_at").order("created_at", { ascending: false }); if (error) throw error; return data; } });
  const createEquipment = useMutation({
    mutationFn: async () => { const { data, error } = await supabase.from("equipments").insert({ client_id: form.client_id, site_id: form.site_id || null, category: form.category, designation: form.designation.trim(), brand: form.brand.trim() || null, model: form.model.trim() || null, serial_number: form.serial_number.trim() || null, capacity_kw: form.capacity_kw ? Number(form.capacity_kw) : null, installation_date: form.installation_date || null }).select("id,client_id,site_id,asset_code,category,designation,brand,model,serial_number,capacity_kw,installation_date,status,created_at,updated_at").single(); if (error) throw error; return data; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "equipments"] }); await qc.invalidateQueries({ queryKey: ["business", "equipments", "client", form.client_id] }); setForm({ client_id: "", site_id: "", category: "Climatisation", designation: "", brand: "", model: "", serial_number: "", capacity_kw: "", installation_date: "" }); setShowForm(false); toast.success("Équipement enregistré dans la base partagée."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer l'équipement."),
  });
  const rows = useMemo(() => (equipmentsQuery.data ?? []).filter((item) => (status === "tous" || item.status === status) && [item.asset_code,item.designation,item.brand,item.model,item.serial_number].filter(Boolean).join(" ").toLocaleLowerCase("fr-FR").includes(query.trim().toLocaleLowerCase("fr-FR"))), [equipmentsQuery.data, query, status]);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Équipements</h1><p className="mt-1 text-sm text-muted-foreground">Parc matériel partagé et rattaché aux clients.</p></div>{canManage && <Button onClick={() => setShowForm((v) => !v)}><Plus className="mr-2 h-4 w-4" />{showForm ? "Fermer" : "Ajouter un équipement"}</Button>}</div>
    {canManage && showForm && <Card><CardContent className="p-5"><form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!form.client_id || !form.designation.trim()) { toast.error("Sélectionnez un client et indiquez la désignation."); return; } if (form.capacity_kw && (!Number.isFinite(Number(form.capacity_kw)) || Number(form.capacity_kw) < 0)) { toast.error("La puissance doit être un nombre positif."); return; } createEquipment.mutate(); }}>
      <div className="space-y-1"><Label>Client *</Label><Select value={form.client_id} onValueChange={(value) => setForm({ ...form, client_id: value, site_id: "" })}><SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger><SelectContent>{(clientsQuery.data ?? []).map((client) => <SelectItem key={client.id} value={client.id}>{client.display_name}</SelectItem>)}</SelectContent></Select>{clientsQuery.isError && <p className="text-xs text-destructive">Impossible de charger les clients.</p>}</div>
      <div className="space-y-1"><Label>Site</Label><Select value={form.site_id || "aucun"} onValueChange={(value) => setForm({ ...form, site_id: value === "aucun" ? "" : value })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Sélectionner un site" /></SelectTrigger><SelectContent><SelectItem value="aucun">Aucun site précisé</SelectItem>{(sitesQuery.data ?? []).map((site) => <SelectItem key={site.id} value={site.id}>{site.name} · {site.city}</SelectItem>)}</SelectContent></Select>{sitesQuery.isError && <p className="text-xs text-destructive">Impossible de charger les sites.</p>}</div>
      <div className="space-y-1"><Label>Désignation *</Label><Input required maxLength={180} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
      <div className="space-y-1"><Label>Catégorie *</Label><Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["Climatisation","Chambre froide","Vitrine réfrigérée","Groupe frigorifique","Pompe à chaleur","Autre"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1"><Label>Marque</Label><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
      <div className="space-y-1"><Label>Modèle</Label><Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
      <div className="space-y-1"><Label>Numéro de série</Label><Input value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} /></div>
      <div className="space-y-1"><Label>Puissance (kW)</Label><Input type="number" min="0" step="0.01" value={form.capacity_kw} onChange={(e) => setForm({ ...form, capacity_kw: e.target.value })} /></div>
      <div className="space-y-1"><Label>Date de mise en service</Label><Input type="date" value={form.installation_date} onChange={(e) => setForm({ ...form, installation_date: e.target.value })} /></div>
      <div className="flex items-end gap-2 sm:col-span-2"><Button type="submit" disabled={createEquipment.isPending || clientsQuery.isPending || clientsQuery.isError}>{createEquipment.isPending ? "Enregistrement…" : "Enregistrer l'équipement"}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={createEquipment.isPending}>Annuler</Button></div>
    </form></CardContent></Card>}
    <div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher par code, désignation, marque, série…" aria-label="Rechercher un équipement" className="bg-card pl-8" /></div><Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filtrer les équipements par état" className="bg-card sm:w-56"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les états</SelectItem><SelectItem value="en_service">En service</SelectItem><SelectItem value="a_controler">À contrôler</SelectItem><SelectItem value="hors_service">Hors service</SelectItem><SelectItem value="retire">Retirés</SelectItem></SelectContent></Select></div>
    {equipmentsQuery.isPending ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement du parc matériel…</CardContent></Card> : equipmentsQuery.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger les équipements.</p><p className="text-sm text-muted-foreground">{equipmentsQuery.error instanceof Error ? equipmentsQuery.error.message : "Vérifiez la connexion et les autorisations."}</p><Button variant="outline" onClick={() => void equipmentsQuery.refetch()}>Réessayer</Button></CardContent></Card> : <Card className="divide-y overflow-hidden p-0">
      <p className="p-3 text-sm text-muted-foreground">{rows.length} équipement(s) · données synchronisées</p>
      {rows.length === 0 ? <p className="p-8 text-center text-muted-foreground">Aucun équipement ne correspond aux filtres sélectionnés.</p> : rows.map((item) => <Link key={item.id} to="/app/equipements/$id" params={{ id: item.id }} className="flex items-center justify-between gap-3 p-4 hover:bg-muted/50"><div className="min-w-0"><p className="truncate font-medium text-navy">{item.asset_code} · {item.designation}</p><p className="truncate text-sm text-muted-foreground">{item.brand || "Marque non renseignée"} {item.model || ""} · {allClientsQuery.data?.find((client) => client.id === item.client_id)?.display_name || "Client"} · {allSitesQuery.data?.find((site) => site.id === item.site_id)?.name || "Site non précisé"}</p></div><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{item.status.replaceAll("_", " ")}</span><ChevronRight className="h-4 w-4 shrink-0" /></div></Link>)}
    </Card>}
  </div>;
}
