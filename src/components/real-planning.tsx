import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, CalendarOff } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, CalendarDays, ListChecks, Users } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useRole } from "@/lib/role-context";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Tables } from "@/integrations/supabase/types";
import { businessDateTimeToUtc, formatBusinessDateTimeLocal, getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { calculateTechnicianFreeSlots } from "@/lib/technician-capacity";

type Intervention = Tables<"interventions">;
type PlanningIntervention = Pick<Intervention, "id" | "title" | "status" | "planned_start" | "planned_end" | "assigned_technician_id" | "client_id" | "site_id">;
type Technician = { id: string; prenom: string | null; nom: string | null };
type TechnicianAbsence = {
  id: string;
  technician_id: string;
  starts_at: string;
  ends_at: string;
  absence_type?: string;
  note?: string | null;
};
const absenceLabels: Record<string, string> = { conge: "Congé", absence: "Absence", formation: "Formation", indisponibilite: "Indisponibilité" };

const statusLabels: Record<string, string> = {
  planifiee: "Planifiée", confirmee: "Confirmée", en_route: "En route",
  en_cours: "En cours", en_attente: "En attente", terminee: "Terminée", annulee: "Annulée",
};
const statusStyles: Record<string, string> = {
  planifiee: "border-slate-400 bg-slate-50",
  confirmee: "border-blue-500 bg-blue-50",
  en_route: "border-cyan-500 bg-cyan-50",
  en_cours: "border-amber-500 bg-amber-50",
  en_attente: "border-orange-500 bg-orange-50",
  terminee: "border-emerald-500 bg-emerald-50",
  annulee: "border-rose-400 bg-rose-50",
};
const toDateKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
const calendarDate = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: getBusinessTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return new Date(Date.UTC(Number(values["year"]), Number(values["month"]) - 1, Number(values["day"]), 12));
};
const businessDayStart = (date: Date) => businessDateTimeToUtc(toDateKey(date), "00:00");
const startOfWeek = (date: Date) => {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
};
const addDays = (date: Date, amount: number) => {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + amount);
  return d;
};
const startOfMonth = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 12));
const endOfMonthGrid = (date: Date) => {
  const first = startOfWeek(startOfMonth(date));
  return Array.from({ length: 42 }, (_, index) => addDays(first, index));
};
const timeLabel = (value: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: getBusinessTimeZone(), hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const dateTimeLabel = (value: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: getBusinessTimeZone(), dateStyle: "short", timeStyle: "short" }).format(new Date(value));
const dateLabel = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: getBusinessTimeZone() }).format(businessDayStart(date));
const displayTech = (tech?: Technician) => tech ? [tech.prenom, tech.nom].filter(Boolean).join(" ") || "Technicien" : "Non affecté";



type WorkingHour = Tables<"technician_working_hours">;
const weekdayLabels = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

