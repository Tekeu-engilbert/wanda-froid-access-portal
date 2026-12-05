import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { contracts, frDate } from "@/lib/mock-contracts";
import { equipments } from "@/lib/mock-equipments";
import { euro } from "@/lib/mock-data";

export const Route = createFileRoute("/app/contrats/")({
  head: () => ({ meta: [{ title: "Contrats — Wanda Froid" }] }),
  component: ContractsList,
});

const eqNames = (ids: string[]) => ids.map((id) => equipments.find((e) => e.id === id)?.label ?? id).join(", ") || "—";

function ContractsList() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">Contrats d'entretien</h1>
      <Card className="hidden overflow-hidden p-0 md:block">
        <Table>
          <TableHeader><TableRow><TableHead>Contrat</TableHead><TableHead>Client</TableHead><TableHead>Équipements couverts</TableHead><TableHead>Fréquence</TableHead><TableHead>Début</TableHead><TableHead>Fin</TableHead><TableHead className="text-right">Montant annuel</TableHead></TableRow></TableHeader>
          <TableBody>
            {contracts.map((c) => (
              <TableRow key={c.id}>
                <TableCell><Link to="/app/contrats/$id" params={{ id: c.id }} className="font-medium text-primary hover:underline">{c.id}</Link></TableCell>
                <TableCell>{c.client}</TableCell>
                <TableCell className="max-w-64 text-sm">{eqNames(c.equipmentIds)}</TableCell>
                <TableCell><Badge variant="outline" className="capitalize">{c.frequency}</Badge></TableCell>
                <TableCell>{frDate(c.start)}</TableCell>
                <TableCell>{frDate(c.end)}</TableCell>
                <TableCell className="text-right font-medium">{euro(c.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="divide-y p-0 md:hidden">
        {contracts.map((c) => (
          <Link key={c.id} to="/app/contrats/$id" params={{ id: c.id }} className="block space-y-1 p-4">
            <p className="font-medium text-navy">{c.client}</p>
            <p className="text-sm text-muted-foreground">{c.id} · {c.frequency} · {euro(c.amount)}</p>
            <p className="text-sm text-muted-foreground">Du {frDate(c.start)} au {frDate(c.end)}</p>
          </Link>
        ))}
      </Card>
    </div>
  );
}
