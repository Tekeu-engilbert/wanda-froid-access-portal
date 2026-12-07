import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, CalendarDays, ListChecks, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Tables } from "@/integrations/supabase/types";

type Intervention = Tables<"interventions">;
type Technician = { id: string; prenom: string | null; nom: string | null };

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
const toDateKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const startOfWeek = (date: Date) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const addDays = (date: Date, amount: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + amount);
  return d;
};
const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const endOfMonthGrid = (date: Date) => {
  const first = startOfWeek(startOfMonth(date));
  return Array.from({ length: 42 }, (_, index) => addDays(first, index));
};
const timeLabel = (value: string) => new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const displayTech = (tech?: Technician) => tech ? [tech.prenom, tech.nom].filter(Boolean).join(" ") || "Technicien" : "Non affecté";

export function RealPlanning() {
  const [view, setView] = useState<"jour" | "semaine" | "mois">("semaine");
  const [anchor, setAnchor] = useState(() => new Date());
  const [technicianFilter, setTechnicianFilter] = useState("tous");
  const [layout, setLayout] = useState<"calendrier" | "techniciens">("calendrier");

  const range = useMemo(() => {
    if (view === "jour") {
      const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
      return { start, end: addDays(start, 1) };
    }
    if (view === "mois") {
      const start = startOfWeek(startOfMonth(anchor));
      return { start, end: addDays(start, 42) };
    }
    const start = startOfWeek(anchor);
    return { start, end: addDays(start, 7) };
  }, [anchor, view]);

  const interventionsQuery = useQuery({
    queryKey: ["business", "planning", toDateKey(range.start), toDateKey(range.end)],
    queryFn: async () => {
      const { data, error } = await supabase.from("interventions").select("*")
        .lt("planned_start", range.end.toISOString())
        .gt("planned_end", range.start.toISOString())
        .order("planned_start");
      if (error) throw error;
      return data as Intervention[];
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

  const move = (direction: number) => {
    if (view === "jour") setAnchor((d) => addDays(d, direction));
    else if (view === "semaine") setAnchor((d) => addDays(d, direction * 7));
    else setAnchor((d) => new Date(d.getFullYear(), d.getMonth() + direction, 1));
  };

  const heading = view === "jour"
    ? anchor.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : view === "semaine"
      ? `Semaine du ${range.start.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} au ${addDays(range.end, -1).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}`
      : anchor.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  const renderItem = (item: Intervention) => {
    const directory = directoryQuery.data;
    const tech = item.assigned_technician_id ? directory?.technicians.get(item.assigned_technician_id) : undefined;
    return <Link key={item.id} to="/app/interventions/$id" params={{ id: item.id }}
      className={`block rounded-md border-l-4 p-3 text-sm shadow-sm transition hover:shadow-md ${statusStyles[item.status] ?? "border-slate-300 bg-card"}`}>
      <div className="flex items-center justify-between gap-2"><strong>{timeLabel(item.planned_start)}–{timeLabel(item.planned_end)}</strong><span className="text-xs">{statusLabels[item.status] ?? item.status}</span></div>
      <p className="mt-1 font-semibold text-navy">{item.title}</p>
      <p className="text-xs text-muted-foreground">{directory?.clients.get(item.client_id) ?? "Client"} · {directory?.sites.get(item.site_id) ?? "Site"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{displayTech(tech)}</p>
    </Link>;
  };

  const dayList = (date: Date) => {
    const key = toDateKey(date);
    return items.filter((item) => toDateKey(new Date(item.planned_start)) === key);
  };

  const days = view === "jour" ? [anchor] : view === "semaine" ? Array.from({ length: 7 }, (_, i) => addDays(range.start, i)) : endOfMonthGrid(anchor);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Planning</h1><p className="text-sm text-muted-foreground">Calendrier partagé des interventions enregistrées</p></div>
      <Button asChild><Link to="/app/interventions"><ListChecks className="mr-2 h-4 w-4" /> Gérer les interventions</Link></Button>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}><TabsList><TabsTrigger value="jour">Jour</TabsTrigger><TabsTrigger value="semaine">Semaine</TabsTrigger><TabsTrigger value="mois">Mois</TabsTrigger></TabsList></Tabs>
      <div className="flex items-center gap-2"><Button variant="outline" size="icon" aria-label="Période précédente" onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></Button><Button variant="outline" onClick={() => setAnchor(new Date())}>Aujourd'hui</Button><Button variant="outline" size="icon" aria-label="Période suivante" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></Button></div>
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
    {interventionsQuery.isPending || directoryQuery.isPending ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement du planning…</CardContent></Card>
      : interventionsQuery.isError || directoryQuery.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger le planning.</p><p className="text-sm text-muted-foreground">Vérifiez votre session et vos droits d'accès aux interventions.</p><Button variant="outline" onClick={() => { void interventionsQuery.refetch(); void directoryQuery.refetch(); }}>Réessayer</Button></CardContent></Card>
      : items.length === 0 ? <Card><CardContent className="space-y-2 p-8 text-center"><CalendarDays className="mx-auto h-8 w-8 text-muted-foreground" /><p className="font-medium">Aucune intervention sur cette période.</p><p className="text-sm text-muted-foreground">Les interventions créées apparaîtront ici automatiquement.</p></CardContent></Card>
      : layout === "techniciens" ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[
          ...(directoryQuery.data ? [...directoryQuery.data.technicians.values()].filter((tech) => technicianFilter === "tous" || tech.id === technicianFilter).map((tech) => ({ id: tech.id, label: displayTech(tech) })) : []),
          ...(technicianFilter === "tous" && items.some((item) => !item.assigned_technician_id) ? [{ id: "non-affecte", label: "Interventions non affectées" }] : []),
        ].map((tech) => {
          const techItems = items.filter((item) => tech.id === "non-affecte" ? !item.assigned_technician_id : item.assigned_technician_id === tech.id);
          return <Card key={tech.id}><CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-navy">{tech.label}</h3><span className="rounded-full bg-muted px-2 py-1 text-xs tabular-nums">{techItems.length} intervention{techItems.length > 1 ? "s" : ""}</span></div>
            {techItems.length ? <div className="space-y-2">{techItems.map(renderItem)}</div> : <p className="rounded-md bg-muted/40 p-4 text-center text-sm text-muted-foreground">Aucune intervention sur cette période</p>}
          </CardContent></Card>;
        })}
        {technicianFilter !== "tous" && !directoryQuery.data?.technicians.has(technicianFilter) && <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Ce technicien n'est plus actif ou n'est pas disponible.</CardContent></Card>}
      </div>
      : view === "mois" ? <Card className="overflow-hidden p-0"><div className="grid grid-cols-7">{["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].map((d) => <div key={d} className="border-b p-2 text-center text-xs font-semibold text-muted-foreground">{d}</div>)}{days.map((date) => <div key={toDateKey(date)} className={`min-h-24 border-b border-r p-1.5 ${date.getMonth() !== anchor.getMonth() ? "bg-muted/40" : ""}`}><button className="mb-1 text-xs font-semibold hover:text-primary" onClick={() => { setAnchor(date); setView("jour"); }}>{date.getDate()}</button><div className="space-y-1">{dayList(date).slice(0,3).map((item) => <Link key={item.id} to="/app/interventions/$id" params={{id:item.id}} className="block truncate rounded bg-primary/10 px-1 py-0.5 text-[10px] text-primary">{timeLabel(item.planned_start)} · {item.title}</Link>)}{dayList(date).length > 3 && <p className="text-[10px] text-muted-foreground">+{dayList(date).length - 3} autres</p>}</div></div>)}</div></Card>
      : <div className={view === "jour" ? "grid gap-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"}>{days.map((date) => <Card key={toDateKey(date)} className="min-h-36"><CardContent className="space-y-2 p-3"><div className="flex items-center justify-between"><p className="text-sm font-semibold capitalize">{date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</p><span className="text-xs text-muted-foreground">{dayList(date).length}</span></div>{dayList(date).length ? dayList(date).map(renderItem) : <p className="py-4 text-center text-xs text-muted-foreground">Aucune intervention</p>}</CardContent></Card>)}</div>}
    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{Object.entries(statusLabels).map(([key, label]) => <span key={key} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-sm ${statusStyles[key]?.split(" ")[0].replace("border-", "bg-") ?? "bg-slate-400"}`} />{label}</span>)}</div>
  </div>;
}
