import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { interventions as seedInterventions, urgencyLabels, type Intervention, type Urgency } from "@/lib/mock-interventions";
import { useDemoCollection } from "@/lib/demo-store";
import { type InterventionReport } from "@/lib/mock-intervention-reports";
import { statusDot, statusLabels, technicians, type Status } from "@/lib/mock-planning";
import { useRole } from "@/lib/role-context";
import { RealInterventionsList } from "@/components/real-interventions-list";

export const Route = createFileRoute("/app/interventions/")({
  head: () => ({ meta: [{ title: "Interventions — Wanda Froid" }] }),
  component: InterventionsList,
});

const urgencyBadge: Record<Urgency, string> = {
  normale: "border-border text-muted-foreground",
  urgente: "border-status-progress text-foreground",
  critique: "border-destructive bg-destructive text-destructive-foreground",
};

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="bg-card sm:w-48"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="tous">{label} : tous</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function InterventionsList() {
  const { isDemo } = useRole();
  return isDemo ? <DemoInterventionsList /> : <RealInterventionsList />;
}

function DemoInterventionsList() {
  const [status, setStatus] = useState("tous");
  const [tech, setTech] = useState("tous");
  const [urgency, setUrgency] = useState("tous");
  const [interventions] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [reports] = useDemoCollection<InterventionReport>("wanda-froid:intervention-reports", []);
  const reportByIntervention = new Map(reports.map((report) => [report.interventionId, report]));
  const list = interventions.filter((i) => (status === "tous" || i.status === status) && (tech === "tous" || i.tech === tech) && (urgency === "tous" || i.urgency === urgency));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-navy sm:text-3xl">Interventions</h1><Button asChild><Link to="/app/planning"><Plus className="h-4 w-4"/>Nouvelle intervention</Link></Button></div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Filter label="Statut" value={status} onChange={setStatus} options={Object.entries(statusLabels)} />
        <Filter label="Technicien" value={tech} onChange={setTech} options={technicians.map((t) => [t, t])} />
        <Filter label="Urgence" value={urgency} onChange={setUrgency} options={Object.entries(urgencyLabels)} />
      </div>
      <p className="text-sm text-muted-foreground">{list.length} intervention{list.length > 1 ? "s" : ""}</p>
      <Card className="divide-y overflow-hidden p-0">
        {list.length === 0 && <p className="p-8 text-center text-muted-foreground">Aucune intervention ne correspond.</p>}
        {list.map((i) => (
          <Link key={i.id} to="/app/interventions/$id" params={{ id: i.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-muted/60">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-navy">{i.reason}</span>
                <Badge variant="outline" className={urgencyBadge[i.urgency]}>{urgencyLabels[i.urgency]}</Badge>
              </div>
              <p className="truncate text-sm text-muted-foreground">{i.id} · {i.client} · {i.tech} · {i.planned}</p>
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex items-center gap-1.5 text-xs"><span className={cn("h-2 w-2 rounded-full", statusDot[i.status as Status])} />{statusLabels[i.status]}</p>
                <Badge variant={reportByIntervention.get(i.id)?.status === "valide" ? "default" : "outline"}>
                  {reportByIntervention.get(i.id)?.status === "valide" ? "Bon validé" : reportByIntervention.has(i.id) ? "Bon en brouillon" : "Bon à compléter"}
                </Badge>
                {reportByIntervention.get(i.id)?.followUp === "Devis à établir" && <Badge variant="secondary">Devis à préparer</Badge>}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        ))}
      </Card>
    </div>
  );
}