function TechnicianWorkingHoursPanel({ technicians }: { technicians: Technician[] }) {
  const queryClient = useQueryClient();
  const { role } = useRole();
  const canManage = role === "admin" || role === "secretaire";
  const currentUserQuery = useQuery({
    queryKey: ["auth", "current-user-for-working-hours"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user?.id ?? null;
    },
  });
  const [selectedTechnicianId, setSelectedTechnicianId] = useState(technicians[0]?.id ?? "");
  useEffect(() => {
    if (!selectedTechnicianId && technicians.length > 0) setSelectedTechnicianId(technicians[0].id);
  }, [selectedTechnicianId, technicians]);
  const technicianId = canManage ? selectedTechnicianId : currentUserQuery.data ?? "";
  const [rows, setRows] = useState(() => weekdayLabels.map((_, index) => ({
    weekday: index + 1, is_working_day: false, starts_at: "08:00", ends_at: "17:00",
    break_starts_at: "", break_ends_at: "",
  })));
  const [dirty, setDirty] = useState(false);
  const hoursQuery = useQuery({
    queryKey: ["business", "technician-working-hours", technicianId],
    enabled: Boolean(technicianId),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours").select("*")
        .eq("technician_id", technicianId).order("weekday");
      if (error) throw error;
      return data as WorkingHour[];
    },
  });
  useEffect(() => {
    if (!hoursQuery.data || dirty) return;
    const byDay = new Map(hoursQuery.data.map((row) => [row.weekday, row]));
    setRows(weekdayLabels.map((_, index) => {
      const saved = byDay.get(index + 1);
      return {
        weekday: index + 1,
        is_working_day: saved?.is_working_day ?? false,
        starts_at: saved?.starts_at?.slice(0, 5) ?? "08:00",
        ends_at: saved?.ends_at?.slice(0, 5) ?? "17:00",
        break_starts_at: saved?.break_starts_at?.slice(0, 5) ?? "",
        break_ends_at: saved?.break_ends_at?.slice(0, 5) ?? "",
      };
    }));
  }, [hoursQuery.data, dirty]);
  const saveHours = useMutation({
    mutationFn: async () => {
      const payload = rows.map((row) => ({
        technician_id: technicianId,
        weekday: row.weekday,
        is_working_day: row.is_working_day,
        starts_at: row.is_working_day ? row.starts_at : null,
        ends_at: row.is_working_day ? row.ends_at : null,
        break_starts_at: row.is_working_day && row.break_starts_at ? row.break_starts_at : null,
        break_ends_at: row.is_working_day && row.break_ends_at ? row.break_ends_at : null,
      }));
      for (const row of payload) {
        if (row.is_working_day && (!row.starts_at || !row.ends_at || row.starts_at >= row.ends_at)) {
          throw new Error("Vérifiez les heures de début et de fin de chaque jour travaillé.");
        }
        if ((row.break_starts_at && !row.break_ends_at) || (!row.break_starts_at && row.break_ends_at)
          || (row.break_starts_at && row.break_ends_at && (row.break_starts_at < row.starts_at! || row.break_ends_at <= row.break_starts_at || row.break_ends_at > row.ends_at!))) {
          throw new Error("Vérifiez les horaires de pause : elles doivent être comprises dans la journée de travail.");
        }
      }
      const { error } = await supabase.from("technician_working_hours").upsert(payload, { onConflict: "technician_id,weekday" });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Horaires habituels enregistrés.");
      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ["business", "technician-working-hours", technicianId] });
    },
    onError: (error: Error) => toast.error(error.message || "Impossible d'enregistrer les horaires."),
  });
  const updateRow = (weekday: number, patch: Partial<(typeof rows)[number]>) => {
    setDirty(true);
    setRows((current) => current.map((row) => row.weekday === weekday ? { ...row, ...patch } : row));
  };
  return <Card><CardContent className="space-y-4 p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold text-navy">Horaires habituels des techniciens</h2><p className="text-sm text-muted-foreground">Définissez les jours travaillés, les heures et les pauses de chaque technicien (fuseau horaire de l’entreprise).</p></div>
      {canManage && <select aria-label="Technicien pour les horaires" className="rounded-md border bg-background px-3 py-2 text-sm" value={technicianId} onChange={(event) => { if (dirty && !window.confirm("Abandonner les modifications non enregistrées de ce planning hebdomadaire ?")) return; setSelectedTechnicianId(event.target.value); setDirty(false); }}><option value="">Sélectionner un technicien</option>{technicians.map((tech) => <option key={tech.id} value={tech.id}>{displayTech(tech)}</option>)}</select>}
      {!canManage && <p className="text-sm text-muted-foreground">Vos horaires personnels · {displayTech(technicians.find((tech) => tech.id === technicianId))}</p>}
    </div>
    {currentUserQuery.isPending && !canManage ? <p className="py-4 text-center text-sm text-muted-foreground">Identification du compte…</p>
      : currentUserQuery.isError && !canManage ? <p className="text-sm text-destructive">Impossible d’identifier votre compte pour charger vos horaires.</p>
      : !technicianId ? <p className="rounded-md bg-muted/40 p-4 text-center text-sm text-muted-foreground">{canManage ? "Sélectionnez un technicien pour consulter ou définir ses horaires." : "Aucun compte technicien associé à cette session."}</p>
      : hoursQuery.isPending ? <p className="py-4 text-center text-sm text-muted-foreground">Chargement des horaires…</p>
      : hoursQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les horaires. <Button variant="outline" size="sm" onClick={() => void hoursQuery.refetch()}>Réessayer</Button></p>
      : <div className="space-y-3">
        <div className="hidden grid-cols-[1.1fr_0.8fr_1fr_1fr_1fr_1fr] gap-2 px-2 text-xs font-semibold text-muted-foreground sm:grid"><span>Jour</span><span>Travaillé</span><span>Début</span><span>Fin</span><span>Début pause</span><span>Fin pause</span></div>
        {rows.map((row) => <div key={row.weekday} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1.1fr_0.8fr_1fr_1fr_1fr_1fr] sm:items-center sm:border-0 sm:p-2">
          <strong className="text-sm">{weekdayLabels[row.weekday - 1]}</strong>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.is_working_day} disabled={!canManage} onChange={(event) => updateRow(row.weekday, { is_working_day: event.target.checked })} />Travaillé</label>
          {([
            ["Début", "starts_at"], ["Fin", "ends_at"], ["Début pause", "break_starts_at"], ["Fin pause", "break_ends_at"],
          ] as const).map(([label, field]) => <label key={field} className="flex items-center justify-between gap-2 text-xs text-muted-foreground sm:block"><span className="sm:hidden">{label}</span><input aria-label={weekdayLabels[row.weekday - 1] + " " + label} type="time" disabled={!canManage || !row.is_working_day} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground disabled:opacity-50" value={row[field]} onChange={(event) => updateRow(row.weekday, { [field]: event.target.value })} /></label>)}
        </div>)}
        {canManage ? <div className="flex justify-end"><Button disabled={saveHours.isPending || !dirty} onClick={() => saveHours.mutate()}>{saveHours.isPending ? "Enregistrement…" : "Enregistrer les horaires"}</Button></div>
          : <p className="text-xs text-muted-foreground">Consultation seule : seuls les administrateurs et secrétaires peuvent modifier ces horaires.</p>}
        {hoursQuery.data?.length === 0 && <p className="text-xs text-muted-foreground">Aucun horaire n'est encore enregistré pour ce technicien. Les jours non renseignés ne sont pas considérés comme des disponibilités confirmées.</p>}
      </div>}
  </CardContent></Card>;
}

