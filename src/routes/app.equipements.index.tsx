import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { equipments } from "@/lib/mock-equipments";

export const Route = createFileRoute("/app/equipements/")({
  head: () => ({ meta: [{ title: "Équipements — Wanda Froid" }] }),
  component: EquipmentList,
});

function EquipmentList() {
  const [q, setQ] = useState("");
  const n = q.trim().toLowerCase();
  const list = equipments.filter((e) => !n || `${e.id} ${e.label} ${e.brand} ${e.clientName} ${e.fluid}`.toLowerCase().includes(n));
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">Équipements</h1>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher (identifiant, marque, client, fluide)…" aria-label="Rechercher un équipement" className="bg-card pl-8" />
      </div>
      <p className="text-sm text-muted-foreground">{list.length} équipement{list.length > 1 ? "s" : ""}</p>
      <Card className="hidden overflow-hidden p-0 md:block">
        <Table>
          <TableHeader><TableRow><TableHead>Identifiant</TableHead><TableHead>Catégorie</TableHead><TableHead>Marque</TableHead><TableHead>Site</TableHead><TableHead>Fluide</TableHead><TableHead>Prochain contrôle</TableHead></TableRow></TableHeader>
          <TableBody>
            {list.map((e) => (
              <TableRow key={e.id}>
                <TableCell><Link to="/app/equipements/$id" params={{ id: e.id }} className="font-medium text-primary hover:underline">{e.id}</Link><p className="text-xs text-muted-foreground">{e.label}</p></TableCell>
                <TableCell>{e.category}</TableCell>
                <TableCell>{e.brand}</TableCell>
                <TableCell>{e.site}<p className="text-xs text-muted-foreground">{e.clientName}</p></TableCell>
                <TableCell>{e.fluid}</TableCell>
                <TableCell>{e.nextCheck}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="divide-y p-0 md:hidden">
        {list.map((e) => (
          <Link key={e.id} to="/app/equipements/$id" params={{ id: e.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
            <div className="min-w-0">
              <p className="font-medium text-navy">{e.id} · {e.label}</p>
              <p className="truncate text-sm text-muted-foreground">{e.brand} · {e.fluid} · {e.clientName}</p>
              <p className="text-sm text-muted-foreground">Prochain contrôle : {e.nextCheck}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        ))}
      </Card>
    </div>
  );
}
