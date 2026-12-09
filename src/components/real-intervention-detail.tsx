import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Clock3, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { canManageBusinessRecords } from "@/lib/role-access";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Tables } from "@/integrations/supabase/types";
import { businessDateTimeToUtc, formatBusinessDateTimeLocal, businessWeekday, getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { evaluateTechnicianAssignment } from "@/lib/technician-capacity";
import { RealInterventionReport } from "@/components/real-intervention-report";
import { InterventionPartsPanel } from "@/components/spare-parts-tracking";
import { InterventionCommercialHandoff } from "@/components/intervention-commercial-handoff";

type Intervention = Tables<"interventions">;
type Event = Tables<"intervention_events">;

const statusLabels: Record<string, string> = {
  planifiee: "Planifiée", confirmee: "Confirmée", en_route: "En route",
  en_cours: "En cours", en_attente: "En attente", terminee: "Terminée", annulee: "Annulée",
};
const urgencyLabels: Record<string, string> = { normale: "Normale", urgente: "Urgente", critique: "Critique" };
const typeLabels: Record<string, string> = {
  depannage: "Dépannage", diagnostic: "Diagnostic", maintenance_preventive: "Maintenance préventive",
  installation: "Installation", controle: "Contrôle", autre: "Autre",
};
const transitions: Record<string, string[]> = {
  planifiee: ["confirmee", "annulee"],
  confirmee: ["en_route", "en_cours", "annulee"],
  en_route: ["en_cours", "annulee"],
  en_cours: ["en_attente", "terminee"],
  en_attente: ["en_cours", "annulee"],
  terminee: [],
  annulee: [],
};
const technicianTransitions = new Set(["en_route", "en_cours", "en_attente", "terminee"]);
const eventLabels: Record<string, string> = {
  created: "Intervention créée",
  updated: "Informations modifiées",
  status_changed: "Changement de statut",
  assigned: "Affectation du technicien modifiée",
  rapport_brouillon_cree: "Rapport créé",
  rapport_soumis: "Rapport soumis",
  rapport_a_corriger: "Correction demandée",
  rapport_valide: "Rapport validé",
};

function eventDetails(event: Event, technicianNames: Map<string, string>): string[] {
  const details = event.details as Record<string, unknown>;
  const lines: string[] = [];
  if (typeof details["reference"] === "string") lines.push("Référence : " + details["reference"]);
  if (typeof details["title"] === "string") lines.push("Objet : " + details["title"]);
  if (details["title_changed"] === true) lines.push("Objet de l'intervention modifié");
  if (details["schedule_changed"] === true) {
    lines.push("Date ou horaires du rendez-vous modifiés");
    const slotLabel = (start: string, end: string) =>
      `${new Date(start).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })} – ${new Date(end).toLocaleTimeString("fr-FR", { timeZone: getBusinessTimeZone() })}`;
    if (typeof details["old_planned_start"] === "string" && typeof details["old_planned_end"] === "string"
      && typeof details["new_planned_start"] === "string" && typeof details["new_planned_end"] === "string") {
      lines.push(`Ancien rendez-vous : ${slotLabel(details["old_planned_start"], details["old_planned_end"])}`);
      lines.push(`Nouveau rendez-vous : ${slotLabel(details["new_planned_start"], details["new_planned_end"])}`);
    }
  } else if (typeof details["new_planned_start"] === "string" && typeof details["new_planned_end"] === "string") {
    lines.push(`Rendez-vous initial : ${new Date(details["new_planned_start"]).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })} – ${new Date(details["new_planned_end"]).toLocaleTimeString("fr-FR", { timeZone: getBusinessTimeZone() })}`);
  }
  if (details["assignment_changed"] === true) {
    const oldId = typeof details["old_assigned_technician_id"] === "string" ? details["old_assigned_technician_id"] : null;
    const newId = typeof details["new_assigned_technician_id"] === "string" ? details["new_assigned_technician_id"] : null;
    const nameFor = (id: string | null) => id ? technicianNames.get(id) ?? "Technicien non disponible" : "Aucun technicien";
    lines.push("Ancien technicien : " + nameFor(oldId));
    lines.push("Nouveau technicien : " + nameFor(newId));
  }
  if (typeof details["review_note"] === "string" && details["review_note"].trim()) lines.push("Motif : " + details["review_note"]);
  return lines;
}

function allowedTransitions(current: Intervention, roles: string[], userId?: string) {
  const adminOrSecretary = roles.includes("admin") || roles.includes("secretaire");
  if (adminOrSecretary) return transitions[current.status] ?? [];
  if (roles.includes("technicien") && current.assigned_technician_id === userId) {
    return (transitions[current.status] ?? []).filter((status) => technicianTransitions.has(status));
  }
  return [];
}

export function RealInterventionDetail({ id }: { id: string }) {
  useCompanyTimezone();
  const { roles } = useRole();
  const canEdit = canManageBusinessRecords(roles) && (roles.includes("admin") || roles.includes("secretaire"));
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: "", description: "", urgency: "normale", plannedDate: "", startTime: "", endTime: "", assignedTechnicianId: "", internalNotes: "" });
  const qc = useQueryClient();
  const userQuery = useQuery({
    queryKey: ["auth", "current-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error("Session expirée.");
      return data.user;
    },
    staleTime: 60_000,
  });
  const interventionQuery = useQuery({
    queryKey: ["business", "interventions", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("interventions").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Intervention;
    },
  });
  const canViewHistory = roles.includes("admin") || roles.includes("secretaire") || roles.includes("technicien");
  const eventsQuery = useQuery({
    queryKey: ["business", "interventions", id, "events"],
    enabled: canViewHistory,
    queryFn: async () => {
      const { data, error } = await supabase.from("intervention_events").select("*").eq("intervention_id", id).order("created_at", { ascending: false });
      if (error) throw error;
      return data as Event[];
    },
  });
  const eventActorsQuery = useQuery({
    queryKey: ["business", "interventions", id, "event-actors", eventsQuery.data?.map((event) => event.actor_id).filter(Boolean).join(",")],
    enabled: Boolean(eventsQuery.data?.some((event) => event.actor_id) && (roles.includes("admin") || roles.includes("secretaire"))),
    queryFn: async () => {
      const actorIds = [...new Set((eventsQuery.data ?? []).map((event) => event.actor_id).filter((value): value is string => Boolean(value)))];
      if (!actorIds.length) return [];
      const { data, error } = await supabase.from("profiles").select("id,prenom,nom").in("id", actorIds);
      if (error) throw error;
      return data ?? [];
    },
  });
  const actorNames = new Map((eventActorsQuery.data ?? []).map((actor) => [actor.id, [actor.prenom, actor.nom].filter(Boolean).join(" ") || "Utilisateur"]));

  const labelsQuery = useQuery({
    queryKey: ["business", "interventions", "detail-labels", id],
    queryFn: async () => {
      const current = interventionQuery.data;
      if (!current) return null;
      const [client, site, equipment, technicians] = await Promise.all([
        supabase.from("clients").select("display_name").eq("id", current.client_id).maybeSingle(),
        supabase.from("client_sites").select("name,address,city,access_instructions").eq("id", current.site_id).maybeSingle(),
        current.equipment_id
          ? supabase.from("equipments").select("asset_code,designation,brand,model,category").eq("id", current.equipment_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        supabase.rpc("list_active_technicians"),
      ]);
      const error = client.error || site.error || equipment.error || technicians.error;
      if (error) throw error;
      const tech = (technicians.data ?? []).find((item) => item.id === current.assigned_technician_id);
      return {
        client: client.data?.display_name ?? "Client",
        site: site.data,
        equipment: equipment.data,
        technician: tech ? [tech.prenom, tech.nom].filter(Boolean).join(" ") : current.assigned_technician_id ? "Technicien indisponible" : "Non affecté",
      };
    },
    enabled: !!interventionQuery.data,
  });
  const assignedHoursQuery = useQuery({
    queryKey: ["business", "technician-working-hours", interventionQuery.data?.assigned_technician_id],
    enabled: Boolean(interventionQuery.data?.assigned_technician_id),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours").select("*")
        .eq("technician_id", interventionQuery.data!.assigned_technician_id!);
      if (error) throw error;
      return data;
    },
  });
  const assignedHoursWarning = useMemo(() => {
    const current = interventionQuery.data;
    if (!current?.assigned_technician_id || !current.planned_start || !current.planned_end) return null;
    if (assignedHoursQuery.isPending) return null;
    if (assignedHoursQuery.isError) return "Les horaires habituels du technicien n'ont pas pu être vérifiés.";
    const start = formatBusinessDateTimeLocal(new Date(current.planned_start));
    const end = formatBusinessDateTimeLocal(new Date(current.planned_end));
    const schedule = assignedHoursQuery.data?.find((row) => row.weekday === businessWeekday(start.date));
    if (!schedule) return "Aucun horaire habituel n'est défini pour ce technicien à cette date.";
    if (!schedule.is_working_day) return "Le technicien n'est normalement pas prévu en travail ce jour.";
    if (start.date !== end.date || start.time < (schedule.starts_at ?? "") || end.time > (schedule.ends_at ?? "")) {
      return `Le créneau dépasse les horaires habituels du technicien (${schedule.starts_at?.slice(0, 5)}–${schedule.ends_at?.slice(0, 5)}).`;
    }
    if (schedule.break_starts_at && schedule.break_ends_at
      && start.time < schedule.break_ends_at.slice(0, 5)
      && end.time > schedule.break_starts_at.slice(0, 5)) {
      return "Le créneau chevauche la pause habituelle du technicien.";
    }
    return null;
  }, [interventionQuery.data, assignedHoursQuery.data, assignedHoursQuery.isPending, assignedHoursQuery.isError]);

  const editScheduleWarning = useMemo(() => {
    const current = interventionQuery.data;
    if (!editing || !current?.assigned_technician_id || editForm.assignedTechnicianId !== current.assigned_technician_id || !editForm.plannedDate || !editForm.startTime || !editForm.endTime) return null;
    if (assignedHoursQuery.isPending) return "Vérification des horaires habituels du technicien…";
    if (assignedHoursQuery.isError) return "Les horaires habituels n'ont pas pu être vérifiés. Contrôlez manuellement la disponibilité.";
    const schedule = assignedHoursQuery.data?.find((row) => row.weekday === businessWeekday(editForm.plannedDate));
    if (!schedule) return "Aucun horaire habituel n'est défini pour ce technicien à cette date.";
    if (!schedule.is_working_day) return "Le technicien n'est normalement pas prévu en travail ce jour.";
    if (editForm.startTime < (schedule.starts_at ?? "") || editForm.endTime > (schedule.ends_at ?? "")) {
      return `Le créneau dépasse les horaires habituels du technicien (${schedule.starts_at?.slice(0, 5)}–${schedule.ends_at?.slice(0, 5)}).`;
    }
    if (schedule.break_starts_at && schedule.break_ends_at
      && editForm.startTime < schedule.break_ends_at.slice(0, 5)
      && editForm.endTime > schedule.break_starts_at.slice(0, 5)) {
      return "Le créneau chevauche la pause habituelle du technicien.";
    }
    return null;
  }, [editing, interventionQuery.data, editForm.plannedDate, editForm.startTime, editForm.endTime, editForm.assignedTechnicianId, assignedHoursQuery.data, assignedHoursQuery.isPending, assignedHoursQuery.isError]);

  const techniciansQuery = useQuery({
    queryKey: ["business", "active-technicians"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_active_technicians");
      if (error) throw error;
      return (data ?? []) as { id: string; prenom: string | null; nom: string | null }[];
    },
    enabled: canEdit,
    staleTime: 60_000,
  });

  const assignmentWindow = useMemo(() => {
    const current = interventionQuery.data;
    if (!current || !editing || !editForm.plannedDate || !editForm.startTime || !editForm.endTime) return current;
    const start = businessDateTimeToUtc(editForm.plannedDate, editForm.startTime);
    const end = businessDateTimeToUtc(editForm.plannedDate, editForm.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return current;
    return { ...current, planned_start: start.toISOString(), planned_end: end.toISOString() };
  }, [interventionQuery.data, editing, editForm.plannedDate, editForm.startTime, editForm.endTime]);
  const assignmentSchedulesQuery = useQuery({
    queryKey: ["business", "assignment-schedules", id, assignmentWindow?.planned_start],
    enabled: Boolean(canEdit && assignmentWindow?.planned_start),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours").select("*");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 30_000,
  });
  const assignmentAbsencesQuery = useQuery({
    queryKey: ["business", "assignment-absences", id, assignmentWindow?.planned_start, assignmentWindow?.planned_end],
    enabled: Boolean(canEdit && assignmentWindow?.planned_start && assignmentWindow?.planned_end),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_absences")
        .select("technician_id,starts_at,ends_at")
        .lt("starts_at", assignmentWindow!.planned_end)
        .gt("ends_at", assignmentWindow!.planned_start);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 30_000,
  });
  const assignmentInterventionsQuery = useQuery({
    queryKey: ["business", "assignment-interventions", id, assignmentWindow?.planned_start, assignmentWindow?.planned_end],
    enabled: Boolean(canEdit && assignmentWindow?.planned_start && assignmentWindow?.planned_end),
    queryFn: async () => {
      const { data, error } = await supabase.from("interventions")
        .select("id,assigned_technician_id,planned_start,planned_end")
        .neq("status", "terminee")
        .neq("status", "annulee")
        .neq("id", id)
        .not("assigned_technician_id", "is", null)
        .lt("planned_start", assignmentWindow!.planned_end)
        .gt("planned_end", assignmentWindow!.planned_start);
      if (error) throw error;
      return (data ?? []).filter((item) => item.assigned_technician_id).map((item) => ({
        technician_id: item.assigned_technician_id!,
        starts_at: item.planned_start,
        ends_at: item.planned_end,
      }));
    },
    staleTime: 15_000,
  });
  const assignmentAvailability = useMemo(() => {
    const current = assignmentWindow;
    if (!current) return [];
    const date = formatBusinessDateTimeLocal(new Date(current.planned_start)).date;
    const weekday = businessWeekday(date);
    return (techniciansQuery.data ?? []).map((technician) => {
      const schedule = assignmentSchedulesQuery.data?.find(
        (row) => row.technician_id === technician.id && row.weekday === weekday,
      );
      const availability = evaluateTechnicianAssignment({
        technicianId: technician.id,
        plannedStart: current.planned_start,
        plannedEnd: current.planned_end,
        schedule,
        absences: assignmentAbsencesQuery.data ?? [],
        interventions: assignmentInterventionsQuery.data ?? [],
      });
      return {
        ...technician,
        availability,
        label: [technician.prenom, technician.nom].filter(Boolean).join(" ") || "Technicien",
      };
    });
  }, [
    assignmentWindow,
    techniciansQuery.data,
    assignmentSchedulesQuery.data,
    assignmentAbsencesQuery.data,
    assignmentInterventionsQuery.data,
  ]);
  const assignmentChecksPending = assignmentSchedulesQuery.isPending
    || assignmentAbsencesQuery.isPending || assignmentInterventionsQuery.isPending;
  const assignmentChecksError = assignmentSchedulesQuery.isError
    || assignmentAbsencesQuery.isError || assignmentInterventionsQuery.isError;

  const updateAssignment = useMutation({
    mutationFn: async (technicianId: string) => {
      const { error } = await supabase.from("interventions")
        .update({ assigned_technician_id: technicianId === "none" ? null : technicianId })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["business", "interventions"] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", id] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", id, "events"] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", "detail-labels", id] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", "labels"] }),
      ]);
      toast.success("Affectation du technicien mise à jour.");
    },
    onError: (error) => {
      const e = error as { code?: string; message?: string };
      const message = e.message ?? "";
      if (message.includes("absence enregistrée")) {
        toast.error("Affectation refusée : ce technicien a une absence enregistrée sur cette période.");
      } else if (message.includes("déjà une intervention planifiée")) {
        toast.error("Affectation refusée : ce technicien a déjà une intervention sur ce créneau.");
      } else if (message.includes("horaires du technicien ne sont pas configurés")) {
        toast.error("Affectation refusée : configurez d'abord les horaires habituels du technicien pour ce jour.");
      } else if (message.includes("ne travaille pas le jour sélectionné")) {
        toast.error("Affectation refusée : ce jour n'est pas déclaré comme travaillé pour ce technicien.");
      } else if (message.includes("dépasse les horaires de travail")) {
        toast.error("Affectation refusée : le créneau dépasse les horaires habituels du technicien.");
      } else if (message.includes("chevauche la pause")) {
        toast.error("Affectation refusée : le créneau chevauche la pause du technicien.");
      } else if (e.code === "23P01") {
        toast.error("Conflit de planning : le technicien ou l'équipement est déjà réservé sur ce créneau.");
      } else {
        toast.error(message || "Impossible de modifier l'affectation.");
      }
    },
  });

  const updateStatus = useMutation({
    mutationFn: async (nextStatus: string) => {
      const { error } = await supabase.from("interventions").update({ status: nextStatus }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["business", "interventions"] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", id] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", id, "events"] }),
      ]);
      toast.success("Statut de l'intervention mis à jour.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Transition impossible. Vérifiez vos droits."),
  });

  const saveDetails = useMutation({
    mutationFn: async () => {
      if (!intervention) throw new Error("Intervention introuvable.");
      const start = businessDateTimeToUtc(editForm.plannedDate, editForm.startTime);
      const end = businessDateTimeToUtc(editForm.plannedDate, editForm.endTime);
      if (!editForm.title.trim()) throw new Error("L'objet de l'intervention est obligatoire.");
      if (!editForm.plannedDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        throw new Error("Vérifiez la date et les horaires : la fin doit être postérieure au début.");
      }
      const { error } = await supabase.from("interventions").update({
        title: editForm.title.trim(),
        description: editForm.description.trim() || null,
        urgency: editForm.urgency,
        planned_start: start.toISOString(),
        planned_end: end.toISOString(),
        assigned_technician_id: editForm.assignedTechnicianId === "none" ? null : editForm.assignedTechnicianId || null,
        internal_notes: editForm.internalNotes.trim() || null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["business", "interventions"] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", id] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", id, "events"] }),
      ]);
      setEditing(false);
      toast.success("Intervention mise à jour.");
    },
    onError: (error) => { const e = error as { code?: string; message?: string }; toast.error(e.code === "23P01" || e.message?.includes("déjà une intervention") ? "Conflit de planning : le technicien ou l'équipement est déjà réservé sur ce créneau. Choisissez un autre horaire." : e.message || "Modification impossible."); },
  });

  const beginEdit = () => {
    if (!intervention) return;
    const start = new Date(intervention.planned_start);
    const end = new Date(intervention.planned_end);
    const localStart = formatBusinessDateTimeLocal(start);
    const localEnd = formatBusinessDateTimeLocal(end);
    setEditForm({
      title: intervention.title,
      description: intervention.description ?? "",
      urgency: intervention.urgency,
      plannedDate: localStart.date,
      startTime: localStart.time,
      endTime: localEnd.time,
      assignedTechnicianId: intervention.assigned_technician_id ?? "none",
      internalNotes: intervention.internal_notes ?? "",
    });
    setEditing(true);
  };

  const intervention = interventionQuery.data;
  const actions = useMemo(
    () => intervention ? allowedTransitions(intervention, roles, userQuery.data?.id) : [],
    [intervention, roles, userQuery.data?.id],
  );

  if (interventionQuery.isPending) return <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement de l'intervention…</CardContent></Card>;
  if (interventionQuery.isError || !intervention) return <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Intervention introuvable ou inaccessible.</p><p className="text-sm text-muted-foreground">{interventionQuery.error instanceof Error ? interventionQuery.error.message : "Vérifiez l'identifiant et vos autorisations."}</p><Button asChild variant="outline"><Link to="/app/interventions">Retour aux interventions</Link></Button></CardContent></Card>;

  const labels = labelsQuery.data;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <Link to="/app/interventions" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux interventions</Link>
      <Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" /> Imprimer</Button>
    </div>
    <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold text-navy sm:text-3xl">{intervention.reference}</h1><Badge variant="outline">{statusLabels[intervention.status] ?? intervention.status}</Badge><Badge variant={intervention.urgency === "critique" ? "destructive" : "secondary"}>{urgencyLabels[intervention.urgency] ?? intervention.urgency}</Badge></div>
    <Card><CardContent className="space-y-5 p-5">
      {canEdit && !editing && <div className="flex justify-end print:hidden"><Button variant="outline" onClick={beginEdit}>Modifier l'intervention</Button></div>}
      {editing && <form className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2 print:hidden" onSubmit={(event) => { event.preventDefault(); saveDetails.mutate(); }}>
        <h3 className="font-semibold sm:col-span-2">Modifier les informations et le créneau</h3>
        <p className="text-xs text-muted-foreground sm:col-span-2">Les horaires sont saisis dans le fuseau de l’entreprise ({getBusinessTimeZone()}).</p>
        <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Objet *</span><input required maxLength={180} className="w-full rounded-md border bg-background px-3 py-2" value={editForm.title} onChange={(e) => setEditForm((v) => ({ ...v, title: e.target.value }))} /></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Urgence</span><select className="w-full rounded-md border bg-background px-3 py-2" value={editForm.urgency} onChange={(e) => setEditForm((v) => ({ ...v, urgency: e.target.value }))}><option value="normale">Normale</option><option value="urgente">Urgente</option><option value="critique">Critique</option></select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Date prévue</span><input type="date" required className="w-full rounded-md border bg-background px-3 py-2" value={editForm.plannedDate} onChange={(e) => setEditForm((v) => ({ ...v, plannedDate: e.target.value }))} /></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Début</span><input type="time" required className="w-full rounded-md border bg-background px-3 py-2" value={editForm.startTime} onChange={(e) => setEditForm((v) => ({ ...v, startTime: e.target.value }))} /></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Fin</span><input type="time" required className="w-full rounded-md border bg-background px-3 py-2" value={editForm.endTime} onChange={(e) => setEditForm((v) => ({ ...v, endTime: e.target.value }))} /></label>
        <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Technicien affecté</span><select className="w-full rounded-md border bg-background px-3 py-2" value={editForm.assignedTechnicianId} onChange={(e) => setEditForm((v) => ({ ...v, assignedTechnicianId: e.target.value }))}><option value="none">Aucun technicien</option>{(techniciansQuery.data ?? []).map((technician) => <option key={technician.id} value={technician.id}>{[technician.prenom, technician.nom].filter(Boolean).join(" ") || "Technicien"}</option>)}</select>{techniciansQuery.isError && <span className="text-xs text-destructive">Impossible de charger les techniciens actifs.</span>}</label>
        {editForm.assignedTechnicianId && editForm.assignedTechnicianId !== "none" && <div className="rounded-md border p-3 text-sm sm:col-span-2"><p className="font-medium">Disponibilité sur le nouveau créneau</p>{assignmentChecksPending ? <p className="mt-1 text-xs text-muted-foreground">Vérification des horaires, absences et interventions…</p> : assignmentChecksError ? <p role="alert" className="mt-1 text-xs text-destructive">Vérification impossible. L'enregistrement est désactivé par précaution.</p> : <p className={assignmentAvailability.find((item) => item.id === editForm.assignedTechnicianId)?.availability.state === "available" ? "mt-1 text-xs text-emerald-700" : "mt-1 text-xs text-destructive"}>{assignmentAvailability.find((item) => item.id === editForm.assignedTechnicianId)?.availability.reason ?? "Technicien non disponible pour ce créneau."}</p>}</div>}
        <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Description</span><textarea rows={3} maxLength={2000} className="w-full rounded-md border bg-background px-3 py-2" value={editForm.description} onChange={(e) => setEditForm((v) => ({ ...v, description: e.target.value }))} /></label>
        {editScheduleWarning && <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2">{editScheduleWarning} Cet avertissement n’empêche pas l’enregistrement ; les conflits réels et les absences restent bloqués par la base de données.</p>}
        <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Notes internes</span><textarea rows={3} maxLength={2000} className="w-full rounded-md border bg-background px-3 py-2" value={editForm.internalNotes} onChange={(e) => setEditForm((v) => ({ ...v, internalNotes: e.target.value }))} /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" disabled={saveDetails.isPending || techniciansQuery.isPending || techniciansQuery.isError || (editForm.assignedTechnicianId !== "none" && Boolean(editForm.assignedTechnicianId) && (assignmentChecksPending || assignmentChecksError || assignmentAvailability.find((item) => item.id === editForm.assignedTechnicianId)?.availability.state !== "available"))}>{saveDetails.isPending ? "Enregistrement…" : "Enregistrer les modifications"}</Button><Button type="button" variant="outline" disabled={saveDetails.isPending} onClick={() => setEditing(false)}>Annuler</Button></div>
      </form>}
      <div><p className="text-sm text-muted-foreground">Objet</p><h2 className="text-xl font-semibold text-navy">{intervention.title}</h2>{intervention.description && <p className="mt-2 whitespace-pre-wrap text-sm">{intervention.description}</p>}</div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div><p className="text-xs text-muted-foreground">Client</p><p className="font-medium">{labels?.client ?? "Chargement…"}</p></div>
        <div><p className="text-xs text-muted-foreground">Site</p><p className="font-medium">{labels?.site?.name ?? "Chargement…"}</p><p className="text-sm text-muted-foreground">{labels?.site ? [labels.site.address, labels.site.city].filter(Boolean).join(", ") : ""}</p></div>
        <div><p className="text-xs text-muted-foreground">Équipement</p><p className="font-medium">{labels?.equipment ? `${labels.equipment.asset_code} · ${labels.equipment.designation}` : intervention.equipment_id ? "Chargement…" : "Non précisé"}</p></div>
        <div><p className="text-xs text-muted-foreground">Type</p><p className="font-medium">{typeLabels[intervention.intervention_type] ?? intervention.intervention_type}</p></div>
        <div className="space-y-2"><div><p className="text-xs text-muted-foreground">Technicien responsable</p><p className="font-medium">{labels?.technician ?? "Chargement…"}</p></div>{canEdit && <div className="print:hidden">
          <Select value={intervention.assigned_technician_id ?? "none"} onValueChange={(value) => updateAssignment.mutate(value)} disabled={editing || updateAssignment.isPending || techniciansQuery.isPending || assignmentChecksPending || assignmentChecksError}>
            <SelectTrigger aria-label="Modifier le technicien affecté" className="h-9"><SelectValue placeholder="Choisir un technicien" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Retirer l'affectation</SelectItem>
              {assignmentAvailability.map((technician) => <SelectItem key={technician.id} value={technician.id} disabled={technician.availability.state !== "available"}>{technician.label} · {technician.availability.state === "available" ? "Disponible" : "Indisponible"}</SelectItem>)}
            </SelectContent>
          </Select>
          {techniciansQuery.isError && <p className="mt-1 text-xs text-destructive">Impossible de charger les techniciens actifs.</p>}
          {assignmentChecksPending && <p className="mt-2 text-xs text-muted-foreground">Vérification des horaires, absences et interventions en cours…</p>}
          {assignmentChecksError && <p role="alert" className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">Disponibilités non vérifiées : l'affectation est temporairement désactivée.</p>}
          {!assignmentChecksPending && !assignmentChecksError && assignmentAvailability.length > 0 && <ul className="mt-2 space-y-1 rounded-md border p-2">
            {assignmentAvailability.map((technician) => <li key={technician.id} className="flex flex-wrap items-start justify-between gap-2 text-xs">
              <span className="font-medium">{technician.label}</span>
              <span className={technician.availability.state === "available" ? "text-emerald-700" : "text-amber-800"}>{technician.availability.reason}</span>
            </li>)}
          </ul>}
          <p className="mt-1 text-[11px] text-muted-foreground">Prévisualisation indicative dans le fuseau de l’entreprise ({getBusinessTimeZone()}). La base vérifie à nouveau l'affectation lors de l'enregistrement.</p>
        </div>}</div>
        <div><p className="text-xs text-muted-foreground">Créneau prévu</p><p className="font-medium">{new Date(intervention.planned_start).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })} – {new Date(intervention.planned_end).toLocaleTimeString("fr-FR", { timeZone: getBusinessTimeZone(), hour: "2-digit", minute: "2-digit" })}</p></div>
      </div>
      {assignedHoursWarning && <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{assignedHoursWarning} Fuseau horaire utilisé : {getBusinessTimeZone()}.</p>}
      {intervention.internal_notes && <div className="rounded-md bg-muted/60 p-3"><p className="text-xs font-semibold text-muted-foreground">Notes internes</p><p className="whitespace-pre-wrap text-sm">{intervention.internal_notes}</p></div>}
      {actions.length > 0 && <div className="space-y-2 border-t pt-4 print:hidden"><h3 className="font-semibold">Actions disponibles</h3><div className="flex flex-wrap gap-2">{actions.map((status) => <Button key={status} variant={status === "annulee" ? "destructive" : status === "terminee" ? "default" : "outline"} disabled={updateStatus.isPending} onClick={() => { if (status === "annulee" && !window.confirm("Confirmer l'annulation de cette intervention ?")) return; updateStatus.mutate(status); }}>{status === "annulee" ? "Annuler l'intervention" : status === "terminee" ? "Marquer terminée" : statusLabels[status]}</Button>)}</div></div>}
    </CardContent></Card>
    <InterventionCommercialHandoff
      interventionId={intervention.id}
      interventionStatus={intervention.status}
    />
    <RealInterventionReport
      intervention={intervention}
      clientName={labels?.client}
      siteName={labels?.site?.name}
      siteAddress={labels?.site ? [labels.site.address, labels.site.city].filter(Boolean).join(", ") : undefined}
      equipmentName={labels?.equipment ? `${labels.equipment.asset_code} · ${labels.equipment.designation}` : undefined}
      equipmentCategory={labels?.equipment?.category ?? "Autre"}
      technicianName={labels?.technician}
    />
    <InterventionPartsPanel interventionId={intervention.id} equipmentId={intervention.equipment_id} canRecord={roles.includes("admin") || roles.includes("secretaire") || (roles.includes("technicien") && intervention.assigned_technician_id === userQuery.data?.id)} canCancel={roles.includes("admin") || roles.includes("secretaire")} />
    {canViewHistory && <Card><CardContent className="space-y-3 p-5"><div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-muted-foreground" /><h2 className="font-semibold text-navy">Historique interne</h2></div>
      {eventsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement de l'historique…</p> : eventsQuery.isError ? <p className="text-sm text-destructive">Impossible de charger l'historique.</p> : eventsQuery.data?.length ? <ol className="space-y-4">{eventsQuery.data.map((event) => {
        const technicianNames = new Map((techniciansQuery.data ?? []).map((technician) => [technician.id, [technician.prenom, technician.nom].filter(Boolean).join(" ") || "Technicien"]));
        const details = eventDetails(event, technicianNames);
        const transition = event.old_status && event.new_status ? " : " + (statusLabels[event.old_status] ?? event.old_status) + " → " + (statusLabels[event.new_status] ?? event.new_status) : event.new_status ? " : " + (statusLabels[event.new_status] ?? event.new_status) : "";
        return <li key={event.id} className="relative border-l-2 border-border pb-1 pl-4 last:border-transparent">
          <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-primary" />
          <p className="text-sm font-semibold">{(eventLabels[event.event_type] ?? event.event_type) + transition}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })} · {event.actor_id ? actorNames.get(event.actor_id) ?? (eventActorsQuery.isPending ? "Chargement de l'auteur…" : "Utilisateur") : "Système"}</p>
          {details.length > 0 && <ul className="mt-2 space-y-1 text-sm text-muted-foreground">{details.map((line, index) => <li key={index}>• {line}</li>)}</ul>}
        </li>;
      })}</ol> : <p className="text-sm text-muted-foreground">Aucun événement enregistré.</p>}
    </CardContent></Card>}
  </div>;
}
