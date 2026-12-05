import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Clock } from "lucide-react";
import { UrgencyPill } from "@/components/urgency-pill";
import { mapsUrl, myDay } from "@/lib/mock-technician";

export const Route = createFileRoute("/app/ma-journee")({
  head: () => ({ meta: [{ title: "Ma journée — Wanda Froid" }] }),
  component: MyDay,
});

function MyDay() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl font-bold text-navy">Ma journée</h1>
        <p className="text-lg font-medium text-foreground">Lundi 7 décembre · {myDay.length} interventions</p>
      </div>
      <ul className="space-y-4">
        {myDay.map((j) => (
          <li key={j.id} className="rounded-2xl border-2 border-navy/20 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-2xl font-bold text-navy"><Clock className="h-6 w-6" />{j.time}</span>
              <UrgencyPill urgency={j.urgency} />
            </div>
            <p className="mt-2 text-xl font-bold text-navy">{j.client}</p>
            <a href={mapsUrl(j.address)} target="_blank" rel="noreferrer" className="mt-1 flex items-start gap-2 text-lg font-medium text-primary underline underline-offset-4">
              <MapPin className="mt-1 h-5 w-5 shrink-0" />{j.address}
            </a>
            <p className="mt-2 text-lg text-foreground">{j.reason}</p>
            <Link to="/app/terrain/$id" params={{ id: j.id }} className="mt-4 flex h-16 w-full items-center justify-center rounded-xl bg-navy text-xl font-bold text-primary-foreground active:bg-primary">
              Ouvrir
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
