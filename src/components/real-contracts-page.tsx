import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { addDays, format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { AlertTriangle, ArrowLeft, CalendarDays, Clock3, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { businessDateTimeToUtc, getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

const db = supabase as any;
const contractsKey = ["business", "contracts"] as const;
const clientsKey = ["business", "contract-clients"] as const;
const equipmentKey = ["business", "contract-equipment-options"] as const;
const frequencyMonths = { mensuelle: 1, trimestrielle: 3, semestrielle: 6, annuelle: 12 } as const;
type Frequency = keyof typeof frequencyMonths;

function money(value: number, currency = "EUR") {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(Number(value || 0));
}
function dateLabel(value: string) {
  return format(parseISO(value), "dd MMM yyyy", { locale: fr });
}
function statusLabel(status: string) {
  return ({ actif: "Actif", brouillon: "Brouillon", suspendu: "Suspendu", termine: "Terminé", resilie: "Résilié", planifiee: "Planifiée", realisee: "Réalisée", annulee: "Annulée", en_retard: "En retard" } as Record<string, string>)[status] ?? status;
}
function StatusBadge({ status }: { status: string }) {
  return <Badge variant={status === "actif" || status === "realisee" ? "default" : status === "resilie" || status === "annulee" || status === "en_retard" ? "destructive" : "secondary"}>{statusLabel(status)}</Badge>;
}

export function RealContractsList() {
  useCompanyTimezone();
  const { roles } = useRole();
  const canCreate = roles.includes("admin") || roles.includes("secretaire");
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ clientId: "", start: "", end: "", frequency: "trimestrielle" as Frequency, amount: "", description: "", scope: "" });
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);

  const clients = useQuery({
    queryKey: clientsKey,
    queryFn: async () => {
      const { data, error } = await db.from("clients").select("id,display_name,status").eq("status", "actif").order("display_name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const equipment = useQuery({
    queryKey: equipmentKey,
    queryFn: async () => {
      const { data, error } = await db.from("equipments").select("id,client_id,asset_code,designation,status").eq("status", "actif").order("asset_code");
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows = useQuery({
    queryKey: contractsKey,
    queryFn: async () => {
      const { data, error } = await db.from("contracts").select("id,reference,client_id,start_date,end_date,frequency,annual_amount,currency,status,clients(display_name),contract_equipment(equipment_id,equipments(asset_code,designation))").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const visitOverview = useQuery({
    queryKey: ["business", "contract-visit-overview"],
    queryFn: async () => {
      const { data, error } = await db.from("contract_visits")
        .select("id,contract_id,scheduled_date,status,intervention_id,interventions(reference,status),contracts(reference,clients(display_name))")
        .order("scheduled_date")
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  const businessToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: getBusinessTimeZone(), year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const horizon = format(addDays(parseISO(businessToday), 30), "yyyy-MM-dd");
  const allVisits = visitOverview.data ?? [];
  const plannedVisits = allVisits.filter((visit: any) => visit.status === "planifiee");
  const overdueVisits = plannedVisits.filter((visit: any) => visit.scheduled_date < businessToday && visit.interventions?.status !== "annulee");
  const upcomingVisits = plannedVisits.filter((visit: any) => visit.scheduled_date >= businessToday && visit.scheduled_date <= horizon && visit.interventions?.status !== "annulee");
  const cancelledVisits = allVisits.filter((visit: any) => visit.status === "annulee");
  const cancelledInterventions = plannedVisits.filter((visit: any) => visit.interventions?.status === "annulee");
  const visitAttentionItems = [
    ...overdueVisits.map((visit: any) => ({ ...visit, attention: "En retard — non réalisée", attentionType: "overdue" })),
    ...cancelledInterventions.map((visit: any) => ({ ...visit, attention: "Intervention annulée — à reprogrammer", attentionType: "cancelled-intervention" })),
    ...cancelledVisits.map((visit: any) => ({ ...visit, attention: "Visite annulée", attentionType: "cancelled-visit" })),
    ...upcomingVisits.map((visit: any) => ({ ...visit, attention: "À effectuer", attentionType: "upcoming" })),
  ];
  const contractHorizon = format(addDays(parseISO(businessToday), 60), "yyyy-MM-dd");
  const expiredContracts = (rows.data ?? []).filter((contract: any) => contract.status === "actif" && contract.end_date < businessToday);
  const endingSoonContracts = (rows.data ?? []).filter((contract: any) => contract.status === "actif" && contract.end_date >= businessToday && contract.end_date <= contractHorizon);
  const highlightedContracts = [...expiredContracts, ...endingSoonContracts].sort((a: any, b: any) => a.end_date.localeCompare(b.end_date)).slice(0, 6);

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await db.rpc("create_contract", {
        _client_id: form.clientId,
        _start_date: form.start,
        _end_date: form.end,
        _frequency: form.frequency,
        _annual_amount: Number(form.amount),
        _description: form.description || null,
        _service_scope: form.scope || null,
        _equipment_ids: equipmentIds,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: contractsKey });
      setForm({ clientId: "", start: "", end: "", frequency: "trimestrielle", amount: "", description: "", scope: "" });
      setEquipmentIds([]);
      setShowForm(false);
      toast.success("Contrat enregistré dans la base de cette entreprise.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de créer le contrat."),
  });

  const clientEquipment = useMemo(() => (equipment.data ?? []).filter((item: any) => item.client_id === form.clientId), [equipment.data, form.clientId]);
  const filtered = useMemo(() => (rows.data ?? []).filter((item: any) => [item.reference, item.clients?.display_name, item.status].join(" ").toLocaleLowerCase("fr-FR").includes(search.toLocaleLowerCase("fr-FR"))), [rows.data, search]);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Contrats d’entretien</h1><p className="mt-1 text-sm text-muted-foreground">Contrats, équipements couverts et visites périodiques synchronisés.</p></div>
      {canCreate && <Button onClick={() => setShowForm(value => !value)}><Plus className="h-4 w-4" />{showForm ? "Fermer" : "Nouveau contrat"}</Button>}
    </div>
    {showForm && canCreate && <Card><CardHeader><CardTitle>Nouveau contrat d’entretien</CardTitle></CardHeader><CardContent>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); if (!form.clientId || !form.start || !form.end || Number(form.amount) < 0 || form.end <= form.start) { toast.error("Vérifiez le client, les dates et le montant annuel."); return; } create.mutate(); }}>
        <div className="space-y-2 sm:col-span-2"><Label>Client *</Label><Select value={form.clientId} onValueChange={value => { setForm({ ...form, clientId: value }); setEquipmentIds([]); }}><SelectTrigger><SelectValue placeholder="Sélectionner un client actif" /></SelectTrigger><SelectContent>{(clients.data ?? []).map((client: any) => <SelectItem key={client.id} value={client.id}>{client.display_name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Date de début *</Label><Input required type="date" value={form.start} onChange={event => setForm({ ...form, start: event.target.value })} /></div>
        <div className="space-y-2"><Label>Date de fin *</Label><Input required type="date" min={form.start || undefined} value={form.end} onChange={event => setForm({ ...form, end: event.target.value })} /></div>
        <div className="space-y-2"><Label>Fréquence des visites *</Label><Select value={form.frequency} onValueChange={value => setForm({ ...form, frequency: value as Frequency })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="mensuelle">Mensuelle</SelectItem><SelectItem value="trimestrielle">Trimestrielle</SelectItem><SelectItem value="semestrielle">Semestrielle</SelectItem><SelectItem value="annuelle">Annuelle</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Montant annuel (EUR) *</Label><Input required type="number" min="0" step="0.01" value={form.amount} onChange={event => setForm({ ...form, amount: event.target.value })} /></div>
        <div className="space-y-2 sm:col-span-2"><Label>Prestations incluses</Label><Textarea maxLength={4000} value={form.scope} onChange={event => setForm({ ...form, scope: event.target.value })} placeholder="Ex. : contrôle, nettoyage, vérification des températures…" /></div>
        <div className="space-y-2 sm:col-span-2"><Label>Description / notes</Label><Textarea maxLength={4000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></div>
        <div className="space-y-2 sm:col-span-2"><Label>Équipements couverts</Label>
          {!form.clientId ? <p className="text-sm text-muted-foreground">Sélectionnez un client pour afficher ses équipements actifs.</p> : clientEquipment.length === 0 ? <p className="text-sm text-muted-foreground">Aucun équipement actif pour ce client.</p> : <div className="grid gap-2 sm:grid-cols-2">{clientEquipment.map((item: any) => <label key={item.id} className="flex items-center gap-2 rounded-md border p-3 text-sm"><Checkbox checked={equipmentIds.includes(item.id)} onCheckedChange={checked => setEquipmentIds(current => checked ? [...current, item.id] : current.filter(id => id !== item.id))} /><span>{item.asset_code} — {item.designation}</span></label>)}</div>}
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" disabled={create.isPending || clients.isPending || equipment.isPending}>{create.isPending ? "Enregistrement…" : "Créer le contrat"}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={create.isPending}>Annuler</Button></div>
      </form>
    </CardContent></Card>}
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5" />Suivi des visites d’entretien</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><AlertTriangle className="h-4 w-4" />En retard / non réalisées</div>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{visitOverview.isPending ? "…" : overdueVisits.length}</p>
          </div>
          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="h-4 w-4" />Interventions annulées</div>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{visitOverview.isPending ? "…" : cancelledInterventions.length}</p>
          </div>
          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><AlertTriangle className="h-4 w-4" />Visites annulées</div>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{visitOverview.isPending ? "…" : cancelledVisits.length}</p>
          </div>
          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4" />À effectuer sous 30 jours</div>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{visitOverview.isPending ? "…" : upcomingVisits.length}</p>
          </div>
        </div>
        {visitOverview.isError ? <p className="text-sm text-destructive">Le suivi des visites est momentanément indisponible.</p> : visitAttentionItems.length > 0 ? <div className="divide-y">
          {visitAttentionItems.slice(0, 8).map((visit: any) => <Link key={visit.id} to="/app/contrats/$id" params={{ id: visit.contract_id }} className="flex flex-wrap items-center justify-between gap-2 py-2 hover:text-primary">
            <div><p className="font-medium">{visit.contracts?.reference ?? "Contrat"} · {visit.contracts?.clients?.display_name ?? "Client"}</p><p className="text-sm text-muted-foreground">{dateLabel(visit.scheduled_date)}{visit.interventions?.reference ? ` · ${visit.interventions.reference}` : ""}</p></div>
            <Badge variant={visit.attentionType === "overdue" || visit.attentionType === "cancelled-intervention" || visit.attentionType === "cancelled-visit" ? "destructive" : "secondary"}>{visit.attention}</Badge>
          </Link>)}
        </div> : <p className="text-sm text-muted-foreground">Aucune visite en retard, annulée ou à effectuer dans les 30 prochains jours.</p>}
        {visitAttentionItems.length > 8 && <p className="text-xs text-muted-foreground">Affichage des 8 premières visites à traiter.</p>}
      </CardContent>
    </Card>
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5" />Échéances et renouvellements</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border p-3">
            <p className="text-sm text-muted-foreground">Contrats actifs arrivés à échéance</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{rows.isPending ? "…" : expiredContracts.length}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-sm text-muted-foreground">À renouveler ou clôturer sous 60 jours</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{rows.isPending ? "…" : endingSoonContracts.length}</p>
          </div>
        </div>
        {rows.isError ? <p className="text-sm text-destructive">Impossible de calculer les échéances des contrats.</p> : highlightedContracts.length ? <div className="divide-y">
          {highlightedContracts.map((contract: any) => <Link key={contract.id} to="/app/contrats/$id" params={{ id: contract.id }} className="flex flex-wrap items-center justify-between gap-2 py-2 hover:text-primary">
            <div><p className="font-medium">{contract.reference} · {contract.clients?.display_name ?? "Client"}</p><p className="text-sm text-muted-foreground">Fin prévue : {dateLabel(contract.end_date)}</p></div>
            <Badge variant={contract.end_date < businessToday ? "destructive" : "secondary"}>{contract.end_date < businessToday ? "Échu — décision requise" : "Échéance proche"}</Badge>
          </Link>)}
        </div> : <p className="text-sm text-muted-foreground">Aucun contrat actif à échéance ou à renouveler dans les 60 prochains jours.</p>}
        {highlightedContracts.length > 6 && <p className="text-xs text-muted-foreground">Affichage des 6 premières échéances.</p>}
        <p className="text-xs text-muted-foreground">Ce suivi signale les échéances ; il ne renouvelle ni ne clôture automatiquement un contrat.</p>
      </CardContent>
    </Card>
    <div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="bg-card pl-8" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un contrat ou un client…" /></div>
    {rows.isPending ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement des contrats…</CardContent></Card> : rows.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger les contrats.</p><p className="text-sm text-muted-foreground">{rows.error instanceof Error ? rows.error.message : "Vérifiez vos droits et votre connexion."}</p><Button variant="outline" onClick={() => void rows.refetch()}>Réessayer</Button></CardContent></Card> : <Card className="divide-y overflow-hidden p-0">
      {filtered.length === 0 && <p className="p-8 text-center text-muted-foreground">{rows.data?.length ? "Aucun résultat." : "Aucun contrat enregistré. Créez le premier contrat d’entretien."}</p>}
      {filtered.map((item: any) => <Link key={item.id} to="/app/contrats/$id" params={{ id: item.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-muted/60">
        <div className="min-w-0"><p className="font-semibold text-navy">{item.reference} · {item.clients?.display_name ?? "Client"}</p><p className="text-sm text-muted-foreground">{dateLabel(item.start_date)} au {dateLabel(item.end_date)} · {item.frequency} · {(item.contract_equipment ?? []).length} équipement(s)</p><p className="mt-1 text-sm font-medium">{money(item.annual_amount, item.currency)} / an</p></div><StatusBadge status={item.status} />
      </Link>)}
    </Card>}
  </div>;
}

export function RealContractDetail({ contractId }: { contractId: string }) {
  const { roles } = useRole();
  const canManage = roles.includes("admin") || roles.includes("secretaire");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...contractsKey, contractId],
    queryFn: async () => {
      const { data, error } = await db.from("contracts").select(`*,clients(display_name,phone,email,billing_address,billing_city),contract_equipment(equipment_id,equipments(asset_code,designation,brand,model)),contract_visits(id,scheduled_date,status,completed_at,report,intervention_id,interventions(id,reference,status),contract_visit_interventions(id,scheduled_date,planned_start,planned_end,created_at,interventions(reference,status)))${canManage ? ",contract_status_history(id,old_status,new_status,reason,created_at)" : ""}`).eq("id", contractId).single();
      if (error) throw error;
      return data;
    },
  });
  const [report, setReport] = useState("");
  const [transitionReason, setTransitionReason] = useState("");
  const [transitionStatus, setTransitionStatus] = useState("");
  const [showRenewalForm, setShowRenewalForm] = useState(false);
  const [renewalDates, setRenewalDates] = useState({ start: "", end: "" });
  const renewalQuery = useQuery({
    queryKey: ["business", "contract-renewal", contractId],
    enabled: canManage,
    queryFn: async () => {
      const { data, error } = await db.from("contracts")
        .select("id,reference,status,start_date,end_date")
        .eq("renewed_from_contract_id", contractId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const renewalSourceQuery = useQuery({
    queryKey: ["business", "contract-renewal-source", query.data?.renewed_from_contract_id],
    enabled: canManage && Boolean(query.data?.renewed_from_contract_id),
    queryFn: async () => {
      const { data, error } = await db.from("contracts")
        .select("id,reference,status,start_date,end_date")
        .eq("id", query.data!.renewed_from_contract_id)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const renewContract = useMutation({
    mutationFn: async () => {
      if (!renewalDates.start || !renewalDates.end || renewalDates.end <= renewalDates.start) {
        throw new Error("Saisissez une période valide : la date de fin doit être postérieure à la date de début.");
      }
      const { data, error } = await db.rpc("renew_contract", {
        p_source_contract_id: contractId,
        p_new_start_date: renewalDates.start,
        p_new_end_date: renewalDates.end,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      setShowRenewalForm(false);
      setRenewalDates({ start: "", end: "" });
      await queryClient.invalidateQueries({ queryKey: ["business", "contract-renewal", contractId] });
      await queryClient.invalidateQueries({ queryKey: contractsKey });
      toast.success("Nouveau contrat créé en brouillon. Le contrat d’origine reste inchangé.");
    },
    onError: error => toast.error(error instanceof Error ? error.message : "Impossible de créer le renouvellement."),
  });
  const [creatingForVisit, setCreatingForVisit] = useState<string | null>(null);
  const [visitForm, setVisitForm] = useState({ siteId: "", equipmentId: "", technicianId: "", date: "", start: "08:00", end: "09:00" });
  const generateVisits = useMutation({
    mutationFn: async () => {
      const contract = query.data;
      if (!contract) throw new Error("Contrat introuvable.");
      if (contract.status !== "actif") throw new Error("Le contrat doit être activé avant de générer ses visites.");
      const { data, error } = await db.rpc("generate_contract_visits", { p_contract_id: contract.id });
      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: async inserted => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [...contractsKey, contractId] }),
        queryClient.invalidateQueries({ queryKey: ["business", "contract-visit-overview"] }),
      ]);
      toast.success(inserted > 0 ? `${inserted} visite(s) ajoutée(s) au calendrier.` : "Le calendrier est déjà complet ; aucune visite supplémentaire n’était nécessaire.");
    },
    onError: error => toast.error(error instanceof Error ? error.message : "Impossible de générer les visites."),
  });
  const changeVisitStatus = useMutation({
    mutationFn: async ({ visitId, status }: { visitId: string; status: "planifiee" | "annulee" }) => {
      if (!canManage) throw new Error("Seuls l’administration et le secrétariat peuvent annuler ou réactiver une visite.");
      const { data, error } = await db.from("contract_visits")
        .update({ status })
        .eq("id", visitId)
        .in("status", status === "annulee" ? ["planifiee"] : ["annulee"])
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Cette visite a déjà été modifiée. Actualisez la page.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...contractsKey, contractId] });
      toast.success("Statut de la visite mis à jour.");
    },
    onError: error => toast.error(error instanceof Error ? error.message : "Mise à jour impossible."),
  });
  const visitSitesQuery = useQuery({
    queryKey: ["business", "contract-visit-sites", query.data?.client_id],
    enabled: Boolean(creatingForVisit && query.data?.client_id),
    queryFn: async () => {
      const { data, error } = await db.from("client_sites").select("id,name,city")
        .eq("client_id", query.data!.client_id).eq("status", "actif").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const visitTechniciansQuery = useQuery({
    queryKey: ["business", "contract-visit-technicians"],
    enabled: Boolean(creatingForVisit),
    queryFn: async () => {
      const { data, error } = await db.rpc("list_active_technicians");
      if (error) throw error;
      return data ?? [];
    },
  });
  const createInterventionFromVisit = useMutation({
    mutationFn: async (visitId: string) => {
      if (!visitForm.siteId || !visitForm.technicianId || !visitForm.date || !visitForm.start || !visitForm.end) {
        throw new Error("Sélectionnez le site, le technicien, la date et les horaires.");
      }
      const start = businessDateTimeToUtc(visitForm.date, visitForm.start).toISOString();
      const end = businessDateTimeToUtc(visitForm.date, visitForm.end).toISOString();
      if (new Date(end) <= new Date(start)) throw new Error("L'heure de fin doit être postérieure à l'heure de début.");
      const { data, error } = await db.rpc("create_intervention_from_contract_visit", {
        p_visit_id: visitId,
        p_site_id: visitForm.siteId,
        p_equipment_id: visitForm.equipmentId || null,
        p_technician_id: visitForm.technicianId,
        p_planned_start: start,
        p_planned_end: end,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      setCreatingForVisit(null);
      setVisitForm({ siteId: "", equipmentId: "", technicianId: "", date: "", start: "08:00", end: "09:00" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [...contractsKey, contractId] }),
        queryClient.invalidateQueries({ queryKey: ["business", "interventions"] }),
        queryClient.invalidateQueries({ queryKey: ["business", "planning"] }),
      ]);
      toast.success("Intervention créée et ajoutée au planning du technicien.");
    },
    onError: (error) => {
      const e = error as { code?: string; message?: string };
      toast.error(e.code === "23P01" ? "Conflit de planning : le technicien ou l’équipement est déjà réservé sur ce créneau." : e.message || "Impossible de créer l’intervention.");
    },
  });
  const transitionContract = useMutation({
    mutationFn: async ({ status, reason }: { status: string; reason: string }) => {
      if (!canManage) throw new Error("Seuls l’administration et le secrétariat peuvent modifier le statut d’un contrat.");
      const { error } = await db.rpc("transition_contract_status", {
        p_contract_id: contractId,
        p_new_status: status,
        p_reason: reason.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setTransitionReason("");
      await queryClient.invalidateQueries({ queryKey: contractsKey });
      await queryClient.invalidateQueries({ queryKey: [...contractsKey, contractId] });
      toast.success("Décision enregistrée et ajoutée à l’historique du contrat.");
    },
    onError: error => toast.error(error instanceof Error ? error.message : "Impossible de modifier le statut du contrat."),
  });
  const completeVisit = useMutation({
    mutationFn: async (visitId: string) => {
      if (!canManage) throw new Error("Seuls l’administration et le secrétariat peuvent clôturer manuellement une visite.");
      const { error } = await db.from("contract_visits").update({ status: "realisee", completed_at: new Date().toISOString(), report: report.trim() || null }).eq("id", visitId);
      if (error) throw error;
    },
    onSuccess: async () => { setReport(""); await queryClient.invalidateQueries({ queryKey: [...contractsKey, contractId] }); toast.success("Visite marquée comme réalisée."); },
    onError: error => toast.error(error instanceof Error ? error.message : "Impossible de mettre à jour la visite."),
  });

  if (query.isPending) return <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement du contrat…</CardContent></Card>;
  if (query.isError || !query.data) return <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Fiche contrat indisponible.</p><p className="text-sm text-muted-foreground">{query.error instanceof Error ? query.error.message : "Contrat introuvable."}</p><Button asChild variant="outline"><Link to="/app/contrats">Retour aux contrats</Link></Button></CardContent></Card>;
  const contract = query.data;
  const visits = [...(contract.contract_visits ?? [])].sort((a: any,b: any) => a.scheduled_date.localeCompare(b.scheduled_date));
  return <div className="space-y-5">
    <Link to="/app/contrats" className="inline-flex items-center gap-2 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux contrats</Link>
    <div className="flex flex-wrap items-center gap-3"><div><h1 className="text-2xl font-bold text-navy sm:text-3xl">{contract.reference}</h1><p className="text-sm text-muted-foreground">{contract.clients?.display_name}</p></div><StatusBadge status={contract.status} /></div>
    {canManage && (() => {
      const transitions: Record<string, string[]> = {
        brouillon: ["actif"],
        actif: ["suspendu", "termine", "resilie"],
        suspendu: ["actif", "termine", "resilie"],
      };
      const options = transitions[contract.status] ?? [];
      return options.length > 0 ? <Card><CardHeader><CardTitle>Gestion du contrat</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
        <div className="space-y-1"><Label>Décision</Label><Select value={options.includes(transitionStatus) ? transitionStatus : options[0]} onValueChange={setTransitionStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{options.map(status => <SelectItem key={status} value={status}>{statusLabel(status)}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Motif (obligatoire pour suspension, clôture ou résiliation)</Label><Input value={transitionReason} onChange={event => setTransitionReason(event.target.value)} maxLength={1000} placeholder="Motif de la décision…" /></div>
        <div className="flex items-end"><Button onClick={() => {
          const target = options.includes(transitionStatus) ? transitionStatus : options[0];
          if (["suspendu", "termine", "resilie"].includes(target) && transitionReason.trim().length < 5) {
            toast.error("Indiquez un motif d’au moins 5 caractères.");
            return;
          }
          if (window.confirm(`Confirmer le changement du contrat vers « ${statusLabel(target)} » ?`)) transitionContract.mutate({ status: target, reason: transitionReason });
        }} disabled={transitionContract.isPending}>{transitionContract.isPending ? "Enregistrement…" : "Confirmer la décision"}</Button></div>
      </CardContent></Card> : <p className="text-sm text-muted-foreground">Ce contrat est clôturé. Son statut est définitif ; créez un nouveau contrat en cas de renouvellement.</p>;
    })()}
    {canManage && contract.renewed_from_contract_id && renewalSourceQuery.data && <Card><CardHeader><CardTitle>Contrat d’origine</CardTitle></CardHeader><CardContent className="text-sm"><p>Ce contrat a été préparé comme renouvellement du contrat suivant :</p><Link className="mt-2 inline-flex font-medium text-primary hover:underline" to="/app/contrats/$id" params={{ id: renewalSourceQuery.data.id }}>{renewalSourceQuery.data.reference} · {statusLabel(renewalSourceQuery.data.status)} · {dateLabel(renewalSourceQuery.data.start_date)} au {dateLabel(renewalSourceQuery.data.end_date)}</Link></CardContent></Card>}
    {canManage && ["actif", "suspendu", "termine"].includes(contract.status) && renewalQuery.data && <Card><CardHeader><CardTitle>Renouvellement déjà créé</CardTitle></CardHeader><CardContent className="text-sm"><p>Un nouveau contrat a déjà été préparé à partir de ce contrat.</p><Link className="mt-2 inline-flex font-medium text-primary hover:underline" to="/app/contrats/$id" params={{ id: renewalQuery.data.id }}>{renewalQuery.data.reference} · {statusLabel(renewalQuery.data.status)} · {dateLabel(renewalQuery.data.start_date)} au {dateLabel(renewalQuery.data.end_date)}</Link></CardContent></Card>}
    {canManage && ["actif", "suspendu", "termine"].includes(contract.status) && !renewalQuery.isPending && !renewalQuery.isError && !renewalQuery.data && <Card><CardHeader><CardTitle>Renouvellement du contrat</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Préparez un nouveau contrat en reprenant les prestations et les équipements de ce contrat. Le nouveau contrat restera en brouillon jusqu’à une activation manuelle.</p>{!showRenewalForm ? <Button variant="outline" onClick={() => setShowRenewalForm(true)}>Préparer le renouvellement</Button> : <form className="grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); renewContract.mutate(); }}><div className="space-y-1"><Label>Nouvelle date de début *</Label><Input required type="date" value={renewalDates.start} onChange={event => setRenewalDates(current => ({ ...current, start: event.target.value }))} /></div><div className="space-y-1"><Label>Nouvelle date de fin *</Label><Input required type="date" min={renewalDates.start || undefined} value={renewalDates.end} onChange={event => setRenewalDates(current => ({ ...current, end: event.target.value }))} /></div><div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" disabled={renewContract.isPending}>{renewContract.isPending ? "Création…" : "Créer le nouveau contrat en brouillon"}</Button><Button type="button" variant="outline" disabled={renewContract.isPending} onClick={() => setShowRenewalForm(false)}>Annuler</Button></div></form>}</CardContent></Card>}
    {canManage && ["actif", "suspendu", "termine"].includes(contract.status) && renewalQuery.isError && <p className="text-sm text-destructive">Impossible de vérifier si un renouvellement existe déjà. Actualisez la page avant de réessayer.</p>}
    {canManage && (contract.contract_status_history ?? []).length > 0 && <Card><CardHeader><CardTitle>Historique des décisions</CardTitle></CardHeader><CardContent className="divide-y">{[...(contract.contract_status_history ?? [])].sort((a: any,b: any) => b.created_at.localeCompare(a.created_at)).map((entry: any) => <div key={entry.id} className="py-2 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{statusLabel(entry.old_status)} → {statusLabel(entry.new_status)}</span><span className="text-muted-foreground">{format(new Date(entry.created_at), "dd/MM/yyyy HH:mm", { locale: fr })}</span></div>{entry.reason && <p className="mt-1 text-muted-foreground">{entry.reason}</p>}</div>)}</CardContent></Card>}
    <div className="grid gap-4 md:grid-cols-2">
      <Card><CardHeader><CardTitle>Informations du contrat</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
        <div><p className="text-muted-foreground">Période</p><p className="font-medium">{dateLabel(contract.start_date)} au {dateLabel(contract.end_date)}</p></div>
        <div><p className="text-muted-foreground">Fréquence</p><p className="font-medium capitalize">{contract.frequency}</p></div>
        <div><p className="text-muted-foreground">Montant annuel</p><p className="font-semibold">{money(contract.annual_amount, contract.currency)}</p></div>
        {contract.service_scope && <div><p className="text-muted-foreground">Prestations incluses</p><p className="whitespace-pre-wrap">{contract.service_scope}</p></div>}
        {contract.description && <div><p className="text-muted-foreground">Notes</p><p className="whitespace-pre-wrap">{contract.description}</p></div>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Client et équipements</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
        <p className="font-semibold">{contract.clients?.display_name}</p><p>{contract.clients?.phone}</p><p>{contract.clients?.email}</p><p>{[contract.clients?.billing_address,contract.clients?.billing_city].filter(Boolean).join(", ")}</p>
        <div className="border-t pt-3"><p className="mb-2 font-medium">Équipements couverts</p>{(contract.contract_equipment ?? []).length === 0 ? <p className="text-muted-foreground">Aucun équipement rattaché.</p> : contract.contract_equipment.map((item: any) => <p key={item.equipment_id} className="py-1">{item.equipments?.asset_code} — {item.equipments?.designation}</p>)}</div>
      </CardContent></Card>
    </div>
    <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle>Calendrier des visites</CardTitle>{canManage && contract.status === "actif" && <Button onClick={() => generateVisits.mutate()} disabled={generateVisits.isPending}><CalendarDays className="h-4 w-4" />{generateVisits.isPending ? "Génération…" : "Générer les visites prévues"}</Button>}</div></CardHeader><CardContent>
      {visits.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">{contract.status === "actif" ? "Aucune visite enregistrée. Générez le calendrier selon la fréquence du contrat." : "Le calendrier des visites sera disponible après l’activation du contrat."}</p> : <div className="divide-y">{visits.map((visit: any,index: number) => <><div key={visit.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-xs text-muted-foreground">Visite {index+1}</p><p className="font-medium">{dateLabel(visit.scheduled_date)}</p>{visit.report && <p className="mt-1 max-w-xl text-sm text-muted-foreground">{visit.report}</p>}</div><div className="flex flex-wrap items-center gap-2"><StatusBadge status={visit.status} />{visit.status === "planifiee" && <>{visit.interventions?.status && visit.interventions.status !== "annulee" ? <span className="text-xs text-muted-foreground">Intervention liée : {visit.interventions.reference}</span> : canManage ? <Button size="sm" onClick={() => { setCreatingForVisit(visit.id); setVisitForm({ siteId: "", equipmentId: "", technicianId: "", date: visit.scheduled_date, start: "08:00", end: "09:00" }); }}>{visit.interventions?.status === "annulee" ? "Reprogrammer" : "Créer intervention"}</Button> : null}{!visit.intervention_id && canManage ? <><Input aria-label="Compte rendu de visite" className="w-48" placeholder="Compte rendu (facultatif)" value={report} onChange={event => setReport(event.target.value)} /><Button size="sm" onClick={() => completeVisit.mutate(visit.id)} disabled={completeVisit.isPending}>Marquer réalisée</Button></> : null}{canManage && (!visit.intervention_id || visit.interventions?.status === "annulee") && <Button size="sm" variant="outline" onClick={() => changeVisitStatus.mutate({ visitId: visit.id, status: "annulee" })} disabled={changeVisitStatus.isPending}>Annuler la visite</Button>}</>}{visit.status === "annulee" && canManage && <Button size="sm" variant="outline" onClick={() => changeVisitStatus.mutate({ visitId: visit.id, status: "planifiee" })} disabled={changeVisitStatus.isPending}>Réactiver</Button>}</div></div>{creatingForVisit === visit.id && canManage && <div className="mt-3 grid w-full gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><p className="font-medium">{visit.interventions?.status === "annulee" ? "Reprogrammer la visite de maintenance" : "Créer une intervention de maintenance"}</p><p className="text-xs text-muted-foreground">{visit.interventions?.status === "annulee" ? "L’intervention annulée reste conservée dans l’historique. La nouvelle date et le nouveau technicien seront enregistrés séparément." : "La date choisie sera enregistrée comme nouvelle date de la visite."}</p></div>
        <div className="space-y-1"><Label>Site d’intervention *</Label><Select value={visitForm.siteId} onValueChange={value => setVisitForm(current => ({ ...current, siteId: value, equipmentId: "" }))}><SelectTrigger><SelectValue placeholder="Choisir le site" /></SelectTrigger><SelectContent>{(visitSitesQuery.data ?? []).map((site: any) => <SelectItem key={site.id} value={site.id}>{site.name} · {site.city}</SelectItem>)}</SelectContent></Select>{visitSitesQuery.isError && <p className="text-xs text-destructive">Impossible de charger les sites.</p>}</div>
        <div className="space-y-1"><Label>Équipement couvert</Label><Select value={visitForm.equipmentId || "aucun"} onValueChange={value => setVisitForm(current => ({ ...current, equipmentId: value === "aucun" ? "" : value }))}><SelectTrigger><SelectValue placeholder="Aucun équipement précis" /></SelectTrigger><SelectContent><SelectItem value="aucun">Aucun équipement précis</SelectItem>{(contract.contract_equipment ?? []).map((item: any) => <SelectItem key={item.equipment_id} value={item.equipment_id}>{item.equipments?.asset_code} · {item.equipments?.designation}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Technicien *</Label><Select value={visitForm.technicianId} onValueChange={value => setVisitForm(current => ({ ...current, technicianId: value }))}><SelectTrigger><SelectValue placeholder="Affecter un technicien" /></SelectTrigger><SelectContent>{(visitTechniciansQuery.data ?? []).map((tech: any) => <SelectItem key={tech.id} value={tech.id}>{[tech.prenom, tech.nom].filter(Boolean).join(" ") || "Technicien"}</SelectItem>)}</SelectContent></Select>{visitTechniciansQuery.isError && <p className="text-xs text-destructive">Impossible de charger les techniciens.</p>}</div>
        <div className="space-y-1"><Label>Date *</Label><Input type="date" value={visitForm.date} onChange={event => setVisitForm(current => ({ ...current, date: event.target.value }))} /></div>
        <div className="space-y-1"><Label>Début *</Label><Input type="time" value={visitForm.start} onChange={event => setVisitForm(current => ({ ...current, start: event.target.value }))} /></div>
        <div className="space-y-1"><Label>Fin *</Label><Input type="time" value={visitForm.end} onChange={event => setVisitForm(current => ({ ...current, end: event.target.value }))} /></div>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><Button size="sm" onClick={() => createInterventionFromVisit.mutate(visit.id)} disabled={createInterventionFromVisit.isPending || visitSitesQuery.isPending || visitTechniciansQuery.isPending}>{createInterventionFromVisit.isPending ? "Création…" : "Confirmer la création"}</Button><Button size="sm" variant="outline" onClick={() => setCreatingForVisit(null)}>Fermer</Button><p className="text-xs text-muted-foreground">Les horaires sont interprétés en heure de Paris. Les conflits de disponibilité seront contrôlés à l’enregistrement.</p></div>
      </div>}{(visit.contract_visit_interventions ?? []).length > 1 && <div className="ml-3 border-l-2 pl-3 py-1 text-xs text-muted-foreground"><p className="mb-1 font-medium text-foreground">Historique des reprogrammations</p>{[...(visit.contract_visit_interventions ?? [])].sort((a: any,b: any) => b.created_at?.localeCompare(a.created_at ?? "") ?? 0).map((entry: any) => <p key={entry.id} className="py-0.5">{dateLabel(entry.scheduled_date)} · {entry.interventions?.reference ?? "Intervention"} · {entry.interventions?.status ?? "historique"}</p>)}</div>}</>)}</div>}
    </CardContent></Card>
  </div>;
}
