import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock, MapPin, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { businessDateTimeToUtc, businessWeekday } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Intervention = Tables<"interventions">;
type Client = Pick<Tables<"clients">, "id" | "display_name">;
type Site = Pick<Tables<"client_sites">, "id" | "name" | "address" | "city">;

const todayInBusinessZone = (timeZone: string) => new Intl.DateTimeFormat("en-CA", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());
const timeLabel = (value: string, timeZone: string) => new Intl.DateTimeFormat("fr-FR", {
  timeZone, hour: "2-digit", minute: "2-digit",
}).format(new Date(value));
const statusLabels: Record<string, string> = {
  planifiee: "Planifiée", confirmee: "Confirmée", en_route: "En route",
  en_cours: "En cours", en_attente: "En attente", terminee: "Terminée", annulee: "Annulée",
};
const urgencyLabels: Record<string, string> = { normale: "Normale", urgente: "Urgente", critique: "Critique" };

export const Route = createFileRoute("/app/ma-journee")({
  head: () => ({ meta: [{ title: "Ma journée" }] }),
  component: MyDay,
});

function MyDay() {
  const { timeZone } = useCompanyTimezone();
  const date = todayInBusinessZone(timeZone);
  const start = businessDateTimeToUtc(date, "00:00").toISOString();
  const endDate = businessDateTimeToUtc(date, "12:00");
  endDate.setUTCDate(endDate.getUTCDate() + 1);
  const end = businessDateTimeToUtc(new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(endDate), "00:00").toISOString();

  const userQuery = useQuery({
    queryKey: ["auth", "technician-my-day"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error("Session expirée. Reconnectez-vous.");
      return data.user;
    },
  });
  const interventionsQuery = useQuery({
    queryKey: ["business", "technician-my-day", userQuery.data?.id, date],
    enabled: Boolean(userQuery.data?.id),
    queryFn: async () => {
      const { data, error } = await supabase.from("interventions").select("*")
        .eq("assigned_technician_id", userQuery.data!.id)
        .gte("planned_start", start).lt("planned_start", end)
        .neq("status", "annulee").order("planned_start");
      if (error) throw error;
      return data as Intervention[];
    },
  });
  const clientIds = [...new Set((interventionsQuery.data ?? []).map((item) => item.client_id))];
  const siteIds = [...new Set((interventionsQuery.data ?? []).map((item) => item.site_id))];
  const clientsQuery = useQuery({
    queryKey: ["business", "technician-my-day-clients", clientIds],
    enabled: clientIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id,display_name").in("id", clientIds);
      if (error) throw error;
      return data as Client[];
    },
  });
  const sitesQuery = useQuery({
    queryKey: ["business", "technician-my-day-sites", siteIds],
    enabled: siteIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("client_sites").select("id,name,address,city").in("id", siteIds);
      if (error) throw error;
      return data as Site[];
    },
  });
  const workingHoursQuery = useQuery({
    queryKey: ["business", "technician-my-working-hours", userQuery.data?.id, date],
    enabled: Boolean(userQuery.data?.id),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_working_hours").select("*")
        .eq("technician_id", userQuery.data!.id).eq("weekday", businessWeekday(date)).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const absencesQuery = useQuery({
    queryKey: ["business", "technician-my-day-absence", userQuery.data?.id, date],
    enabled: Boolean(userQuery.data?.id),
    queryFn: async () => {
      const { data, error } = await supabase.from("technician_absences").select("*")
        .eq("technician_id", userQuery.data!.id).lt("starts_at", end).gt("ends_at", start);
      if (error) throw error;
      return data ?? [];
    },
  });
  const clients = new Map((clientsQuery.data ?? []).map((item) => [item.id, item.display_name]));
  const sites = new Map((sitesQuery.data ?? []).map((item) => [item.id, item]));
  const rows = interventionsQuery.data ?? [];
  const isLoading = userQuery.isPending || interventionsQuery.isPending || (clientIds.length > 0 && clientsQuery.isPending) || (siteIds.length > 0 && sitesQuery.isPending) || absencesQuery.isPending || workingHoursQuery.isPending;
  const isError = userQuery.isError || interventionsQuery.isError || clientsQuery.isError || sitesQuery.isError || absencesQuery.isError || workingHoursQuery.isError;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4" />Planning personnel · {timeZone}</div>
        <h1 className="text-3xl font-bold text-navy">Ma journée</h1>
        <p className="text-lg font-medium text-foreground">{new Intl.DateTimeFormat("fr-FR", {
          timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric",
        }).format(new Date())}</p>
        {!isLoading && !isError && <p className="text-sm text-muted-foreground">{rows.length} intervention{rows.length > 1 ? "s" : ""} affectée{rows.length > 1 ? "s" : ""} aujourd’hui</p>}
      </div>

      {isLoading ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement de votre journée…</CardContent></Card>
        : isError ? <Card><CardContent className="space-y-3 p-8 text-center">
          <p className="font-semibold">Impossible de charger votre planning personnel.</p>
          <p className="text-sm text-muted-foreground">Vérifiez votre connexion et vos droits d’accès.</p>
          <Button variant="outline" onClick={() => { void userQuery.refetch(); void interventionsQuery.refetch(); void clientsQuery.refetch(); void sitesQuery.refetch(); void absencesQuery.refetch(); void workingHoursQuery.refetch(); }}><RefreshCw className="mr-2 h-4 w-4" />Réessayer</Button>
        </CardContent></Card>
        : <>
          <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Horaires habituels aujourd’hui</p>
              {workingHoursQuery.data?.is_working_day
                ? <p className="font-semibold text-navy">{workingHoursQuery.data.starts_at?.slice(0, 5)} – {workingHoursQuery.data.ends_at?.slice(0, 5)}{workingHoursQuery.data.break_starts_at && workingHoursQuery.data.break_ends_at ? " · Pause " + workingHoursQuery.data.break_starts_at.slice(0, 5) + "–" + workingHoursQuery.data.break_ends_at.slice(0, 5) : ""}</p>
                : <p className="text-sm text-muted-foreground">{workingHoursQuery.data ? "Jour non travaillé selon votre planning habituel." : "Aucun horaire habituel défini pour aujourd’hui."}</p>}
            </div>
          </CardContent></Card>
          {(absencesQuery.data ?? []).map((absence) => <Card key={absence.id} className="border-amber-300 bg-amber-50"><CardContent className="p-4 text-sm text-amber-950">
            <strong>Indisponibilité enregistrée</strong>
            <p>{timeLabel(absence.starts_at, timeZone)} – {timeLabel(absence.ends_at, timeZone)} · {absence.note || "Période d’absence"}</p>
          </CardContent></Card>)}
          {rows.length === 0 ? <Card><CardContent className="space-y-2 p-8 text-center text-muted-foreground">
            <CalendarDays className="mx-auto h-8 w-8" />
            <p className="font-medium text-foreground">Aucune intervention ne vous est affectée aujourd’hui.</p>
            <p className="text-sm">Les interventions qui vous seront attribuées apparaîtront ici automatiquement.</p>
          </CardContent></Card> : <ul className="space-y-3">
            {rows.map((job) => {
              const site = sites.get(job.site_id);
              return <li key={job.id}>
                <Card className="overflow-hidden border-l-4 border-l-primary">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-lg font-bold text-navy"><Clock className="h-5 w-5" />{timeLabel(job.planned_start, timeZone)} – {timeLabel(job.planned_end, timeZone)}</span>
                      <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{urgencyLabels[job.urgency] ?? job.urgency}</span>
                    </div>
                    <div><p className="text-xs text-muted-foreground">{job.reference} · {statusLabels[job.status] ?? job.status}</p><h2 className="text-xl font-bold text-navy">{job.title}</h2></div>
                    <p className="font-medium">{clients.get(job.client_id) ?? "Client"}</p>
                    <p className="flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{[site?.address, site?.city].filter(Boolean).join(", ") || site?.name || "Site à préciser"}</p>
                    {job.description && <p className="text-sm">{job.description}</p>}
                    <Link to="/app/interventions/$id" params={{ id: job.id }} className="flex h-12 w-full items-center justify-center rounded-lg bg-navy font-semibold text-primary-foreground hover:bg-navy/90">Ouvrir l’intervention</Link>
                  </CardContent>
                </Card>
              </li>;
            })}
          </ul>}
        </>}
    </div>
  );
}
