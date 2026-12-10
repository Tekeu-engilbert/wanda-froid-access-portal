import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Inbox, RefreshCw } from "lucide-react";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

type IntakeStatus = "nouvelle" | "en_cours" | "traitee" | "archivee";
type ClientRequestStatus = "nouvelle" | "en_cours" | "en_attente" | "traitee" | "archivee";
type ClientServiceRequest = { id: string; requester_id: string; client_id: string; request_type: string; subject: string; message: string; urgency: string; status: ClientRequestStatus; created_at: string; updated_at: string };
type IntakeWorkflow = { request_id: string; qualification_status: string; internal_note: string | null; assigned_to: string | null; matched_client_id: string | null; matched_site_id: string | null; matched_equipment_id: string | null; created_quote_id: string | null; created_intervention_id: string | null; updated_at: string };
type IntakeClient = { id: string; display_name: string; phone: string; email: string | null; client_type: string; status: string };
type IntakeEquipment = { id: string; client_id: string; site_id: string | null; asset_code: string; category: string; designation: string; brand: string | null; model: string | null; status: string };
type SiteDraft = { name: string; address: string; city: string };
type ActiveTechnician = { id: string; nom: string; prenom: string };
type CreatedIntervention = { id: string; reference: string; title: string; status: string; planned_start: string | null; planned_end: string | null; assigned_technician_id: string | null };
type DraftSchedule = { date: string; start: string; end: string; technicianId: string };
type DraftPreview = { available?: boolean; state?: string; reason?: string; is_preview_only?: boolean };
type IntakeRequest = {
  id: string;
  client_type: string;
  contact_name: string;
  email: string | null;
  phone: string;
  company: string | null;
  city: string | null;
  equipment: string | null;
  installation_address: string | null;
  equipment_brand: string | null;
  equipment_model: string | null;
  symptoms: string | null;
  preferred_timing: string | null;
  request_type: string;
  urgency: string;
  message: string;
  status: string;
  created_at: string;
};

const statusLabels: Record<IntakeStatus, string> = {
  nouvelle: "Nouvelle",
  en_cours: "En cours",
  traitee: "Traitée",
  archivee: "Archivée",
};

const requestTypeLabels: Record<string, string> = {
  devis: "Demande de devis",
  depannage: "Dépannage",
  installation: "Installation",
  maintenance: "Maintenance",
  autre: "Autre demande",
};

