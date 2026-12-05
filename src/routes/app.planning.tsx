import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { jobs, statusClasses, statusDot, statusLabels, technicians, weekDays, type Job, type Status } from "@/lib/mock-planning";

export const Route = createFileRoute("/app/planning")({
  head: () => ({ meta: [{ title: "Planning — Wanda Froid" }] }),
  component: Planning,
});

function JobCard({ j }: { j: Job }) {
  return (
    <div className={cn("rounded-md border-l-4 p-2 text-xs", statusClasses[j.status])}>
      <p className="font-semibold">{j.start}–{j.end}</p>
      <p className="font-medium">{j.label}</p>
      <p className="text-muted-foreground">{j.client}</p>
      <p className="mt-1 text-[11px] font-medium">{statusLabels[j.status]}</p>
    </div>
  );
}

function Grid({ days }: { days: typeof weekDays }) {
  return (
    <Card className="overflow-x-auto p-0">
      <div className="grid min-w-[720px] grid-cols-[90px_repeat(3,minmax(0,1fr))]">
        <div className="border-b p-3" />
        {technicians.map((t) => <div key={t} className="border-b border-l p-3 text-sm font-semibold text-navy">{t}</div>)}
        {days.map((d) => (
          <div key={d.key} className="contents">
            <div className="border-b p-3 text-sm font-medium text-muted-foreground">{d.label}</div>
            {technicians.map((t) => (
              <div key={t} className="min-h-24 space-y-2 border-b border-l p-2">
                {jobs.filter((j) => j.day === d.key && j.tech === t).sort((a, b) => a.start.localeCompare(b.start)).map((j) => <JobCard key={j.id} j={j} />)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Month() {
  // Décembre 2026 : le 1er tombe un mardi.
  const cells: (number | null)[] = [null, ...Array.from({ length: 31 }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return (
    <Card className="overflow-x-auto p-0">
      <div className="grid min-w-[640px] grid-cols-7">
        {["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."].map((d) => <div key={d} className="border-b p-2 text-xs font-semibold text-muted-foreground">{d}</div>)}
        {cells.map((n, i) => {
          const key = n ? `2026-12-${String(n).padStart(2, "0")}` : "";
          const dayJobs = jobs.filter((j) => j.day === key);
          return (
            <div key={i} className="min-h-24 border-b border-l p-1.5">
              {n && <p className="text-xs font-medium">{n}</p>}
              <div className="mt-1 space-y-1">
                {dayJobs.map((j) => (
                  <p key={j.id} className="flex items-center gap-1 truncate text-[11px]"><span className={cn("h-2 w-2 shrink-0 rounded-full", statusDot[j.status])} />{j.start} {j.client}</p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Planning() {
  const [view, setView] = useState("semaine");
  const firstDay = weekDays.slice(0, 1);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-navy sm:text-3xl">Planning</h1>
          <p className="text-sm text-muted-foreground">
            {view === "jour" ? "Lundi 7 décembre 2026" : view === "semaine" ? "Semaine du 7 au 11 décembre 2026" : "Décembre 2026"}
          </p>
        </div>
        <Button onClick={() => toast("Création d'intervention : bientôt disponible (maquette).")}>
          <Plus className="h-4 w-4" /><span className="hidden sm:inline">Nouvelle intervention</span><span className="sm:hidden">Nouvelle</span>
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={view} onValueChange={setView}>
          <TabsList>
            <TabsTrigger value="jour">Jour</TabsTrigger>
            <TabsTrigger value="semaine">Semaine</TabsTrigger>
            <TabsTrigger value="mois">Mois</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(statusLabels) as Status[]).map((s) => (
            <span key={s} className="flex items-center gap-1.5 text-xs"><span className={cn("h-2.5 w-2.5 rounded-full", statusDot[s])} />{statusLabels[s]}</span>
          ))}
        </div>
      </div>
      {view === "jour" && <Grid days={firstDay} />}
      {view === "semaine" && <Grid days={weekDays} />}
      {view === "mois" && <Month />}
    </div>
  );
}
