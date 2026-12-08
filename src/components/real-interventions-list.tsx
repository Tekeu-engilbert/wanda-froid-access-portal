import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { canManageBusinessRecords } from "@/lib/role-access";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { businessDateTimeToUtc, businessWeekday } from "@/lib/business-time";
import {
  calculateTechnicianCapacityHours,
  type TechnicianAbsenceInterval,
  type TechnicianScheduleRow,
} from "@/lib/technician-capacity";

type InterventionRow = Tables<"interventions">;
type InterventionInsert = TablesInsert<"interventions">;
type ClientOption = { id: string; display_name: string };
type SiteOption = { id: string; client_id: string; name: string; city: string };
type EquipmentOption = { id: string; client_id: string; site_id: string | null; asset_code: string; designation: string; status: string };
type TechnicianOption = { id: string; prenom: string | null; nom: string | null };
type WorkloadAbsence = TechnicianAbsenceInterval & { id: string };

const statusLabels: Record<string, string> = {
  planifiee: "Planifiée", confirmee: "Confirmée", en_route: "En route",
  en_cours: "En cours", en_attente: "En attente", terminee: "Terminée", annulee: "Annulée",
};
const urgencyLabels: Record<string, string> = { normale: "Normale", urgente: "Urgente", critique: "Critique" };
const typeLabels: Record<string, string> = {
  depannage: "Dépannage", diagnostic: "Diagnostic", maintenance_preventive: "Maintenance préventive",
  installation: "Installation", controle: "Contrôle", autre: "Autre",
};
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addBusinessDays = (date: string, offset: number) => {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
};
const technicianName = (t: TechnicianOption) => [t.prenom, t.nom].filter(Boolean).join(" ") || "Technicien";