function TechnicianAbsencesPanel({ technicians }: { technicians: Technician[] }) {
  const queryClient = useQueryClient();
  const { role } = useRole();
  const canManage = role === "admin" || role === "secretaire";
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ technicianId: "", type: "conge", start: "", end: "", note: "" });
  const absencesQuery = useQuery({
    queryKey: ["business", "technician-absences"],
    queryFn: async () => {
      if (role === "employe") {
        const { data, error } = await supabase.rpc("list_technician_absence_availability").order("starts_at");
        if (error) throw error;
        return data as TechnicianAbsence[];
      }
      const { data, error } = await supabase.from("technician_absences").select("*").order("starts_at");
      if (error) throw error;
      return data as TechnicianAbsence[];
    },
  });
  const createAbsence = useMutation({
    mutationFn: async () => {
      if (!form.technicianId || !form.start || !form.end) throw new Error("Vérifiez le technicien et les dates.");
      const toUtc = (value: string) => {
        const [date, time] = value.split("T");
        if (!date || !time) throw new Error("Format de date invalide.");
        return businessDateTimeToUtc(date, time);
      };
      const startsAt = toUtc(form.start);
      const endsAt = toUtc(form.end);
      if (endsAt <= startsAt) throw new Error("La fin doit être postérieure au début.");
      const { error } = await supabase.from("technician_absences").insert({
        technician_id: form.technicianId, absence_type: form.type,
        starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(),
        note: form.note.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Indisponibilité enregistrée.");
      setShowForm(false);
      setForm({ technicianId: "", type: "conge", start: "", end: "", note: "" });
      await queryClient.invalidateQueries({ queryKey: ["business", "technician-absences"] });
    },
    onError: (error: Error) => toast.error(error.message || "Impossible d'enregistrer cette absence."),
  });
  const deleteAbsence = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("technician_absences").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Indisponibilité supprimée.");
      await queryClient.invalidateQueries({ queryKey: ["business", "technician-absences"] });
    },
    onError: (error: Error) => toast.error(error.message || "Impossible de supprimer cette absence."),
  });
  const names = new Map(technicians.map((tech) => [tech.id, displayTech(tech)]));
  return <Card><CardContent className="space-y-4 p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-semibold text-navy"><CalendarOff className="h-5 w-5" />Disponibilités et absences</h2><p className="text-sm text-muted-foreground">Une absence bloque l'affectation d'interventions sur la période concernée.</p></div>
      {canManage && <Button onClick={() => setShowForm((value) => !value)}><Plus className="mr-2 h-4 w-4" />{showForm ? "Fermer" : "Ajouter une absence"}</Button>}
    </div>
    {showForm && canManage && <form className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); createAbsence.mutate(); }}>
      <label className="space-y-1 text-sm"><span className="font-medium">Technicien</span><select required className="w-full rounded-md border bg-background px-3 py-2" value={form.technicianId} onChange={(event) => setForm({ ...form, technicianId: event.target.value })}><option value="">Sélectionner</option>{technicians.map((tech) => <option key={tech.id} value={tech.id}>{displayTech(tech)}</option>)}</select></label>
      <label className="space-y-1 text-sm"><span className="font-medium">Motif</span><select className="w-full rounded-md border bg-background px-3 py-2" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{Object.entries(absenceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="space-y-1 text-sm"><span className="font-medium">Début (fuseau horaire de l’entreprise)</span><input required type="datetime-local" className="w-full rounded-md border bg-background px-3 py-2" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} /></label>
      <label className="space-y-1 text-sm"><span className="font-medium">Fin (fuseau horaire de l’entreprise)</span><input required type="datetime-local" className="w-full rounded-md border bg-background px-3 py-2" value={form.end} onChange={(event) => setForm({ ...form, end: event.target.value })} /></label>
      <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Note (facultatif)</span><input maxLength={500} className="w-full rounded-md border bg-background px-3 py-2" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Précision interne" /></label>
      <div className="flex items-end gap-2"><Button type="submit" disabled={createAbsence.isPending}>{createAbsence.isPending ? "Enregistrement…" : "Enregistrer"}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Annuler</Button></div>
    </form>}
    {absencesQuery.isPending ? <p className="py-4 text-center text-sm text-muted-foreground">Chargement des absences…</p>
      : absencesQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les absences. <Button variant="outline" size="sm" onClick={() => void absencesQuery.refetch()}>Réessayer</Button></p>
      : (absencesQuery.data ?? []).length === 0 ? <p className="rounded-md bg-muted/40 p-4 text-center text-sm text-muted-foreground">Aucune absence enregistrée.</p>
      : <div className="divide-y rounded-md border">{(absencesQuery.data ?? []).map((absence) => <div key={absence.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="min-w-0"><p className="font-medium text-navy">{names.get(absence.technician_id) ?? "Technicien"} · {absenceLabels[absence.absence_type ?? ""] ?? "Indisponibilité"}</p><p className="text-sm text-muted-foreground">{dateTimeLabel(absence.starts_at)} → {dateTimeLabel(absence.ends_at)}</p>{absence.note && <p className="text-xs text-muted-foreground">{absence.note}</p>}</div>
        {canManage && <Button variant="ghost" size="icon" aria-label="Supprimer cette absence" disabled={deleteAbsence.isPending} onClick={() => { if (window.confirm("Supprimer cette indisponibilité ?")) deleteAbsence.mutate(absence.id); }}><Trash2 className="h-4 w-4" /></Button>}
      </div>)}</div>}
  </CardContent></Card>;
}

