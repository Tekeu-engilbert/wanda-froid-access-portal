import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { interventions as seedInterventions, urgencyLabels, type Intervention } from "@/lib/mock-interventions";
import { useDemoCollection } from "@/lib/demo-store";
import { statusClasses, statusLabels } from "@/lib/mock-planning";

export const Route = createFileRoute("/app/interventions/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche intervention — Wanda Froid" }] }),
  component: InterventionPage,
  notFoundComponent: () => <p className="text-muted-foreground">Intervention introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

function InterventionPage() {
  const { id } = Route.useLoaderData();
  const [records] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const it = records.find((record) => record.id === id);
  if (!it) return <p className="text-muted-foreground">Intervention introuvable. Retournez à la liste et vérifiez que cette intervention existe sur cet appareil.</p>;
  const urgencyClass = it.urgency === "critique" ? "border-destructive bg-destructive text-destructive-foreground" : it.urgency === "urgente" ? "border-status-progress" : "";
  return (
    <div className="space-y-5">
      <Link to="/app/interventions" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux interventions</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-2xl font-bold text-navy sm:text-3xl">{it.reason}</h1>
        <Badge variant="secondary">{it.id}</Badge>
        <Badge variant="outline" className={urgencyClass}>{urgencyLabels[it.urgency]}</Badge>
        <span className={cn("rounded-md border-l-4 px-2 py-0.5 text-xs font-medium", statusClasses[it.status])}>{statusLabels[it.status]}</span>
      </div>
      <Card>
        <CardContent className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div><p className="text-sm text-muted-foreground">Client</p><Link to="/app/clients/$id" params={{ id: it.clientId }} className="font-medium text-primary hover:underline">{it.client}</Link></div>
          <div><p className="text-sm text-muted-foreground">Site</p><p className="font-medium">{it.site}</p></div>
          <div><p className="text-sm text-muted-foreground">Équipement</p>
            {it.equipmentId ? <Link to="/app/equipements/$id" params={{ id: it.equipmentId }} className="font-medium text-primary hover:underline">{it.equipment}</Link> : <p className="font-medium">{it.equipment}</p>}
          </div>
          <div><p className="text-sm text-muted-foreground">Motif</p><p className="font-medium">{it.reason}</p></div>
          <div><p className="text-sm text-muted-foreground">Urgence</p><p className="font-medium">{urgencyLabels[it.urgency]}</p></div>
          <div><p className="text-sm text-muted-foreground">Technicien</p><p className="font-medium">{it.tech}</p></div>
          <div><p className="text-sm text-muted-foreground">Demande créée le</p><p className="font-medium">{it.created}</p></div>
          <div><p className="text-sm text-muted-foreground">Prévue le</p><p className="font-medium">{it.planned}</p></div>
          <div><p className="text-sm text-muted-foreground">Terminée le</p><p className="font-medium">{it.done ?? "—"}</p></div>
        </CardContent>
      </Card>
    </div>
  );
}
