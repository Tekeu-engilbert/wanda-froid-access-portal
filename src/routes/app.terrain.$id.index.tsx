import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Car, MapPin, MapPinned, Phone, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { UrgencyPill } from "@/components/urgency-pill";
import { fmtPhone, mapsUrl, myDay, telUrl } from "@/lib/mock-technician";

export const Route = createFileRoute("/app/terrain/$id/")({
  loader: ({ params }) => {
    const job = myDay.find((j) => j.id === params.id);
    if (!job) throw notFound();
    return { job };
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData ? `${loaderData.job.client} — Wanda Froid` : "Intervention — Wanda Froid" }] }),
  component: FieldJobPage,
  notFoundComponent: () => <p className="text-lg">Intervention introuvable.</p>,
  errorComponent: () => <p className="text-lg text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

type Step = "attente" | "route" | "arrive";

function FieldJobPage() {
  const { job } = Route.useLoaderData();
  const [step, setStep] = useState<Step>("attente");
  const big = "flex h-16 w-full items-center justify-center gap-3 rounded-xl text-xl font-bold";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/app/ma-journee" className="inline-flex h-12 items-center gap-2 text-lg font-semibold text-primary"><ArrowLeft className="h-6 w-6" /> Ma journée</Link>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-2xl font-bold text-navy">{job.time}</span>
        <UrgencyPill urgency={job.urgency} />
      </div>
      <h1 className="text-3xl font-bold text-navy">{job.client}</h1>
      <p className="text-lg font-medium">{job.reason}</p>

      {step !== "attente" && (
        <p className="flex items-center gap-2 rounded-xl border-2 border-navy bg-accent/30 p-3 text-lg font-bold text-navy">
          <CheckCircle2 className="h-6 w-6" />{step === "route" ? "Statut : en route" : "Statut : sur place"}
        </p>
      )}

      <section className="space-y-3 rounded-2xl border-2 border-navy/20 bg-card p-4">
        <h2 className="text-xl font-bold text-navy">Client</h2>
        <p className="text-lg">{job.contact}</p>
        <a href={telUrl(job.phone)} className={cn(big, "bg-status-done text-navy")}><Phone className="h-6 w-6" />Appeler {fmtPhone(job.phone)}</a>
        <a href={mapsUrl(job.address)} target="_blank" rel="noreferrer" className={cn(big, "border-2 border-navy bg-card text-navy")}><MapPin className="h-6 w-6" />Itinéraire</a>
        <p className="text-base text-muted-foreground">{job.address}</p>
      </section>

      <section className="space-y-1 rounded-2xl border-2 border-navy/20 bg-card p-4">
        <h2 className="text-xl font-bold text-navy">Équipement</h2>
        <p className="text-lg font-semibold">{job.equipment.label}</p>
        <p className="text-lg">{job.equipment.brand}</p>
        <p className="text-lg">Fluide <strong>{job.equipment.fluid}</strong> · charge <strong>{job.equipment.chargeKg.toLocaleString("fr-FR")} kg</strong></p>
        <p className="text-base text-muted-foreground">Site : {job.equipment.site}</p>
      </section>

      <section className="rounded-2xl border-2 border-navy/20 bg-card p-4">
        <h2 className="text-xl font-bold text-navy">3 dernières interventions</h2>
        <ul className="mt-2 divide-y-2">
          {job.history.slice(0, 3).map((h) => (
            <li key={h.date} className="py-3"><p className="text-lg font-bold">{h.date} — {h.type}</p><p className="text-base">{h.note}</p></li>
          ))}
        </ul>
      </section>

      <div className="sticky bottom-0 -mx-4 space-y-3 border-t-2 border-navy/20 bg-background p-4 sm:mx-0 sm:rounded-2xl sm:border-2">
        <button type="button" onClick={() => setStep("route")} disabled={step !== "attente"} className={cn(big, "bg-primary text-primary-foreground disabled:opacity-40")}><Car className="h-6 w-6" />Je suis en route</button>
        <button type="button" onClick={() => setStep("arrive")} disabled={step !== "route"} className={cn(big, "bg-accent text-navy disabled:opacity-40")}><MapPinned className="h-6 w-6" />Je suis arrivé</button>
        {step === "arrive" ? (
          <Link to="/app/interventions/$id" params={{ id: job.id }} className={cn(big, "bg-navy text-primary-foreground")}><CheckCircle2 className="h-6 w-6" />Remplir le bon d’intervention</Link>
        ) : (
          <button type="button" disabled className={cn(big, "bg-navy text-primary-foreground opacity-40")}><CheckCircle2 className="h-6 w-6" />Terminer</button>
        )}
      </div>
    </div>
  );
}
