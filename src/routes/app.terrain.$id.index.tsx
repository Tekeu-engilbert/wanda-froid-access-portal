import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Car, MapPin, MapPinned, Phone, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { UrgencyPill } from "@/components/urgency-pill";
import { fmtPhone, mapsUrl, telUrl } from "@/lib/mock-technician";
import { interventions as seedInterventions, type Intervention } from "@/lib/mock-interventions";
import { clients as seedClients, type Client } from "@/lib/mock-data";
import { equipments as seedEquipments, type Equipment } from "@/lib/mock-equipments";
import { useDemoCollection } from "@/lib/demo-store";

export const Route = createFileRoute("/app/terrain/$id/")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Intervention terrain — Wanda Froid" }] }),
  component: FieldJobPage,
  notFoundComponent: () => <p className="text-lg">Intervention introuvable.</p>,
  errorComponent: () => <p className="text-lg text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

type Step = "attente" | "route" | "arrive";

function FieldJobPage() {
  const { id } = Route.useLoaderData();
  const [records, setRecords] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [clientList] = useDemoCollection<Client>("wanda-froid:clients", seedClients);
  const [equipmentList] = useDemoCollection<Equipment>("wanda-froid:equipments", seedEquipments);
  const job = records.find((item) => item.id === id);
  const client = job ? clientList.find((item) => item.id === job.clientId) : undefined;
  const equipment = job ? equipmentList.find((item) => item.id === job.equipmentId) : undefined;
  const big = "flex h-16 w-full items-center justify-center gap-3 rounded-xl text-xl font-bold";
  if (!job) return <div className="space-y-3"><p className="text-muted-foreground">Cette intervention n'existe plus dans la liste enregistrée sur cet appareil.</p><Link to="/app/ma-journee" className="text-primary underline">Retour à ma journée</Link></div>;
  const step: Step = job.status === "en-route" ? "route" : job.status === "en-cours" || job.status === "terminee" ? "arrive" : "attente";
  const address = [client?.address, client?.city].filter(Boolean).join(", ");
  const phone = client?.phone ?? "";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/app/ma-journee" className="inline-flex h-12 items-center gap-2 text-lg font-semibold text-primary"><ArrowLeft className="h-6 w-6" /> Ma journée</Link>
      <div className="flex flex-wrap items-center gap-2"><span className="text-2xl font-bold text-navy">{job.planned}</span><UrgencyPill urgency={job.urgency} /></div>
      <h1 className="text-3xl font-bold text-navy">{job.client}</h1>
      <p className="text-lg font-medium">{job.reason}</p>
      {step !== "attente" && <p className="flex items-center gap-2 rounded-xl border-2 border-navy bg-accent/30 p-3 text-lg font-bold text-navy"><CheckCircle2 className="h-6 w-6" />{step === "route" ? "Statut : en route" : "Statut : sur place"}</p>}
      <section className="space-y-3 rounded-2xl border-2 border-navy/20 bg-card p-4">
        <h2 className="text-xl font-bold text-navy">Client</h2>
        <p className="text-lg">{client?.contact || client?.name || job.client}</p>
        {phone && <a href={telUrl(phone)} className={cn(big, "bg-status-done text-navy")}><Phone className="h-6 w-6" />Appeler {fmtPhone(phone)}</a>}
        {address && <><a href={mapsUrl(address)} target="_blank" rel="noreferrer" className={cn(big, "border-2 border-navy bg-card text-navy")}><MapPin className="h-6 w-6" />Itinéraire</a><p className="text-base text-muted-foreground">{address}</p></>}
      </section>
      <section className="space-y-1 rounded-2xl border-2 border-navy/20 bg-card p-4">
        <h2 className="text-xl font-bold text-navy">Équipement</h2>
        <p className="text-lg font-semibold">{equipment?.label ?? job.equipment ?? "À préciser"}</p>
        {equipment && <><p className="text-lg">{equipment.brand} {equipment.model}</p><p className="text-lg">Fluide <strong>{equipment.fluid}</strong> · charge <strong>{equipment.chargeKg.toLocaleString("fr-FR")} kg</strong></p></>}
        <p className="text-base text-muted-foreground">Site : {equipment?.site ?? job.site ?? "À préciser"}</p>
      </section>
      <section className="rounded-2xl border-2 border-navy/20 bg-card p-4">
        <h2 className="text-xl font-bold text-navy">Historique de l'équipement</h2>
        {!equipment || equipment.history.length === 0 ? <p className="mt-2 text-muted-foreground">Aucun historique disponible.</p> : <ul className="mt-2 divide-y-2">{equipment.history.slice(0, 3).map((h) => <li key={h.date + h.type} className="py-3"><p className="text-lg font-bold">{h.date} — {h.type}</p><p className="text-base">{h.note}</p></li>)}</ul>}
      </section>
      <div className="sticky bottom-0 -mx-4 space-y-3 border-t-2 border-navy/20 bg-background p-4 sm:mx-0 sm:rounded-2xl sm:border-2">
        <button type="button" onClick={() => setRecords((previous) => previous.map((item) => item.id === id ? { ...item, status: "en-route" } : item))} disabled={step !== "attente"} className={cn(big, "bg-primary text-primary-foreground disabled:opacity-40")}><Car className="h-6 w-6" />Je suis en route</button>
        <button type="button" onClick={() => setRecords((previous) => previous.map((item) => item.id === id ? { ...item, status: "en-cours" } : item))} disabled={step !== "route"} className={cn(big, "bg-accent text-navy disabled:opacity-40")}><MapPinned className="h-6 w-6" />Je suis arrivé</button>
        {step === "arrive" ? <Link to="/app/interventions/$id" params={{ id: job.id }} className={cn(big, "bg-navy text-primary-foreground")}><CheckCircle2 className="h-6 w-6" />Remplir le bon d’intervention</Link> : <button type="button" disabled className={cn(big, "bg-navy text-primary-foreground opacity-40")}><CheckCircle2 className="h-6 w-6" />Remplir le bon d’intervention</button>}
      </div>
    </div>
  );
}