export function RealPlanning() {
  useCompanyTimezone();
  const { role } = useRole();
  const [view, setView] = useState<"jour" | "semaine" | "mois">("semaine");
  const [anchor, setAnchor] = useState(() => calendarDate(new Date()));
  const [technicianFilter, setTechnicianFilter] = useState("tous");
  const [layout, setLayout] = useState<"calendrier" | "techniciens">("calendrier");
  const [slotDuration, setSlotDuration] = useState("60");

  const range = useMemo(() => {
    if (view === "jour") {
      const startDay = calendarDate(anchor);
      return { start: businessDayStart(startDay), end: businessDayStart(addDays(startDay, 1)) };
    }
    if (view === "mois") {
      const startDay = startOfWeek(startOfMonth(anchor));
      return { start: businessDayStart(startDay), end: businessDayStart(addDays(startDay, 42)) };
    }
    const startDay = startOfWeek(anchor);
    return { start: businessDayStart(startDay), end: businessDayStart(addDays(startDay, 7)) };
  }, [anchor, view]);

  const interventionsQuery = useQuery({
    queryKey: ["business", "planning", formatBusinessDateTimeLocal(range.start).date, formatBusinessDateTimeLocal(range.end).date, role],
    queryFn: async (): Promise<PlanningIntervention[]> => {
      if (role === "employe") {
        const { data, error } = await supabase.rpc("list_employee_planning_interventions", {
          p_starts_at: range.start.toISOString(),
          p_ends_at: range.end.toISOString(),
        });
        if (error) throw error;
        return data ?? [];
      }
      const { data, error } = await supabase.from("interventions").select("*")
        .lt("planned_start", range.end.toISOString())
        .gt("planned_end", range.start.toISOString())
        .order("planned_start");
      if (error) throw error;
      return (data ?? []) as PlanningIntervention[];
    },
  });
  const absencesQuery = useQuery({
    queryKey: ["business", "technician-absences", formatBusinessDateTimeLocal(range.start).date, formatBusinessDateTimeLocal(range.end).date],
    queryFn: async () => {
      if (role === "employe") {
        const { data, error } = await supabase.rpc("list_technician_absence_availability")
          .lt("starts_at", range.end.toISOString())
          .gt("ends_at", range.start.toISOString())
          .order("starts_at");
        if (error) throw error;
        return data as TechnicianAbsence[];
      }
      const { data, error } = await supabase.from("technician_absences").select("*")
        .lt("starts_at", range.end.toISOString())
        .gt("ends_at", range.start.toISOString())
        .order("starts_at");
      if (error) throw error;
      return data as TechnicianAbsence[];
    },
  });

  const workingHoursQuery = useQuery({
    queryKey: ["business", "planning", "technician-working-hours"],
    enabled: role === "admin" || role === "secretaire" || role === "employe",
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours").select("*").order("technician_id").order("weekday");
      if (error) throw error;
      return data as WorkingHour[];
    },
  });

  const directoryQuery = useQuery({
    queryKey: ["business", "planning", "directory"],
    queryFn: async () => {
      const [clients, sites, technicians] = await Promise.all([
        supabase.from("clients").select("id,display_name"),
        supabase.from("client_sites").select("id,name"),
        supabase.rpc("list_active_technicians"),
      ]);
      const error = clients.error || sites.error || technicians.error;
      if (error) throw error;
      return {
        clients: new Map((clients.data ?? []).map((x) => [x.id, x.display_name])),
        sites: new Map((sites.data ?? []).map((x) => [x.id, x.name])),
        technicians: new Map((technicians.data ?? []).map((x) => [x.id, x])),
      };
    },
  });

  const items = useMemo(() => (interventionsQuery.data ?? []).filter((item) =>
    technicianFilter === "tous" || item.assigned_technician_id === technicianFilter
  ), [interventionsQuery.data, technicianFilter]);
  const absences = useMemo(() => (absencesQuery.data ?? []).filter((absence) =>
    technicianFilter === "tous" || absence.technician_id === technicianFilter
  ), [absencesQuery.data, technicianFilter]);
  const workingHoursByTechnician = useMemo(() => {
    const grouped = new Map<string, WorkingHour[]>();
    for (const row of workingHoursQuery.data ?? []) {
      const current = grouped.get(row.technician_id) ?? [];
      current.push(row);
      grouped.set(row.technician_id, current);
    }
    return grouped;
  }, [workingHoursQuery.data]);
  const activeInterventionIntervals = useMemo(() => (interventionsQuery.data ?? [])
    .filter((item) => item.assigned_technician_id && !["terminee", "annulee"].includes(item.status))
    .map((item) => ({ technician_id: item.assigned_technician_id!, starts_at: item.planned_start, ends_at: item.planned_end })),
  [interventionsQuery.data]);
  const canViewTeamHours = role === "admin" || role === "secretaire" || role === "employe";
  const canFindTeamSlots = role === "admin" || role === "secretaire";
  const slotSearchDate = toDateKey(anchor);
  const slotRecommendations = useMemo(() => {
    if (!canFindTeamSlots) return [];
    const weekday = new Date(`${slotSearchDate}T12:00:00Z`).getUTCDay() || 7;
    const durationMs = Number(slotDuration) * 60_000;
    const busyAbsences = absencesQuery.data ?? [];
    return [...(directoryQuery.data?.technicians.values() ?? [])].map((technician) => {
      const schedule = (workingHoursByTechnician.get(technician.id) ?? [])
        .find((row) => row.weekday === weekday);
      const availability = calculateTechnicianFreeSlots({
        date: slotSearchDate,
        technicianId: technician.id,
        schedule,
        absences: busyAbsences,
        interventions: activeInterventionIntervals,
      });
      const slot = availability.slots.find((candidate) =>
        new Date(candidate.endsAt).getTime() - new Date(candidate.startsAt).getTime() >= durationMs
      );
      return slot ? {
        id: technician.id,
        label: displayTech(technician),
        startsAt: slot.startsAt,
        endsAt: new Date(new Date(slot.startsAt).getTime() + durationMs).toISOString(),
      } : null;
    }).filter((item): item is { id: string; label: string; startsAt: string; endsAt: string } => item !== null)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.label.localeCompare(b.label));
  }, [
    canFindTeamSlots,
    slotSearchDate,
    slotDuration,
    absencesQuery.data,
    directoryQuery.data,
    workingHoursByTechnician,
    activeInterventionIntervals,
  ]);

  const absencesForDay = (date: Date) => {
    const start = businessDayStart(date);
    const end = businessDayStart(addDays(date, 1));
    return absences.filter((absence) => new Date(absence.starts_at) < end && new Date(absence.ends_at) > start);
  };

  const move = (direction: number) => {
    if (view === "jour") setAnchor((d) => addDays(d, direction));
    else if (view === "semaine") setAnchor((d) => addDays(d, direction * 7));
    else setAnchor((d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + direction, 1, 12)));
  };

  const heading = view === "jour"
    ? dateLabel(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : view === "semaine"
      ? `Semaine du ${new Intl.DateTimeFormat("fr-FR", { timeZone: getBusinessTimeZone(), day: "numeric", month: "short" }).format(range.start)} au ${new Intl.DateTimeFormat("fr-FR", { timeZone: getBusinessTimeZone(), day: "numeric", month: "short", year: "numeric" }).format(new Date(range.end.getTime() - 1000))}`
      : dateLabel(anchor, { month: "long", year: "numeric" });

  const renderItem = (item: PlanningIntervention) => {
    const directory = directoryQuery.data;
    const tech = item.assigned_technician_id ? directory?.technicians.get(item.assigned_technician_id) : undefined;
    const content = <>
      <div className="flex items-center justify-between gap-2"><strong>{timeLabel(item.planned_start)}–{timeLabel(item.planned_end)}</strong><span className="text-xs">{statusLabels[item.status] ?? item.status}</span></div>
      <p className="mt-1 font-semibold text-navy">{item.title}</p>
      <p className="text-xs text-muted-foreground">{directory?.clients.get(item.client_id) ?? "Client"} · {directory?.sites.get(item.site_id) ?? "Site"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{displayTech(tech)}</p>
    </>;
    const className = `block rounded-md border-l-4 p-3 text-sm shadow-sm ${statusStyles[item.status] ?? "border-slate-300 bg-card"}`;
    return role === "employe"
      ? <div key={item.id} className={className}>{content}</div>
      : <Link key={item.id} to="/app/interventions/$id" params={{ id: item.id }} className={`${className} transition hover:shadow-md`}>{content}</Link>;
  };

  const dayList = (date: Date) => {
    const key = toDateKey(date);
    return items.filter((item) => formatBusinessDateTimeLocal(new Date(item.planned_start)).date === key);
  };

  const days = view === "jour" ? [anchor] : view === "semaine" ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i)) : endOfMonthGrid(anchor);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Planning</h1><p className="text-sm text-muted-foreground">Calendrier partagé des interventions enregistrées</p></div>
      {role !== "employe" && <Button asChild><Link to="/app/interventions"><ListChecks className="mr-2 h-4 w-4" /> Gérer les interventions</Link></Button>}
    </div>
    {canFindTeamSlots && <Card><CardContent className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold text-navy">Trouver un créneau disponible</h2><p className="text-sm text-muted-foreground">Comparez les premiers créneaux compatibles de chaque technicien avant de créer ou déplacer une intervention. Heure de Paris.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="space-y-1 text-xs text-muted-foreground"><span className="block font-medium">Date</span><input aria-label="Date de recherche des disponibilités" type="date" className="rounded-md border bg-background px-3 py-2 text-sm text-foreground" value={slotSearchDate} onChange={(event) => { if (event.target.value) { setAnchor(calendarDate(new Date(`${event.target.value}T12:00:00Z`))); setView("jour"); } }} /></label>
          <label className="space-y-1 text-xs text-muted-foreground"><span className="block font-medium">Durée requise</span><select aria-label="Durée du créneau recherché" className="rounded-md border bg-background px-3 py-2 text-sm text-foreground" value={slotDuration} onChange={(event) => setSlotDuration(event.target.value)}><option value="30">30 minutes</option><option value="60">1 heure</option><option value="90">1 h 30</option><option value="120">2 heures</option><option value="180">3 heures</option><option value="240">4 heures</option></select></label>
        </div>
      </div>
      {interventionsQuery.isPending || directoryQuery.isPending || absencesQuery.isPending || workingHoursQuery.isPending
        ? <p className="py-3 text-center text-sm text-muted-foreground">Calcul des disponibilités de l'équipe…</p>
        : interventionsQuery.isError || directoryQuery.isError || absencesQuery.isError || workingHoursQuery.isError
          ? <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Impossible de confirmer les créneaux. Vérifiez les droits d'accès et réessayez depuis le planning.</p>
          : slotRecommendations.length === 0
            ? <p className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">Aucun technicien ne dispose d'un créneau continu de {Number(slotDuration) >= 60 ? `${Number(slotDuration) / 60} h` : `${slotDuration} min`} le {dateLabel(anchor, { weekday: "long", day: "numeric", month: "long" })}. Essayez une autre date ou une durée plus courte.</p>
            : <div className="divide-y rounded-md border">
              {slotRecommendations.map((candidate, index) => <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0"><p className="font-medium text-navy">{candidate.label}</p><p className="text-sm text-emerald-700">{timeLabel(candidate.startsAt)}–{timeLabel(candidate.endsAt)} · premier créneau continu disponible</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setTechnicianFilter(candidate.id); setLayout("techniciens"); setView("jour"); }}>Voir son planning</Button>
                  <Button size="sm" onClick={() => {
                    const start = formatBusinessDateTimeLocal(new Date(candidate.startsAt));
                    const end = formatBusinessDateTimeLocal(new Date(candidate.endsAt));
                    window.location.href = `/app/interventions/?plannedDate=${encodeURIComponent(start.date)}&startTime=${encodeURIComponent(start.time)}&endTime=${encodeURIComponent(end.time)}&technicianId=${encodeURIComponent(candidate.id)}`;
                  }}>Créer une intervention sur ce créneau</Button>
                </div>
              </div>)}
            </div>}
      <p className="text-xs text-muted-foreground">Les créneaux proposés tiennent compte des horaires habituels, des pauses, des absences et des interventions non terminées. La vérification serveur reste obligatoire lors de l'affectation.</p>
    </CardContent></Card>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}><TabsList><TabsTrigger value="jour">Jour</TabsTrigger><TabsTrigger value="semaine">Semaine</TabsTrigger><TabsTrigger value="mois">Mois</TabsTrigger></TabsList></Tabs>
      <div className="flex items-center gap-2"><Button variant="outline" size="icon" aria-label="Période précédente" onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></Button><Button variant="outline" onClick={() => setAnchor(calendarDate(new Date()))}>Aujourd'hui</Button><Button variant="outline" size="icon" aria-label="Période suivante" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></Button></div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold capitalize text-navy">{heading}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={layout} onValueChange={(v) => setLayout(v as typeof layout)}><TabsList><TabsTrigger value="calendrier"><CalendarDays className="mr-1.5 h-4 w-4" />Calendrier</TabsTrigger><TabsTrigger value="techniciens"><Users className="mr-1.5 h-4 w-4" />Par technicien</TabsTrigger></TabsList></Tabs>
        <select aria-label="Filtrer par technicien" className="rounded-md border bg-card px-3 py-2 text-sm" value={technicianFilter} onChange={(e) => setTechnicianFilter(e.target.value)}>
          <option value="tous">Tous les techniciens</option>
          {(directoryQuery.data ? [...directoryQuery.data.technicians.values()] : []).map((t) => <option key={t.id} value={t.id}>{displayTech(t)}</option>)}
        </select>
      </div>
    </div>
    {interventionsQuery.isPending || directoryQuery.isPending || absencesQuery.isPending || (canViewTeamHours && workingHoursQuery.isPending) ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement du planning…</CardContent></Card>
      : interventionsQuery.isError || directoryQuery.isError || absencesQuery.isError || (canViewTeamHours && workingHoursQuery.isError) ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger le planning.</p><p className="text-sm text-muted-foreground">Vérifiez votre session et vos autorisations d'accès au planning, aux techniciens et aux horaires.</p><Button variant="outline" onClick={() => { void interventionsQuery.refetch(); void directoryQuery.refetch(); void absencesQuery.refetch(); void workingHoursQuery.refetch(); }}>Réessayer</Button></CardContent></Card>
      : items.length === 0 && absences.length === 0 && layout !== "techniciens" ? <Card><CardContent className="space-y-2 p-8 text-center"><CalendarDays className="mx-auto h-8 w-8 text-muted-foreground" /><p className="font-medium">Aucune intervention ni absence sur cette période.</p><p className="text-sm text-muted-foreground">Les éléments enregistrés apparaîtront ici automatiquement.</p></CardContent></Card>
      : layout === "techniciens" ? directoryQuery.data?.technicians.size === 0 ? <Card><CardContent className="space-y-2 p-8 text-center"><Users className="mx-auto h-8 w-8 text-muted-foreground" /><p className="font-medium">Aucun technicien actif</p><p className="text-sm text-muted-foreground">Activez ou créez un compte technicien dans la gestion des utilisateurs pour commencer à organiser les disponibilités.</p></CardContent></Card> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[
          ...(directoryQuery.data ? [...directoryQuery.data.technicians.values()].filter((tech) => technicianFilter === "tous" || tech.id === technicianFilter).map((tech) => ({ id: tech.id, label: displayTech(tech) })) : []),
          ...(technicianFilter === "tous" && items.some((item) => !item.assigned_technician_id) ? [{ id: "non-affecte", label: "Interventions non affectées" }] : []),
        ].map((tech) => {
          const techItems = items.filter((item) => tech.id === "non-affecte" ? !item.assigned_technician_id : item.assigned_technician_id === tech.id);
          const techHours = workingHoursByTechnician.get(tech.id) ?? [];
          const activeDays = techHours.filter((hour) => hour.is_working_day && hour.starts_at && hour.ends_at);
          const scheduleLabel = activeDays.length
            ? activeDays.map((hour) => `${weekdayLabels[hour.weekday - 1]?.slice(0, 3)} ${hour.starts_at?.slice(0, 5)}–${hour.ends_at?.slice(0, 5)}${hour.break_starts_at && hour.break_ends_at ? ` (pause ${hour.break_starts_at.slice(0, 5)}–${hour.break_ends_at.slice(0, 5)})` : ""}`).join(" · ")
            : techHours.length ? "Aucun jour travaillé configuré" : "Horaires non configurés";
          return <Card key={tech.id}><CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-navy">{tech.label}</h3><span className="rounded-full bg-muted px-2 py-1 text-xs tabular-nums">{techItems.length} intervention{techItems.length > 1 ? "s" : ""}</span></div>
            {canViewTeamHours && tech.id !== "non-affecte" && <div className="rounded-md bg-muted/40 p-3"><p className="text-xs font-semibold text-muted-foreground">HORAIRES HABITUELS · HEURE LOCALE DE L’ENTREPRISE</p><p className="mt-1 text-xs leading-relaxed">{scheduleLabel}</p></div>}
            {canViewTeamHours && tech.id !== "non-affecte" && <div className="space-y-2 border-t pt-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Créneaux libres calculés</p>{view === "mois" ? <p className="text-xs text-muted-foreground">Passez en vue Jour ou Semaine pour consulter les créneaux disponibles.</p> : days.map((date) => {
              const dateKey = toDateKey(date);
              const weekday = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
              const workingHour = techHours.find((hour) => hour.weekday === weekday);
              const availability = calculateTechnicianFreeSlots({ date: dateKey, technicianId: tech.id, schedule: workingHour, absences, interventions: activeInterventionIntervals });
              const label = availability.state === "missing" ? "Horaires non configurés" : availability.state === "off" ? "Jour non travaillé" : availability.state === "invalid-local-time" ? "Horaire local inexistant ce jour (changement d'heure)" : availability.state === "busy" ? "Aucun créneau libre" : availability.slots.length ? availability.slots.map((slot) => `${timeLabel(slot.startsAt)}–${timeLabel(slot.endsAt)}`).join(" · ") : "Aucun créneau exploitable";
              return <div key={dateKey} className="flex flex-wrap items-start justify-between gap-2 text-xs"><span className="font-medium capitalize">{dateLabel(date, { weekday: "short", day: "numeric", month: "short" })}</span><span className={availability.state === "available" && availability.slots.length ? "text-emerald-700" : "text-muted-foreground"}>{label}</span></div>;
            })}</div>}
            {techItems.length ? <div className="space-y-2">{techItems.map(renderItem)}</div> : <p className="rounded-md bg-muted/40 p-3 text-center text-sm text-muted-foreground">Aucune intervention sur cette période</p>}
            {absences.filter((absence) => tech.id !== "non-affecte" && absence.technician_id === tech.id).length > 0 && <div className="space-y-2 border-t pt-3"><p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Indisponibilités</p>{absences.filter((absence) => absence.technician_id === tech.id).map((absence) => <div key={absence.id} className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><strong>{absenceLabels[absence.absence_type ?? ""] ?? "Indisponibilité"}</strong><p className="text-xs">{dateTimeLabel(absence.starts_at)} → {dateTimeLabel(absence.ends_at)}</p></div>)}</div>}
          </CardContent></Card>;
        })}
        {technicianFilter !== "tous" && !directoryQuery.data?.technicians.has(technicianFilter) && <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Ce technicien n'est plus actif ou n'est pas disponible.</CardContent></Card>}
      </div>
      : view === "mois" ? <Card className="overflow-hidden p-0"><div className="grid grid-cols-7">{["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].map((d) => <div key={d} className="border-b p-2 text-center text-xs font-semibold text-muted-foreground">{d}</div>)}{days.map((date) => <div key={toDateKey(date)} className={`min-h-24 border-b border-r p-1.5 ${date.getUTCMonth() !== anchor.getUTCMonth() ? "bg-muted/40" : ""}`}><button className="mb-1 text-xs font-semibold hover:text-primary" onClick={() => { setAnchor(date); setView("jour"); }}>{date.getUTCDate()}</button><div className="space-y-1">{absencesForDay(date).slice(0,2).map((absence) => <div key={absence.id} className="truncate rounded bg-amber-100 px-1 py-0.5 text-[10px] text-amber-900">Abs. · {displayTech(directoryQuery.data?.technicians.get(absence.technician_id))}</div>)}{dayList(date).slice(0,3).map((item) => role === "employe"
              ? <span key={item.id} className="block truncate rounded bg-primary/10 px-1 py-0.5 text-[10px] text-primary">{timeLabel(item.planned_start)} · {item.title}</span>
              : <Link key={item.id} to="/app/interventions/$id" params={{id:item.id}} className="block truncate rounded bg-primary/10 px-1 py-0.5 text-[10px] text-primary">{timeLabel(item.planned_start)} · {item.title}</Link>)}{absencesForDay(date).length > 2 && <p className="text-[10px] text-muted-foreground">+{absencesForDay(date).length - 2} absences</p>}{dayList(date).length > 3 && <p className="text-[10px] text-muted-foreground">+{dayList(date).length - 3} autres</p>}</div></div>)}</div></Card>
      : <div className={view === "jour" ? "grid gap-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"}>{days.map((date) => <Card key={toDateKey(date)} className="min-h-36"><CardContent className="space-y-2 p-3"><div className="flex items-center justify-between"><p className="text-sm font-semibold capitalize">{dateLabel(date, { weekday: "short", day: "numeric", month: "short" })}</p><span className="text-xs text-muted-foreground">{dayList(date).length}</span></div>{absencesForDay(date).map((absence) => <div key={absence.id} className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950"><strong>{displayTech(directoryQuery.data?.technicians.get(absence.technician_id))} · {absenceLabels[absence.absence_type ?? ""] ?? "Indisponibilité"}</strong><p>{timeLabel(absence.starts_at)}–{timeLabel(absence.ends_at)}</p></div>)}{dayList(date).map(renderItem)}{dayList(date).length === 0 && absencesForDay(date).length === 0 && <p className="py-4 text-center text-xs text-muted-foreground">Aucune intervention ni absence</p>}</CardContent></Card>)}</div>}
    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{Object.entries(statusLabels).map(([key, label]) => <span key={key} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-sm ${statusStyles[key]?.split(" ")[0].replace("border-", "bg-") ?? "bg-slate-400"}`} />{label}</span>)}</div>
    <TechnicianWorkingHoursPanel technicians={directoryQuery.data ? [...directoryQuery.data.technicians.values()] : []} />
    <TechnicianAbsencesPanel technicians={directoryQuery.data ? [...directoryQuery.data.technicians.values()] : []} />
  </div>;
}
