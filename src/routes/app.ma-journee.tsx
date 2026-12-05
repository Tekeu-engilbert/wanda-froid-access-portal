import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Clock } from "lucide-react";
import { UrgencyPill } from "@/components/urgency-pill";
import { mapsUrl } from "@/lib/mock-technician";
import { interventions as seedInterventions, type Intervention } from "@/lib/mock-interventions";
import { useDemoCollection } from "@/lib/demo-store";

export const Route = createFileRoute("/app/ma-journee")({
  head: () => ({ meta: [{ title: "Ma journée — Wanda Froid" }] }),
  component: MyDay,
});

function MyDay() {
  const [records] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  // Persona technicien de démonstration ; à remplacer par l'identité issue de l'authentification réelle.
  const assigned = records.filter((item) => item.tech === "Karim Benali").sort((a, b) => a.planned.localeCompare(b.planned));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl font-bold text-navy">Ma journée</h1>
        <p className="text-lg font-medium text-foreground">{assigned.length} intervention{assigned.length > 1 ? "s" : ""} affectée{assigned.length > 1 ? "s" : ""}</p>
        <p className="text-xs text-muted-foreground">Démonstration : interventions affectées à Karim Benali.</p>
      </div>
      {assigned.length === 0 ? <div className="rounded-xl border p-6 text-center text-muted-foreground">Aucune intervention ne vous est affectée.</div> : <ul className="space-y-4">
        {assigned.map((job) => (
          <li key={job.id} className="rounded-2xl border-2 border-navy/20 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xl font-bold text-navy"><Clock className="h-5 w-5" />{job.planned}</span>
              <UrgencyPill urgency={job.urgency} />
            </div>
            <p className="mt-2 text-xl font-bold text-navy">{job.client}</p>
            <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{job.site || "Site à préciser"}</p>
            <p className="mt-2 text-base text-foreground">{job.reason}</p>
            <p className="mt-1 text-xs text-muted-foreground">{job.id} · {job.status}</p>
            <Link to="/app/terrain/$id" params={{ id: job.id }} className="mt-4 flex h-14 w-full items-center justify-center rounded-xl bg-navy text-lg font-bold text-primary-foreground active:bg-primary">Ouvrir l'intervention</Link>
          </li>
        ))}
      </ul>}
    </div>
  );
}