export function RealInterventionsList() {
  const { roles } = useRole();
  const canCreate = canManageBusinessRecords(roles);
  const canViewWorkload = roles.some((role) => role === "admin" || role === "secretaire");
  const isTechnicianOnly = roles.includes("technicien") && !roles.some((r) => r === "admin" || r === "secretaire");
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("tous");
  const [urgency, setUrgency] = useState("tous");
  const planningPrefill = (() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const plannedDate = params.get("plannedDate") ?? "";
    const startTime = params.get("startTime") ?? "";
    const endTime = params.get("endTime") ?? "";
    const technicianId = params.get("technicianId") ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plannedDate)
      || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
      || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)
      || endTime <= startTime || !technicianId) return null;
    return { plannedDate, startTime, endTime, technicianId };
  })();
  const [showForm, setShowForm] = useState(Boolean(planningPrefill));
  const [form, setForm] = useState({
    client_id: "", site_id: "", equipment_id: "", title: "", description: "",
    intervention_type: "depannage", urgency: "normale",
    planned_date: planningPrefill?.plannedDate ?? today(),
    start_time: planningPrefill?.startTime ?? "08:00",
    end_time: planningPrefill?.endTime ?? "09:00",
    assigned_technician_id: planningPrefill?.technicianId ?? "",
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
  const effectiveTechnicianId = isTechnicianOnly ? authQuery.data?.id ?? "" : form.assigned_technician_id;
  const selectedTechnicianHoursQuery = useQuery({
    queryKey: ["business", "technician-working-hours", effectiveTechnicianId],
    enabled: showForm && Boolean(effectiveTechnicianId),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours").select("*")
        .eq("technician_id", effectiveTechnicianId);
      if (error) throw error;
      return data;
    },
  });
  const selectedTechnicianAbsencesQuery = useQuery({
    queryKey: ["business", "technician-absences", effectiveTechnicianId, form.planned_date, form.start_time, form.end_time],
    enabled: showForm && Boolean(effectiveTechnicianId) && Boolean(form.planned_date) && Boolean(form.start_time) && Boolean(form.end_time),
    queryFn: async () => {
      const slotStart = businessDateTimeToUtc(form.planned_date, form.start_time).toISOString();
      const slotEnd = businessDateTimeToUtc(form.planned_date, form.end_time).toISOString();
      const { data, error } = await supabase.from("technician_absences")
        .select("id,absence_type,starts_at,ends_at")
        .eq("technician_id", effectiveTechnicianId)
        .lt("starts_at", slotEnd)
        .gt("ends_at", slotStart)
        .order("starts_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
  const selectedTechnicianConflictsQuery = useQuery({
    queryKey: ["business", "technician-assignment-conflicts", effectiveTechnicianId, form.planned_date, form.start_time, form.end_time],
    enabled: showForm && canViewWorkload && Boolean(effectiveTechnicianId) && Boolean(form.planned_date) && Boolean(form.start_time) && Boolean(form.end_time),
    queryFn: async () => {
      const slotStart = businessDateTimeToUtc(form.planned_date, form.start_time).toISOString();
      const slotEnd = businessDateTimeToUtc(form.planned_date, form.end_time).toISOString();
      const { data, error } = await supabase.from("interventions")
        .select("id,reference,title,planned_start,planned_end")
        .eq("assigned_technician_id", effectiveTechnicianId)
        .not("status", "in", '("terminee","annulee")')
        .lt("planned_start", slotEnd)
        .gt("planned_end", slotStart)
        .order("planned_start");
      if (error) throw error;
      return data ?? [];
    },
  });
  const availabilityWarning = useMemo(() => {
    if (!effectiveTechnicianId || !form.planned_date || !form.start_time || !form.end_time) return null;
    if (selectedTechnicianHoursQuery.isPending || selectedTechnicianAbsencesQuery.isPending) return "Vérification des horaires et des absences du technicien…";
    if (selectedTechnicianHoursQuery.isError) return "Les horaires habituels n'ont pas pu être vérifiés. Contrôlez manuellement la disponibilité.";
    if (selectedTechnicianAbsencesQuery.isError) return "Les absences du technicien n'ont pas pu être vérifiées. Contrôlez manuellement la disponibilité.";
    if (canViewWorkload && selectedTechnicianConflictsQuery.isPending) return "Vérification des autres interventions de ce technicien…";
    if (canViewWorkload && selectedTechnicianConflictsQuery.isError) return "Les autres interventions du technicien n'ont pas pu être vérifiées. L'affectation doit être contrôlée avant validation.";
    if (canViewWorkload && selectedTechnicianConflictsQuery.data?.length) {
      const conflict = selectedTechnicianConflictsQuery.data[0];
      return `Conflit avec l'intervention ${conflict.reference} — ${conflict.title} (${new Date(conflict.planned_start).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}). Choisissez un autre créneau ou un autre technicien.`;
    }
    const weekday = businessWeekday(form.planned_date);
    const schedule = selectedTechnicianHoursQuery.data?.find((row) => row.weekday === weekday);
    if (!schedule) return "Aucun horaire habituel n'est défini pour ce jour. Vérifiez la disponibilité du technicien.";
    if (!schedule.is_working_day) return "Attention : le technicien n'est normalement pas prévu en travail ce jour.";
    if (form.start_time < (schedule.starts_at ?? "") || form.end_time > (schedule.ends_at ?? "")) {
      return `Attention : créneau en dehors des horaires habituels (${schedule.starts_at?.slice(0, 5)}–${schedule.ends_at?.slice(0, 5)}).`;
    }
    if (schedule.break_starts_at && schedule.break_ends_at
      && form.start_time < schedule.break_ends_at.slice(0, 5)
      && form.end_time > schedule.break_starts_at.slice(0, 5)) {
      return `Attention : le créneau chevauche la pause (${schedule.break_starts_at.slice(0, 5)}–${schedule.break_ends_at.slice(0, 5)}).`;
    }
    const overlappingAbsence = selectedTechnicianAbsencesQuery.data?.[0];
    if (overlappingAbsence) {
      const start = new Date(overlappingAbsence.starts_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
      const end = new Date(overlappingAbsence.ends_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
      const absenceType = overlappingAbsence.absence_type.replaceAll("_", " ");
      return `Attention : une absence (${absenceType}) est enregistrée du ${start} au ${end} sur ce créneau.`;
    }
    return null;
  }, [effectiveTechnicianId, form.planned_date, form.start_time, form.end_time, selectedTechnicianHoursQuery.data, selectedTechnicianHoursQuery.isPending, selectedTechnicianHoursQuery.isError, selectedTechnicianAbsencesQuery.data, selectedTechnicianAbsencesQuery.isPending, selectedTechnicianAbsencesQuery.isError, canViewWorkload, selectedTechnicianConflictsQuery.data, selectedTechnicianConflictsQuery.isPending, selectedTechnicianConflictsQuery.isError]);

  const interventionsQuery = useQuery({
    queryKey: ["business", "interventions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("interventions").select("*").order("planned_start", { ascending: true });
      if (error) throw error;
      return data as InterventionRow[];
    },
  });
  const workforceQuery = useQuery({
    queryKey: ["business", "active-technicians", "workload"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_active_technicians");
      if (error) throw error;
      return (data ?? []) as TechnicianOption[];
    },
    enabled: canViewWorkload,
  });
  const workingHoursQuery = useQuery({
    queryKey: ["business", "technician-working-hours", "workload"],
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours")
        .select("technician_id,weekday,is_working_day,starts_at,ends_at,break_starts_at,break_ends_at");
      if (error) throw error;
      return (data ?? []) as TechnicianScheduleRow[];
    },
    enabled: canViewWorkload,
  });
  const absencesQuery = useQuery({
    queryKey: ["business", "technician-absences", "upcoming-workload"],
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await supabase.from("technician_absences")
        .select("id,technician_id,starts_at,ends_at")
        .gte("ends_at", now)
        .order("starts_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as WorkloadAbsence[];
    },
    enabled: canViewWorkload,
  });
  const workloadRows = useMemo(() => {
    const technicians = workforceQuery.data ?? [];
    const all = interventionsQuery.data ?? [];
    const absences = absencesQuery.data ?? [];
    const schedules = workingHoursQuery.data ?? [];
    const now = Date.now();
    const startDate = today();
    const horizon = businessDateTimeToUtc(addBusinessDays(startDate, 7), "00:00").getTime();
    return technicians.map((technician) => {
      const assigned = all.filter((item) => item.assigned_technician_id === technician.id
        && item.status !== "terminee" && item.status !== "annulee");
      const nextWeek = assigned.filter((item) => {
        const start = new Date(item.planned_start).getTime();
        const end = new Date(item.planned_end).getTime();
        return start < horizon && end > now;
      });
      const scheduledHours = nextWeek.reduce((sum, item) => {
        const start = Math.max(now, new Date(item.planned_start).getTime());
        const end = Math.min(horizon, new Date(item.planned_end).getTime());
        return sum + Math.max(0, end - start) / 3_600_000;
      }, 0);
      const technicianAbsences = absences.filter((absence) => absence.technician_id === technician.id
        && new Date(absence.starts_at).getTime() < horizon
        && new Date(absence.ends_at).getTime() > now);
      const capacityHours = calculateTechnicianCapacityHours({
        technicianId: technician.id,
        schedules,
        absences,
        startDate,
        now,
        horizon,
      });
      return {
        id: technician.id,
        name: technicianName(technician),
        activeCount: assigned.length,
        nextWeekCount: nextWeek.length,
        scheduledHours,
        capacityHours,
        loadPercent: capacityHours !== null && capacityHours > 0
          ? (scheduledHours / capacityHours) * 100
          : null,
        absences: technicianAbsences.length,
      };
    }).sort((a, b) => b.scheduledHours - a.scheduledHours || b.activeCount - a.activeCount || a.name.localeCompare(b.name, "fr"));
  }, [workforceQuery.data, interventionsQuery.data, absencesQuery.data, workingHoursQuery.data]);

  const labelsQuery = useQuery({
    queryKey: ["business", "interventions", "labels"],
    queryFn: async () => {
      const [clients, sites, equipment, technicians] = await Promise.all([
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
        planned_start: businessDateTimeToUtc(form.planned_date, form.start_time).toISOString(),
        planned_end: businessDateTimeToUtc(form.planned_date, form.end_time).toISOString(),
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
      clearPlanningPrefill();
      setForm({ client_id: "", site_id: "", equipment_id: "", title: "", description: "", intervention_type: "depannage", urgency: "normale", planned_date: today(), start_time: "08:00", end_time: "09:00", assigned_technician_id: "", internal_notes: "" });
      toast.success("Intervention enregistrée dans la base partagée.");
    },
    onError: (error) => { const e = error as { code?: string; message?: string }; toast.error(e.code === "23P01" || e.message?.includes("déjà une intervention") ? "Conflit de planning : ce technicien ou cet équipement est déjà réservé sur ce créneau. Choisissez un autre horaire ou un autre technicien." : e.message || "Impossible d'enregistrer l'intervention."); },
  });

  const rows = useMemo(() => (interventionsQuery.data ?? []).filter((i) =>
    (status === "tous" || i.status === status)
    && (urgency === "tous" || i.urgency === urgency)
    && [i.reference, i.title, i.description ?? ""].join(" ").toLocaleLowerCase("fr-FR").includes(search.trim().toLocaleLowerCase("fr-FR"))
  ), [interventionsQuery.data, search, status, urgency]);

  const statusSummary = useMemo(() => {
    const all = interventionsQuery.data ?? [];
    const count = (value: string) => all.filter((item) => item.status === value).length;
    const total = all.length;
    const cancelled = count("annulee");
    const eligible = total - cancelled;
    const completed = count("terminee");
    const now = Date.now();
    const nextSevenDays = now + 7 * 24 * 60 * 60 * 1000;
    const active = all.filter((item) => item.status !== "terminee" && item.status !== "annulee");
    const overdue = active.filter((item) => new Date(item.planned_end).getTime() < now);
    const upcoming = active.filter((item) => {
      const start = new Date(item.planned_start).getTime();
      return start >= now && start <= nextSevenDays;
    });
    const unassigned = active.filter((item) => !item.assigned_technician_id);
    return {
      total, planned: count("planifiee"), confirmed: count("confirmee"),
      onRoad: count("en_route"), inProgress: count("en_cours"),
      waiting: count("en_attente"), completed, cancelled,
      overdue: overdue.length, upcoming: upcoming.length, unassigned: unassigned.length,
      completionRate: eligible > 0 ? Math.round((completed / eligible) * 100) : 0,
      eligible,
    };
  }, [interventionsQuery.data]);

  const updateForm = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const clearPlanningPrefill = () => {
    if (typeof window === "undefined" || !planningPrefill) return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Interventions</h1><p className="mt-1 text-sm text-muted-foreground">Dossiers opérationnels synchronisés avec les clients, sites et équipements.</p></div>
      {canCreate && <Button onClick={() => setShowForm((v) => !v)}><Plus className="mr-2 h-4 w-4" />{showForm ? "Fermer" : "Nouvelle intervention"}</Button>}
    </div>

    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Activité des interventions</CardTitle>
        <p className="text-sm text-muted-foreground">Vue d’ensemble des dossiers accessibles à votre compte, tous statuts confondus.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {interventionsQuery.isPending ? <p className="text-sm text-muted-foreground">Calcul des indicateurs…</p> : interventionsQuery.isError ? <p className="text-sm text-muted-foreground">Les indicateurs seront disponibles lorsque les interventions auront été chargées.</p> : <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.total}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Terminées</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.completed}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">En cours / route</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.inProgress + statusSummary.onRoad}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Annulées</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.cancelled}</p></div>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">Taux de réalisation</span><span className="font-semibold tabular-nums">{statusSummary.completionRate}%</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${statusSummary.completionRate}%` }} /></div>
            <p className="text-xs text-muted-foreground">{statusSummary.completed} terminée(s) sur {statusSummary.eligible} intervention(s) non annulée(s). Les annulations sont exclues du calcul.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3"><p className="text-xs text-muted-foreground">En retard</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.overdue}</p><p className="text-xs text-muted-foreground">Échéance dépassée, hors dossiers terminés ou annulés</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">À venir sous 7 jours</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.upcoming}</p><p className="text-xs text-muted-foreground">Interventions planifiées dans les sept prochains jours</p></div>
            <div className="rounded-lg border border-amber-300/60 bg-amber-50/40 p-3"><p className="text-xs text-muted-foreground">Sans technicien affecté</p><p className="text-2xl font-semibold tabular-nums">{statusSummary.unassigned}</p><p className="text-xs text-muted-foreground">Dossiers actifs nécessitant une affectation</p></div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
            <div className="flex justify-between gap-2"><span className="text-muted-foreground">Planifiées</span><strong>{statusSummary.planned}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-muted-foreground">Confirmées</span><strong>{statusSummary.confirmed}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-muted-foreground">En route</span><strong>{statusSummary.onRoad}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-muted-foreground">En cours</span><strong>{statusSummary.inProgress}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-muted-foreground">En attente</span><strong>{statusSummary.waiting}</strong></div>
            <div className="flex justify-between gap-2"><span className="text-muted-foreground">Terminées</span><strong>{statusSummary.completed}</strong></div>
          </div>
        </>}
      </CardContent>
    </Card>

    {canViewWorkload && <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Charge et capacité des techniciens</CardTitle>
        <p className="text-sm text-muted-foreground">Comparaison des heures planifiées avec la capacité nette des sept prochains jours, calculée à partir des horaires configurés, pauses et absences. Les heures planifiées ne représentent pas le temps réellement travaillé.</p>
      </CardHeader>
      <CardContent>
        {workforceQuery.isPending || interventionsQuery.isPending || absencesQuery.isPending || workingHoursQuery.isPending
          ? <p className="text-sm text-muted-foreground">Calcul de la charge et de la capacité des techniciens…</p>
          : workforceQuery.isError || interventionsQuery.isError || absencesQuery.isError || workingHoursQuery.isError
            ? <p className="text-sm text-destructive">La charge n’a pas pu être calculée. Vérifiez les droits d’accès aux techniciens, horaires, interventions et absences.</p>
            : workloadRows.length === 0
              ? <p className="text-sm text-muted-foreground">Aucun technicien actif n’est actuellement répertorié.</p>
              : <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead><tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Technicien</th>
                    <th className="py-2 pr-3 text-right font-medium">Interventions actives</th>
                    <th className="py-2 pr-3 text-right font-medium">Sous 7 jours</th>
                    <th className="py-2 pr-3 text-right font-medium">Capacité nette</th>
                    <th className="py-2 pr-3 text-right font-medium">Heures planifiées</th>
                    <th className="py-2 pr-3 text-right font-medium">Taux de charge</th>
                    <th className="py-2 text-right font-medium">Absences</th>
                  </tr></thead>
                  <tbody>{workloadRows.map((row) => <tr key={row.id} className="border-b last:border-0">
                    <td className="py-3 pr-3 font-medium">{row.name}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{row.activeCount}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{row.nextWeekCount}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{row.capacityHours === null ? "Horaires incomplets" : row.capacityHours.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " h"}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{row.scheduledHours.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} h</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{row.loadPercent === null ? "—" : row.loadPercent.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " %"}</td>
                    <td className="py-3 text-right tabular-nums">{row.absences}</td>
                  </tr>)}</tbody>
                </table>
                <p className="mt-3 text-xs text-muted-foreground">La capacité n’est affichée que si les sept jours de planning sont configurés. Elle déduit les pauses et les absences. Un taux supérieur à 100 % signale davantage d’heures planifiées que de capacité disponible ; aucun seuil automatique n’est appliqué.</p>
              </div>}
      </CardContent>
    </Card>}

    {canCreate && showForm && <Card><CardContent className="p-5">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!form.client_id || !form.site_id || !form.title.trim() || !form.planned_date) { toast.error("Client, site, objet et date sont obligatoires."); return; } if (!isTechnicianOnly && form.assigned_technician_id === "") { toast.error("Affectez un technicien actif."); return; } createIntervention.mutate(); }}>
        <div className="space-y-1"><Label>Client *</Label><Select value={form.client_id} onValueChange={(v) => updateForm({ client_id: v, site_id: "", equipment_id: "" })}><SelectTrigger><SelectValue placeholder="Choisir un client actif" /></SelectTrigger><SelectContent>{(clientsQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.display_name}</SelectItem>)}</SelectContent></Select>{clientsQuery.isError && <p className="text-xs text-destructive">Impossible de charger les clients.</p>}</div>
        <div className="space-y-1"><Label>Site *</Label><Select value={form.site_id} onValueChange={(v) => updateForm({ site_id: v, equipment_id: "" })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Choisir un site actif" /></SelectTrigger><SelectContent>{(sitesQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.name} · {x.city}</SelectItem>)}</SelectContent></Select>{sitesQuery.isError && <p className="text-xs text-destructive">Impossible de charger les sites.</p>}</div>
        <div className="space-y-1"><Label>Équipement (facultatif)</Label><Select value={form.equipment_id || "aucun"} onValueChange={(v) => updateForm({ equipment_id: v === "aucun" ? "" : v })} disabled={!form.client_id}><SelectTrigger><SelectValue placeholder="Associer un équipement" /></SelectTrigger><SelectContent><SelectItem value="aucun">Aucun équipement précis</SelectItem>{(equipmentQuery.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.asset_code} · {x.designation}</SelectItem>)}</SelectContent></Select>{equipmentQuery.isError && <p className="text-xs text-destructive">Impossible de charger les équipements.</p>}</div>
        <div className="space-y-1"><Label>Objet *</Label><Input required maxLength={180} value={form.title} onChange={(e) => updateForm({ title: e.target.value })} placeholder="Ex. : panne chambre froide" /></div>
        <div className="space-y-1"><Label>Type *</Label><Select value={form.intervention_type} onValueChange={(v) => updateForm({ intervention_type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(typeLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Urgence *</Label><Select value={form.urgency} onValueChange={(v) => updateForm({ urgency: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(urgencyLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Date prévue *</Label><Input type="date" required value={form.planned_date} onChange={(e) => updateForm({ planned_date: e.target.value })} /><p className="text-xs text-muted-foreground">Heure locale de France métropolitaine (Europe/Paris).</p></div>
        <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Début *</Label><Input type="time" required value={form.start_time} onChange={(e) => updateForm({ start_time: e.target.value })} /></div><div className="space-y-1"><Label>Fin *</Label><Input type="time" required value={form.end_time} onChange={(e) => updateForm({ end_time: e.target.value })} /></div></div>
        {!isTechnicianOnly && <div className="space-y-1"><Label>Technicien *</Label><Select value={form.assigned_technician_id} onValueChange={(v) => updateForm({ assigned_technician_id: v })}><SelectTrigger><SelectValue placeholder="Affecter un technicien" /></SelectTrigger><SelectContent>{(techniciansQuery.data ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{technicianName(t)}</SelectItem>)}</SelectContent></Select>{techniciansQuery.isError && <p className="text-xs text-destructive">Impossible de charger les techniciens.</p>}{planningPrefill && <p className="text-xs text-muted-foreground">Technicien et créneau préremplis depuis le comparateur. Vérifiez la disponibilité avant validation.</p>}</div>}
        <div className="space-y-1 sm:col-span-2"><Label>Description</Label><Input maxLength={2000} value={form.description} onChange={(e) => updateForm({ description: e.target.value })} placeholder="Précisions utiles pour l'intervention" /></div>
        <div className="space-y-1 sm:col-span-2"><Label>Notes internes</Label><Input maxLength={2000} value={form.internal_notes} onChange={(e) => updateForm({ internal_notes: e.target.value })} placeholder="Visible uniquement par le personnel habilité" /></div>
        {availabilityWarning && <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2">{availabilityWarning} Fuseau horaire : Europe/Paris. Cet avertissement n’empêche pas l’enregistrement ; les conflits réels et les absences restent bloqués par la base de données.</p>}
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" disabled={createIntervention.isPending || clientsQuery.isPending || sitesQuery.isPending || (!isTechnicianOnly && techniciansQuery.isPending) || selectedTechnicianHoursQuery.isPending || selectedTechnicianAbsencesQuery.isPending || (canViewWorkload && (selectedTechnicianConflictsQuery.isPending || selectedTechnicianConflictsQuery.isError || (selectedTechnicianConflictsQuery.data?.length ?? 0) > 0))}>{createIntervention.isPending ? "Enregistrement…" : "Créer l'intervention"}</Button><Button type="button" variant="outline" disabled={createIntervention.isPending} onClick={() => setShowForm(false)}>Annuler</Button></div>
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
            <p className="text-xs text-muted-foreground">{new Date(i.planned_start).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} · {labelsQuery.data?.technicians.get(i.assigned_technician_id ?? "") ?? "Non affectée"} · {statusLabels[i.status] ?? i.status}</p>
          </div><ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>)}
      </Card></>}
  </div>;
}