const urgencyLabels: Record<string, string> = {
  normale: "Normale",
  urgente: "Urgente",
  activite_bloquee: "Activité bloquée",
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date inconnue"
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: getBusinessTimeZone() }).format(date);
}

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export function PublicIntakeInbox() {
  useCompanyTimezone();
  const [requests, setRequests] = useState<IntakeRequest[]>([]);
  const [clientRequests, setClientRequests] = useState<ClientServiceRequest[]>([]);
  const [workflows, setWorkflows] = useState<Record<string, IntakeWorkflow>>({});
  const [clients, setClients] = useState<IntakeClient[]>([]);
  const [equipments, setEquipments] = useState<IntakeEquipment[]>([]);
  const [technicians, setTechnicians] = useState<ActiveTechnician[]>([]);
  const [createdInterventions, setCreatedInterventions] = useState<Record<string, CreatedIntervention>>({});
  const [draftIds, setDraftIds] = useState<Record<string, string>>({});
  const [draftSchedules, setDraftSchedules] = useState<Record<string, DraftSchedule>>({});
  const [draftPreviews, setDraftPreviews] = useState<Record<string, DraftPreview>>({});
  const [previewingDraftId, setPreviewingDraftId] = useState<string | null>(null);
  const [confirmingDraftId, setConfirmingDraftId] = useState<string | null>(null);
  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState<Record<string, string>>({});
  const [linkingEquipmentId, setLinkingEquipmentId] = useState<string | null>(null);
  const [selectedClientIds, setSelectedClientIds] = useState<Record<string, string>>({});
  const [clientSearchByRequest, setClientSearchByRequest] = useState<Record<string, string>>({});
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [siteDrafts, setSiteDrafts] = useState<Record<string, SiteDraft>>({});
  const [creatingSiteId, setCreatingSiteId] = useState<string | null>(null);
  const [equipmentCategories, setEquipmentCategories] = useState<Record<string, string>>({});
  const [equipmentDesignations, setEquipmentDesignations] = useState<Record<string, string>>({});
  const [creatingEquipmentId, setCreatingEquipmentId] = useState<string | null>(null);
  const [creatingInterventionDraftId, setCreatingInterventionDraftId] = useState<string | null>(null);
  const [interventionDrafts, setInterventionDrafts] = useState<Record<string, string>>({});
  const [savingWorkflowId, setSavingWorkflowId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("toutes");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [publicResult, clientRows, workflowRows, clientRowsData, equipmentRows, techniciansResult, draftRows] = await Promise.all([
        supabase.from("public_intake_requests").select("*").order("created_at", { ascending: false }).limit(100),
        fetchAllRows<ClientServiceRequest>((from, to) =>
          supabase.from("client_service_requests").select("id,requester_id,client_id,request_type,subject,message,urgency,status,created_at,updated_at").order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchAllRows<IntakeWorkflow>((from, to) =>
          supabase.from("public_intake_workflows").select("request_id,qualification_status,internal_note,assigned_to,matched_client_id,matched_site_id,matched_equipment_id,created_quote_id,created_intervention_id,updated_at").order("request_id", { ascending: true }).range(from, to)),
        fetchAllRows<IntakeClient>((from, to) =>
          supabase.from("clients").select("id,display_name,phone,email,client_type,status").eq("status", "actif").order("display_name").order("id", { ascending: true }).range(from, to)),
        fetchAllRows<IntakeEquipment>((from, to) =>
          supabase.from("equipments").select("id,client_id,site_id,asset_code,category,designation,brand,model,status").order("designation").order("id", { ascending: true }).range(from, to)),
        supabase.rpc("list_active_technicians"),
        fetchAllRows<{ id: string; request_id: string; status: string }>((from, to) =>
          supabase.from("public_intake_intervention_drafts").select("id,request_id,status").order("request_id", { ascending: true }).range(from, to)),
      ]);
      if (publicResult.error) throw publicResult.error;
      if (techniciansResult.error) throw techniciansResult.error;
      setRequests((publicResult.data ?? []) as IntakeRequest[]);
      setClientRequests(clientRows);
      setWorkflows(Object.fromEntries(workflowRows.map((item) => [item.request_id, item])));
      const interventionIds = [...new Set(workflowRows.map((item) => item.created_intervention_id).filter((id): id is string => Boolean(id)))];
      if (interventionIds.length) {
        const interventionRows = await fetchAllRows<CreatedIntervention>((from, to) =>
          supabase.from("interventions").select("id,reference,title,status,planned_start,planned_end,assigned_technician_id")
            .in("id", interventionIds).order("id", { ascending: true }).range(from, to));
        setCreatedInterventions(Object.fromEntries(interventionRows.map((item) => [item.id, item])));
      } else setCreatedInterventions({});
      setClients(clientRowsData);
      setEquipments(equipmentRows);
      setTechnicians((techniciansResult.data ?? []) as ActiveTechnician[]);
      setDraftIds(Object.fromEntries(draftRows.map((draft) => [draft.request_id, draft.id])));
    } catch {
      setRequests([]);
      setClientRequests([]);
      setWorkflows({});
      setCreatedInterventions({});
      setClients([]);
      setEquipments([]);
      setTechnicians([]);
      setDraftIds({});
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      const matchesStatus = filter === "toutes" || request.status === filter;
      const searchable = [
        request.contact_name,
        request.company,
        request.phone,
        request.email,
        request.city,
        request.equipment,
        request.message,
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesStatus && (!query || searchable.includes(query));
    });
  }, [requests, search, filter]);

  async function updateStatus(id: string, status: IntakeStatus) {
    setUpdatingId(id);
    try {
      const { data, error } = await supabase
        .from("public_intake_requests")
        .update({ status })
        .eq("id", id)
        .select("id")
        .maybeSingle();

      if (error || !data) {
        toast.error("Modification refusée. Vérifiez vos droits ou réessayez.");
        return;
      }
      setRequests((current) => current.map((request) => request.id === id ? { ...request, status } : request));
      toast.success("Statut de la demande mis à jour.");
    } catch {
      toast.error("Impossible de joindre le serveur. Le statut n'a pas été modifié.");
    } finally {
      setUpdatingId(null);
    }
  }

  function editWorkflow(requestId: string, patch: Partial<IntakeWorkflow>) {
    setWorkflows((current) => ({
      ...current,
      [requestId]: {
        request_id: requestId,
        qualification_status: "a_qualifier",
        internal_note: null,
        assigned_to: null,
        matched_client_id: null,
        matched_site_id: null,
        matched_equipment_id: null,
        created_quote_id: null,
        created_intervention_id: null,
        updated_at: new Date().toISOString(),
        ...(current[requestId] as IntakeWorkflow | undefined),
        ...patch,
      },
    }));
  }

  async function saveWorkflow(requestId: string) {
    const workflow = workflows[requestId] ?? {
      request_id: requestId, qualification_status: "a_qualifier", internal_note: null,
      assigned_to: null, matched_client_id: null, matched_site_id: null, matched_equipment_id: null,
      created_quote_id: null, created_intervention_id: null, updated_at: new Date().toISOString(),
    };
    setSavingWorkflowId(requestId);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Session absente");
      const { error } = await supabase.from("public_intake_workflows").upsert({
        request_id: requestId,
        qualification_status: workflow.qualification_status,
        internal_note: workflow.internal_note?.trim() || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "request_id" });
      if (error) throw error;
      const { error: eventError } = await supabase.from("public_intake_workflow_events").insert({
        request_id: requestId, actor_id: authData.user.id,
        event_type: "qualification_mise_a_jour",
        details: { qualification_status: workflow.qualification_status, note_updated: true },
      });
      if (eventError) throw eventError;
      toast.success("Qualification enregistrée.");
      await loadRequests();
    } catch {
      toast.error("Impossible d'enregistrer la qualification. Vérifiez vos droits et réessayez.");
    } finally {
      setSavingWorkflowId(null);
    }
  }

  async function convertPublicRequest(requestId: string, createClient: boolean) {
    setConvertingId(requestId);
    try {
      const { data, error } = await supabase.rpc("convert_public_intake_request", {
        p_request_id: requestId,
        p_existing_client_id: createClient ? undefined : (selectedClientIds[requestId] ?? undefined),
        p_create_client: createClient,
      });
      if (error) throw error;
      const result = data as { client_id?: string; quote_id?: string | null; already_converted?: boolean } | null;
      if (!result?.client_id) throw new Error("Réponse de conversion incomplète.");
      toast.success(result.already_converted ? "Cette demande était déjà rattachée à un client." : "Demande rattachée au dossier client ERP.");
      await loadRequests();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.toLowerCase().includes("semble déjà exister")) {
        toast.error("Un client semble déjà exister avec ces coordonnées. Recherchez-le et rattachez-le plutôt que de créer un doublon.");
      } else {
        toast.error(message || "Conversion impossible. Vérifiez les droits et les informations de la demande.");
      }
    } finally {
      setConvertingId(null);
    }
  }

  function updateSiteDraft(requestId: string, patch: Partial<SiteDraft>, request: IntakeRequest) {
    setSiteDrafts((current) => ({
      ...current,
      [requestId]: {
        name: current[requestId]?.name ?? `${request.company || request.contact_name} — Site principal`,
        address: current[requestId]?.address ?? "",
        city: current[requestId]?.city ?? request.city ?? "",
        ...patch,
      },
    }));
  }

  async function createSite(request: IntakeRequest) {
    const draft = siteDrafts[request.id] ?? {
      name: `${request.company || request.contact_name} — Site principal`,
      address: "",
      city: request.city ?? "",
    };
    setCreatingSiteId(request.id);
    try {
      const { data, error } = await supabase.rpc("create_site_from_public_intake_request", {
        p_request_id: request.id,
        p_site_name: draft.name,
        p_address: draft.address,
        p_city: draft.city,
      });
      if (error) throw error;
      const result = data as { site_id?: string; already_created?: boolean } | null;
      if (!result?.site_id) throw new Error("Réponse de création du site incomplète.");
      toast.success(result.already_created ? "Un site était déjà rattaché à cette demande." : "Site créé et rattaché au client ERP.");
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de créer le site. Vérifiez les informations saisies.");
    } finally {
      setCreatingSiteId(null);
    }
  }

  async function linkExistingEquipment(requestId: string) {
    const equipmentId = selectedEquipmentIds[requestId];
    if (!equipmentId) {
      toast.error("Sélectionnez un équipement du site avant de le rattacher.");
      return;
    }
    setLinkingEquipmentId(requestId);
    try {
      const { data, error } = await supabase.rpc("link_equipment_to_public_intake_request", {
        p_request_id: requestId,
        p_equipment_id: equipmentId,
      });
      if (error) throw error;
      const result = data as { equipment_id?: string; already_linked?: boolean } | null;
      if (!result?.equipment_id) throw new Error("Réponse de rattachement incomplète.");
      toast.success(result.already_linked ? "Un équipement était déjà lié à cette demande." : "Équipement existant rattaché à la demande.");
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de rattacher cet équipement.");
    } finally {
      setLinkingEquipmentId(null);
    }
  }

  async function createEquipment(request: IntakeRequest) {
    const category = equipmentCategories[request.id];
    const designation = (equipmentDesignations[request.id] ?? request.equipment ?? "").trim();
    if (!category || designation.length < 2) {
      toast.error("Confirmez la catégorie et la désignation de l’équipement avant sa création.");
      return;
    }
    setCreatingEquipmentId(request.id);
    try {
      const { data, error } = await supabase.rpc("create_equipment_from_public_intake_request", {
        p_request_id: request.id,
        p_category: category,
        p_designation: designation,
      });
      if (error) throw error;
      const result = data as { equipment_id?: string; already_created?: boolean; matched_existing?: boolean } | null;
      if (!result?.equipment_id) throw new Error("Réponse de création de l’équipement incomplète.");
      toast.success(result.matched_existing ? "Un équipement existant a été retrouvé et rattaché." : result.already_created ? "Un équipement était déjà rattaché à cette demande." : "Équipement créé et rattaché au site ERP.");
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de créer l’équipement. Vérifiez le client et le site.");
    } finally {
      setCreatingEquipmentId(null);
    }
  }

  async function createInterventionDraft(request: IntakeRequest) {
    setCreatingInterventionDraftId(request.id);
    try {
      const { data, error } = await supabase.rpc("create_public_intake_intervention_draft", {
        p_request_id: request.id,
      });
      if (error) throw error;
      const result = data as { draft_id?: string; already_created?: boolean; status?: string } | null;
      if (!result?.draft_id) throw new Error("Réponse de préparation incomplète.");
      setInterventionDrafts((current) => ({ ...current, [request.id]: result.draft_id! }));
      setDraftIds((current) => ({ ...current, [request.id]: result.draft_id! }));
      toast.success(result.already_created ? "Le brouillon d’intervention existe déjà ; aucun doublon créé." : "Brouillon d’intervention préparé. Il reste à contrôler et planifier.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de préparer le brouillon d’intervention.");
    } finally {
      setCreatingInterventionDraftId(null);
    }
  }

  async function previewDraftAssignment(requestId: string) {
    const draftId = draftIds[requestId] ?? interventionDrafts[requestId];
    const schedule = draftSchedules[requestId];
    if (!draftId || !schedule?.date || !schedule.start || !schedule.end || !schedule.technicianId) {
      toast.error("Choisissez un technicien, une date et une heure de début et de fin.");
      return;
    }
    if (schedule.end <= schedule.start) {
      toast.error("L’heure de fin doit être postérieure à l’heure de début.");
      return;
    }
    setPreviewingDraftId(requestId);
    try {
      const { data, error } = await supabase.rpc("preview_public_intake_draft_assignment", {
        p_draft_id: draftId,
        p_technician_id: schedule.technicianId,
        p_local_date: schedule.date,
        p_start_time: schedule.start,
        p_end_time: schedule.end,
      });
      if (error) throw error;
      const result = data as { availability?: DraftPreview; available?: boolean; reason?: string; is_preview_only?: boolean } | null;
      const availability = result?.availability ?? result;
      if (!availability) throw new Error("Réponse de disponibilité incomplète.");
      setDraftPreviews((current) => ({ ...current, [requestId]: { ...availability, is_preview_only: result?.is_preview_only } }));
      toast.success(availability.available ? "Technicien disponible sur ce créneau. Aucun rendez-vous n’est encore réservé." : "Créneau indisponible : consultez le motif.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de vérifier ce créneau.");
    } finally {
      setPreviewingDraftId(null);
    }
  }

  async function confirmDraftAssignment(requestId: string) {
    const draftId = draftIds[requestId] ?? interventionDrafts[requestId];
    const schedule = draftSchedules[requestId];
    if (!draftId || !schedule?.date || !schedule.start || !schedule.end || !schedule.technicianId) {
      toast.error("Choisissez un technicien, une date et un horaire complet.");
      return;
    }
    if (schedule.end <= schedule.start) {
      toast.error("L’heure de fin doit être postérieure à l’heure de début.");
      return;
    }
    setConfirmingDraftId(requestId);
    try {
      const { data, error } = await supabase.rpc("confirm_public_intake_intervention_draft", {
        p_draft_id: draftId,
        p_technician_id: schedule.technicianId,
        p_local_date: schedule.date,
        p_start_time: schedule.start,
        p_end_time: schedule.end,
      });
      if (error) throw error;
      const result = data as { reference?: string; intervention_id?: string; already_confirmed?: boolean } | null;
      if (!result?.intervention_id) throw new Error("La confirmation n’a pas retourné d’intervention.");
      toast.success(result.already_confirmed
        ? "Cette demande était déjà planifiée."
        : `Intervention ${result.reference ?? ""} créée et technicien affecté.`);
      setDraftPreviews((current) => ({ ...current, [requestId]: { available: false, reason: "Intervention déjà planifiée." } }));
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de confirmer la planification.");
    } finally {
      setConfirmingDraftId(null);
    }
  }

  async function updateClientRequestStatus(id: string, status: ClientRequestStatus) {
    setUpdatingId(id);
    try {
      const { data, error } = await supabase.from("client_service_requests")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id).select("id").maybeSingle();
      if (error || !data) {
        toast.error("Modification refusée. Vérifiez vos droits ou réessayez.");
        return;
      }
      setClientRequests((current) => current.map((request) => request.id === id ? { ...request, status, updated_at: new Date().toISOString() } : request));
      toast.success("Suivi de la demande client mis à jour.");
    } catch {
      toast.error("Impossible de joindre le serveur. Le statut n'a pas été modifié.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">Demandes entrantes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Demandes reçues depuis le site public de l’entreprise.</p>
        </div>
        <Button variant="outline" onClick={() => void loadRequests()} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      <div role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <strong>Réception et préqualification.</strong> Les demandes du site sont conservées avec leur historique. Vous pouvez les qualifier, les rattacher à un client, un site et un équipement ERP, puis préparer et planifier une intervention après contrôle des disponibilités.
      </div>

      <Card>
        <CardHeader><CardTitle className="text-navy">Demandes des clients connectés</CardTitle><p className="text-sm text-muted-foreground">Demandes transmises depuis leur espace client sécurisé.</p></CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : clientRequests.length === 0 ? <p className="text-sm text-muted-foreground">Aucune demande client connectée pour le moment.</p> : clientRequests.map((request) => (
            <div key={request.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-navy">{request.subject}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(request.created_at)} · Demande depuis l’espace client · {request.request_type}</p></div><Badge variant={request.urgency === "normale" ? "secondary" : "destructive"}>{urgencyLabels[request.urgency] ?? request.urgency}</Badge></div>
              <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm leading-6">{request.message}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <span className="text-xs text-muted-foreground">État : {request.status === "en_attente" ? "En attente" : statusLabels[request.status as IntakeStatus] ?? request.status}</span>
                <Select value={request.status} onValueChange={(value) => void updateClientRequestStatus(request.id, value as ClientRequestStatus)} disabled={updatingId === request.id}>
                  <SelectTrigger className="w-40" aria-label={`Statut de ${request.subject}`}><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="nouvelle">Nouvelle</SelectItem><SelectItem value="en_cours">En cours</SelectItem><SelectItem value="en_attente">En attente</SelectItem><SelectItem value="traitee">Traitée</SelectItem><SelectItem value="archivee">Archivée</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un contact, une entreprise, un équipement…" aria-label="Rechercher une demande" />
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="sm:w-52" aria-label="Filtrer par statut"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="toutes">Tous les statuts</SelectItem>
            <SelectItem value="nouvelle">Nouvelles</SelectItem>
            <SelectItem value="en_cours">En cours</SelectItem>
            <SelectItem value="traitee">Traitées</SelectItem>
            <SelectItem value="archivee">Archivées</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loadError ? (
        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="font-semibold text-navy">Demandes non accessibles</h2>
            <p className="mt-2 text-sm text-muted-foreground">La base de données n'a pas autorisé cette lecture ou le service est indisponible. Seuls les profils actifs Administrateur et Secrétaire peuvent consulter ces demandes. Le choix de rôle dans l'interface ne donne aucun droit supplémentaire.</p>
            <Button className="mt-4" variant="outline" onClick={() => void loadRequests()}>Réessayer</Button>
          </CardContent>
        </Card>
      ) : loading ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Chargement des demandes…</CardContent></Card>
      ) : visibleRequests.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <Inbox className="mx-auto h-9 w-9 text-muted-foreground" />
            <p className="mt-3 font-semibold text-navy">Aucune demande à afficher</p>
            <p className="mt-1 text-sm text-muted-foreground">{requests.length === 0 ? "Les demandes reçues depuis le formulaire public apparaîtront ici." : "Aucune demande ne correspond à votre recherche."}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{visibleRequests.length} demande(s) affichée(s) · 100 dernières au maximum</p>
          {visibleRequests.map((request) => {
            const status = (request.status in statusLabels ? request.status : "nouvelle") as IntakeStatus;
            const urgent = request.urgency !== "normale";
            return (
              <Card key={request.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-base">{request.contact_name}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDate(request.created_at)} · {request.client_type === "professionnel" ? "Professionnel" : "Particulier"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{statusLabels[status]}</Badge>
                      <Badge variant={urgent ? "destructive" : "secondary"}>{urgencyLabels[request.urgency] ?? "Normale"}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <p><span className="text-muted-foreground">Objet :</span> {requestTypeLabels[request.request_type] ?? request.request_type}</p>
                    <p><span className="text-muted-foreground">Téléphone :</span> <a className="font-medium underline underline-offset-2" href={`tel:${request.phone}`}>{request.phone}</a></p>
                    {request.email && <p><span className="text-muted-foreground">E-mail :</span> <a className="font-medium underline underline-offset-2" href={`mailto:${request.email}`}>{request.email}</a></p>}
                    {request.company && <p><span className="text-muted-foreground">Entreprise :</span> {request.company}</p>}
                    {request.city && <p><span className="text-muted-foreground">Ville :</span> {request.city}</p>}
                    {request.equipment && <p><span className="text-muted-foreground">Équipement :</span> {request.equipment}</p>}
                    {request.installation_address && <p><span className="text-muted-foreground">Adresse / quartier :</span> {request.installation_address}</p>}
                    {request.equipment_brand && <p><span className="text-muted-foreground">Marque :</span> {request.equipment_brand}</p>}
                    {request.equipment_model && <p><span className="text-muted-foreground">Modèle :</span> {request.equipment_model}</p>}
                    {request.preferred_timing && <p><span className="text-muted-foreground">Période / fréquence souhaitée :</span> {request.preferred_timing}</p>}
                    {request.symptoms && <div className="sm:col-span-2"><span className="text-muted-foreground">Symptômes déclarés :</span><p className="mt-1 whitespace-pre-wrap">{request.symptoms}</p></div>}
                  </div>
                  <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm leading-6">{request.message}</p>
                  <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                    <span className="mr-auto text-xs text-muted-foreground">Mettre à jour le suivi</span>
                    <Select value={status} onValueChange={(value) => void updateStatus(request.id, value as IntakeStatus)} disabled={updatingId === request.id}>
                      <SelectTrigger className="w-40" aria-label={`Statut de la demande de ${request.contact_name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nouvelle">Nouvelle</SelectItem>
                        <SelectItem value="en_cours">En cours</SelectItem>
                        <SelectItem value="traitee">Traitée</SelectItem>
                        <SelectItem value="archivee">Archivée</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-3 rounded-lg border border-primary/15 bg-primary/[0.03] p-4">
                    <div>
                      <p className="text-sm font-semibold text-navy">Qualification ERP</p>
                      <p className="text-xs text-muted-foreground">Cette étape prépare la reprise dans l’ERP sans créer automatiquement de client, devis ou intervention.</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                      <div className="space-y-1">
                        <label className="text-xs font-medium" htmlFor={`qualification-${request.id}`}>Étape de qualification</label>
                        <Select value={workflows[request.id]?.qualification_status ?? "a_qualifier"} onValueChange={(value) => editWorkflow(request.id, { qualification_status: value })}>
                          <SelectTrigger id={`qualification-${request.id}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="a_qualifier">À qualifier</SelectItem>
                            <SelectItem value="qualifiee">Qualifiée</SelectItem>
                            <SelectItem value="en_attente_client">En attente du client</SelectItem>
                            <SelectItem value="sans_suite">Sans suite</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium" htmlFor={`internal-note-${request.id}`}>Note interne (non visible par le demandeur)</label>
                        <Input id={`internal-note-${request.id}`} value={workflows[request.id]?.internal_note ?? ""} maxLength={4000} placeholder="Précisions, vérifications à faire, rappel à effectuer…" onChange={(event) => editWorkflow(request.id, { internal_note: event.target.value })} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">{workflows[request.id]?.matched_client_id ? "Client déjà rattaché" : "Aucun client ERP rattaché"} · {workflows[request.id]?.created_quote_id ? "Devis brouillon créé" : "Aucun devis créé"} · {workflows[request.id]?.created_intervention_id ? "Intervention créée" : "Aucune intervention créée"}</span>
                      <Button size="sm" variant="outline" onClick={() => void saveWorkflow(request.id)} disabled={savingWorkflowId === request.id || convertingId === request.id}>
                        {savingWorkflowId === request.id ? "Enregistrement…" : "Enregistrer la qualification"}
                      </Button>
                    </div>
                    <div className="space-y-2 border-t pt-3">
                      <p className="text-xs font-semibold text-navy">Rattacher au référentiel clients</p>
                      {workflows[request.id]?.matched_client_id ? (
                        <p className="text-sm text-muted-foreground">Cette demande est déjà liée à un client ERP. La création d'un nouveau client est désactivée pour éviter les doublons.</p>
                      ) : (
                        <>
                          <Input
                            value={clientSearchByRequest[request.id] ?? ""}
                            onChange={(event) => setClientSearchByRequest((current) => ({ ...current, [request.id]: event.target.value }))}
                            placeholder="Filtrer par nom, téléphone ou e-mail…"
                            aria-label="Rechercher un client existant"
                          />
                          <Select value={selectedClientIds[request.id] ?? ""} onValueChange={(value) => setSelectedClientIds((current) => ({ ...current, [request.id]: value }))}>
                            <SelectTrigger aria-label={`Choisir un client existant pour ${request.contact_name}`}><SelectValue placeholder="Choisir un client existant…" /></SelectTrigger>
                            <SelectContent>
                              {clients.filter((client) => {
                                const query = (clientSearchByRequest[request.id] ?? "").trim().toLowerCase();
                                return !query || [client.display_name, client.phone, client.email].filter(Boolean).join(" ").toLowerCase().includes(query);
                              }).map((client) => <SelectItem key={client.id} value={client.id}>{client.display_name} · {client.phone}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" onClick={() => void convertPublicRequest(request.id, false)} disabled={!selectedClientIds[request.id] || convertingId === request.id || savingWorkflowId === request.id}>
                              {convertingId === request.id ? "Rattachement…" : "Rattacher le client sélectionné"}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => void convertPublicRequest(request.id, true)} disabled={convertingId === request.id || savingWorkflowId === request.id}>
                              Créer une fiche client
                            </Button>
                          </div>
                        </>
                      )}
                      <p className="text-xs text-muted-foreground">Pour les demandes de devis, un devis brouillon sera créé. Une intervention nécessite d'abord un site avec adresse et un créneau confirmé ; elle ne sera pas planifiée automatiquement.</p>
                    </div>
                    {workflows[request.id]?.matched_client_id && (
                      <div className="space-y-2 border-t pt-3">
                        <p className="text-xs font-semibold text-navy">Site d'intervention</p>
                        {workflows[request.id]?.matched_site_id ? (
                          <p className="text-sm text-muted-foreground">Un site ERP est déjà rattaché à cette demande.</p>
                        ) : (
                          <>
                            <Input
                              value={siteDrafts[request.id]?.name ?? `${request.company || request.contact_name} — Site principal`}
                              onChange={(event) => updateSiteDraft(request.id, { name: event.target.value }, request)}
                              placeholder="Nom du site"
                              aria-label="Nom du site"
                              maxLength={160}
                            />
                            <Input
                              value={siteDrafts[request.id]?.address ?? ""}
                              onChange={(event) => updateSiteDraft(request.id, { address: event.target.value }, request)}
                              placeholder="Adresse précise du site"
                              aria-label="Adresse précise du site"
                              maxLength={300}
                            />
                            <Input
                              value={siteDrafts[request.id]?.city ?? request.city ?? ""}
                              onChange={(event) => updateSiteDraft(request.id, { city: event.target.value }, request)}
                              placeholder="Ville du site"
                              aria-label="Ville du site"
                              maxLength={120}
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void createSite(request)}
                              disabled={creatingSiteId === request.id || !siteDrafts[request.id]?.address?.trim() || !siteDrafts[request.id]?.city?.trim()}
                            >
                              {creatingSiteId === request.id ? "Création du site…" : "Créer et rattacher le site"}
                            </Button>
                          </>
                        )}
                        <p className="text-xs text-muted-foreground">L'adresse doit être vérifiée avec le demandeur. La création du site ne planifie pas encore une intervention.</p>
                      </div>
                    )}
                    {workflows[request.id]?.matched_site_id && request.request_type !== "devis" && (
                      <div className="space-y-2 border-t pt-3">
                        <p className="text-xs font-semibold text-navy">Préparer une intervention</p>
                        <p className="text-xs text-muted-foreground">
                          Crée uniquement un brouillon interne avec les informations déclarées. Aucun créneau ni technicien n’est réservé ; la disponibilité et les absences seront contrôlées avant toute planification.
                        </p>
                        {interventionDrafts[request.id] && (
                          <p className="text-xs text-emerald-700">Brouillon préparé · {interventionDrafts[request.id].slice(0, 8)}</p>
                        )}
                        <Button size="sm" variant="outline" onClick={() => void createInterventionDraft(request)} disabled={creatingInterventionDraftId === request.id}>
                          {creatingInterventionDraftId === request.id ? "Préparation…" : "Préparer / vérifier le brouillon"}
                        </Button>
                        <div className="grid gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
                          <p className="text-xs font-semibold text-navy sm:col-span-2">Prévisualiser un créneau et un technicien</p>
                          <Input type="date" value={draftSchedules[request.id]?.date ?? ""} onChange={(event) => setDraftSchedules((current) => ({ ...current, [request.id]: { date: event.target.value, start: current[request.id]?.start ?? "09:00", end: current[request.id]?.end ?? "10:00", technicianId: current[request.id]?.technicianId ?? "" } }))} aria-label="Date proposée" />
                          <Select value={draftSchedules[request.id]?.technicianId ?? ""} onValueChange={(value) => setDraftSchedules((current) => ({ ...current, [request.id]: { date: current[request.id]?.date ?? "", start: current[request.id]?.start ?? "09:00", end: current[request.id]?.end ?? "10:00", technicianId: value } }))}>
                            <SelectTrigger aria-label="Technicien proposé"><SelectValue placeholder="Choisir un technicien…" /></SelectTrigger>
                            <SelectContent>{technicians.map((technician) => <SelectItem key={technician.id} value={technician.id}>{technician.prenom} {technician.nom}</SelectItem>)}</SelectContent>
                          </Select>
                          <div className="grid grid-cols-2 gap-2">
                            <Input type="time" value={draftSchedules[request.id]?.start ?? "09:00"} onChange={(event) => setDraftSchedules((current) => ({ ...current, [request.id]: { date: current[request.id]?.date ?? "", start: event.target.value, end: current[request.id]?.end ?? "10:00", technicianId: current[request.id]?.technicianId ?? "" } }))} aria-label="Heure de début" />
                            <Input type="time" value={draftSchedules[request.id]?.end ?? "10:00"} onChange={(event) => setDraftSchedules((current) => ({ ...current, [request.id]: { date: current[request.id]?.date ?? "", start: current[request.id]?.start ?? "09:00", end: event.target.value, technicianId: current[request.id]?.technicianId ?? "" } }))} aria-label="Heure de fin" />
                          </div>
                          <Button size="sm" variant="outline" onClick={() => void previewDraftAssignment(request.id)} disabled={previewingDraftId === request.id || !technicians.length}>
                            {previewingDraftId === request.id ? "Vérification…" : "Vérifier la disponibilité"}
                          </Button>
                          {draftPreviews[request.id] && (
                            <div role="status" className="text-xs sm:col-span-2">
                              <Badge variant={draftPreviews[request.id].available ? "default" : "destructive"}>{draftPreviews[request.id].available ? "Disponible" : "Indisponible"}</Badge>
                              <p className="mt-1 text-muted-foreground">{draftPreviews[request.id].reason ?? "Aucun motif retourné."}</p>
                              <p className="mt-1 font-medium text-amber-700">Prévisualisation uniquement : aucun créneau n’est réservé et aucune notification n’est envoyée.</p>
                            </div>
                          )}
                          {workflows[request.id]?.created_intervention_id ? (() => {
                            const interventionId = workflows[request.id].created_intervention_id!;
                            const intervention = createdInterventions[interventionId];
                            const technician = intervention?.assigned_technician_id ? technicians.find((item) => item.id === intervention.assigned_technician_id) : undefined;
                            return (
                              <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950 sm:col-span-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <strong>Intervention créée et affectée</strong>
                                  <Badge variant="default">{intervention?.status ?? "Planifiée"}</Badge>
                                </div>
                                {intervention ? (
                                  <div className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
                                    <p><span className="font-medium">Référence :</span> {intervention.reference}</p>
                                    <p><span className="font-medium">Intervention :</span> {intervention.title}</p>
                                    <p><span className="font-medium">Début :</span> {intervention.planned_start ? formatDate(intervention.planned_start) : "Non renseigné"}</p>
                                    <p><span className="font-medium">Fin :</span> {intervention.planned_end ? formatDate(intervention.planned_end) : "Non renseignée"}</p>
                                    <p className="sm:col-span-2"><span className="font-medium">Technicien :</span> {technician ? `${technician.prenom} ${technician.nom}` : "Affectation enregistrée"}</p>
                                  </div>
                                ) : <p className="mt-1 text-xs">L’intervention est liée au dossier ERP (identifiant : {interventionId}), mais ses détails ne sont pas accessibles depuis cette vue.</p>}
                                <p className="mt-2 text-xs text-muted-foreground">Le rendez-vous est enregistré dans le planning ERP. Aucune notification automatique n’a été envoyée.</p>
                              </div>
                            );
                          })() : draftPreviews[request.id]?.available ? (
                            <Button size="sm" onClick={() => void confirmDraftAssignment(request.id)} disabled={confirmingDraftId === request.id}>
                              {confirmingDraftId === request.id ? "Confirmation…" : "Confirmer et planifier l’intervention"}
                            </Button>
                          ) : null}
                          {!technicians.length && <p className="text-xs text-muted-foreground sm:col-span-2">Aucun technicien actif n’est actuellement proposé.</p>}
                        </div>
                      </div>
                    )}
                    {workflows[request.id]?.matched_site_id && (
                      <div className="space-y-2 border-t pt-3">
                        <p className="text-xs font-semibold text-navy">Équipement à rattacher au site</p>
                        {workflows[request.id]?.matched_equipment_id ? (
                          <p className="text-sm text-muted-foreground">Un équipement ERP est déjà rattaché à cette demande.</p>
                        ) : (
                          <>
                            <p className="text-xs text-muted-foreground">Si l’équipement figure déjà dans le parc, rattachez-le ici pour éviter un doublon. Seuls les équipements du client et du site liés à cette demande sont proposés.</p>
                            <Select value={selectedEquipmentIds[request.id] ?? ""} onValueChange={(value) => setSelectedEquipmentIds((current) => ({ ...current, [request.id]: value }))}>
                              <SelectTrigger aria-label="Équipement existant du site"><SelectValue placeholder="Choisir un équipement existant…" /></SelectTrigger>
                              <SelectContent>
                                {equipments.filter((item) => item.client_id === workflows[request.id]?.matched_client_id && item.site_id === workflows[request.id]?.matched_site_id && item.status !== "retire").map((item) => <SelectItem key={item.id} value={item.id}>{item.asset_code} · {item.designation}{item.brand ? ` · ${item.brand}` : ""}</SelectItem>)}
                              </SelectContent>
                            </Select>
                            <Button size="sm" variant="outline" onClick={() => void linkExistingEquipment(request.id)} disabled={!selectedEquipmentIds[request.id] || linkingEquipmentId === request.id}>
                              {linkingEquipmentId === request.id ? "Rattachement…" : "Rattacher cet équipement existant"}
                            </Button>
                            <div className="border-t pt-3">
                              <p className="text-xs font-medium text-navy">Ou créer une nouvelle fiche après vérification</p>
                            </div>
                            <p className="text-xs text-muted-foreground">Vérifiez physiquement ou avec le client les informations déclarées avant de créer la fiche. Le modèle déclaré n’est pas considéré comme un numéro de série.</p>
                            <Input
                              value={equipmentDesignations[request.id] ?? request.equipment ?? ""}
                              onChange={(event) => setEquipmentDesignations((current) => ({ ...current, [request.id]: event.target.value }))}
                              placeholder="Désignation précise de l’équipement"
                              aria-label="Désignation de l’équipement"
                              maxLength={180}
                            />
                            <Select value={equipmentCategories[request.id] ?? ""} onValueChange={(value) => setEquipmentCategories((current) => ({ ...current, [request.id]: value }))}>
                              <SelectTrigger aria-label="Catégorie de l’équipement"><SelectValue placeholder="Confirmer la catégorie…" /></SelectTrigger>
                              <SelectContent>
                                {["Climatisation","Chambre froide","Vitrine réfrigérée","Groupe frigorifique","Pompe à chaleur","Autre"].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                              </SelectContent>
                            </Select>
                            <Button size="sm" variant="outline" onClick={() => void createEquipment(request)} disabled={creatingEquipmentId === request.id || !(equipmentCategories[request.id]) || (equipmentDesignations[request.id] ?? request.equipment ?? "").trim().length < 2}>
                              {creatingEquipmentId === request.id ? "Création…" : "Créer et rattacher l’équipement"}
                            </Button>
                          </>
                        )}
                        <p className="text-xs text-muted-foreground">La fiche reprend la marque et le modèle déclarés. Elle ne crée ni diagnostic ni intervention et reste liée au client et au site vérifiés.</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
