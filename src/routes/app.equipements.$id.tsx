import { createFileRoute, Link } from "@tanstack/react-router";
import { useRole } from "@/lib/role-context";
import { RealEquipmentDetail } from "@/components/real-equipment-detail";
import { ArrowLeft, QrCode } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { equipments, type Equipment } from "@/lib/mock-equipments";
import { interventions as seedInterventions, type Intervention } from "@/lib/mock-interventions";
import { clients as seedClients, type Client } from "@/lib/mock-data";
import { useDemoCollection } from "@/lib/demo-store";
import { co2Tonnes, gwp, leakCheckMonths } from "@/lib/fgas";

export const Route = createFileRoute("/app/equipements/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche équipement — Wanda Froid" }] }),
  component: EquipmentPage,
  notFoundComponent: () => <p className="text-muted-foreground">Équipement introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

function Field({ label, value }: { label: string; value: string }) {
  return <div><p className="text-sm text-muted-foreground">{label}</p><p className="font-medium">{value}</p></div>;
}

function EquipmentPage() {
  const { id } = Route.useLoaderData();
  const { isDemo } = useRole();
  return isDemo ? <DemoEquipmentPage /> : <RealEquipmentDetail id={id} />;
}

function DemoEquipmentPage() {
  const { id } = Route.useLoaderData();
  const [items] = useDemoCollection<Equipment>("wanda-froid:equipments", equipments);
  const [interventionItems] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [clientItems] = useDemoCollection<Client>("wanda-froid:clients", seedClients);
  const eq = items.find((item) => item.id === id);
  if (!eq) return <p className="text-muted-foreground">Équipement introuvable. Retournez à la liste et vérifiez que cet équipement existe sur cet appareil.</p>;
  const client = clientItems.find((item) => item.id === eq.clientId);
  const equipmentInterventions = interventionItems.filter((item) => item.equipmentId === eq.id).sort((a, b) => b.planned.localeCompare(a.planned));
  const t = co2Tonnes(eq.fluid, eq.chargeKg);
  const months = leakCheckMonths(t, eq.leakDetection);
  const fr = (n: number) => n.toLocaleString("fr-FR");
  return (
    <div className="space-y-5">
      <Link to="/app/equipements" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux équipements</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-2xl font-bold text-navy sm:text-3xl">{eq.label}</h1>
        <Badge variant="secondary">{eq.id}</Badge>
      </div>
      <p className="text-muted-foreground">
        <Link to="/app/clients/$id" params={{ id: eq.clientId }} className="text-primary hover:underline">{client?.name ?? eq.clientName}</Link> · {eq.site}
      </p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-navy">Caractéristiques</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Catégorie" value={eq.category} />
            <Field label="Marque" value={eq.brand} />
            <Field label="Modèle" value={eq.model} />
            <Field label="N° de série" value={eq.serial} />
            <Field label="Puissance" value={eq.power} />
            <Field label="Mise en service" value={eq.installDate} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-navy">QR code</CardTitle></CardHeader>
          <CardContent className="flex flex-col items-center gap-2">
            <div className="flex aspect-square w-40 items-center justify-center rounded-lg border-2 border-dashed text-muted-foreground"><QrCode className="h-16 w-16" /></div>
            <p className="text-center text-sm text-muted-foreground">Emplacement réservé au QR code de l'équipement</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-navy">Fluide frigorigène et étanchéité</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Field label="Fluide" value={eq.fluid} />
          <Field label="Charge" value={`${fr(eq.chargeKg)} kg`} />
          <Field label="PRG" value={fr(gwp[eq.fluid] ?? 0)} />
          <Field label="Équivalent CO₂" value={`${fr(t)} t`} />
          <Field label="Contrôle d'étanchéité" value={months ? `tous les ${months} mois` : "non obligatoire (< 5 t éq. CO₂)"} />
          {eq.leakDetection && <p className="col-span-full text-sm text-muted-foreground">Détecteur de fuite installé : périodicité doublée.</p>}
          <p className="col-span-full text-sm">Prochain contrôle : <strong>{eq.nextCheck}</strong></p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-navy">Historique des interventions</CardTitle></CardHeader>
        <CardContent>
          {equipmentInterventions.length === 0 ? <p className="text-sm text-muted-foreground">Aucune intervention liée à cet équipement.</p> : <ul className="divide-y">
            {equipmentInterventions.map((item) => (
              <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                <div className="min-w-0"><p className="font-medium">{item.reason}</p><p className="text-sm text-muted-foreground">{item.planned} · {item.tech} · {item.status}</p></div>
                <Link to="/app/interventions/$id" params={{ id: item.id }} className="text-sm text-primary hover:underline">Ouvrir</Link>
              </li>
            ))}
          </ul>}
        </CardContent>
      </Card>
    </div>
  );
}
