import { createFileRoute, Link } from "@tanstack/react-router";
import { useRole } from "@/lib/role-context";
import { RealContractDetail } from "@/components/real-contracts-page";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { contracts, frDate, mockToday, type Contract } from "@/lib/mock-contracts";
import { useDemoCollection } from "@/lib/demo-store";
import { visitDates, visitState, visitStateLabels, type VisitState } from "@/lib/contracts";
import { equipments as seedEquipments, type Equipment } from "@/lib/mock-equipments";
import { euro } from "@/lib/mock-data";

export const Route = createFileRoute("/app/contrats/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche contrat — Wanda Froid" }] }),
  component: ContractPage,
  notFoundComponent: () => <p className="text-muted-foreground">Contrat introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

const stateClass: Record<VisitState, string> = {
  realisee: "border-status-done bg-status-done/15 text-foreground",
  planifiee: "border-status-planned bg-status-planned/15 text-foreground",
  "en-retard": "border-destructive bg-destructive text-destructive-foreground",
};

function ContractPage() {\n  const { id } = Route.useLoaderData();\n  const { isDemo } = useRole();\n  return isDemo ? <DemoContractPage /> : <RealContractDetail contractId={id} />;\n}\n\nfunction DemoContractPage() {
  const { id } = Route.useLoaderData();
  const [items] = useDemoCollection<Contract>("wanda-froid:contracts", contracts);
  const [equipmentItems] = useDemoCollection<Equipment>("wanda-froid:equipments", seedEquipments);
  const c = items.find((item) => item.id === id);
  if (!c) return <p className="text-muted-foreground">Contrat introuvable. Retournez à la liste et vérifiez que ce contrat existe sur cet appareil.</p>;
  const visits = visitDates(c.start, c.end, c.frequency).map((d) => ({ d, s: visitState(d, c.done, mockToday) }));
  const late = visits.filter((v) => v.s === "en-retard").length;
  return (
    <div className="space-y-5">
      <Link to="/app/contrats" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux contrats</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-2xl font-bold text-navy sm:text-3xl">Contrat {c.id}</h1>
        <Badge variant="outline" className="capitalize">{c.frequency}</Badge>
        {late > 0 && <Badge variant="destructive">{late} visite{late > 1 ? "s" : ""} en retard</Badge>}
      </div>
      <Card>
        <CardContent className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div><p className="text-sm text-muted-foreground">Client</p><Link to="/app/clients/$id" params={{ id: c.clientId }} className="font-medium text-primary hover:underline">{c.client}</Link></div>
          <div><p className="text-sm text-muted-foreground">Période</p><p className="font-medium">Du {frDate(c.start)} au {frDate(c.end)}</p></div>
          <div><p className="text-sm text-muted-foreground">Montant annuel</p><p className="font-medium">{euro(c.amount)} HT</p></div>
          <div><p className="text-sm text-muted-foreground">Équipements couverts</p>
            {c.equipmentIds.length === 0 ? <p className="font-medium">—</p> : c.equipmentIds.map((id) => (
              <Link key={id} to="/app/equipements/$id" params={{ id }} className="block font-medium text-primary hover:underline">{equipmentItems.find((e) => e.id === id)?.label ?? id}</Link>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-navy">Calendrier des visites prévues</CardTitle></CardHeader>
        <CardContent>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visits.map((v, i) => (
              <li key={v.d} className={`rounded-lg border-l-4 p-3 ${stateClass[v.s]}`}>
                <p className="text-xs opacity-80">Visite {i + 1}</p>
                <p className="font-semibold">{frDate(v.d)}</p>
                <p className="text-sm font-medium">{visitStateLabels[v.s]}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
