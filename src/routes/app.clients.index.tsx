import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Search, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccountBadge } from "@/components/client-badges";
import { clients, clientTypeLabels, type ClientType } from "@/lib/mock-data";

export const Route = createFileRoute("/app/clients/")({
  validateSearch: (search: Record<string, unknown>): { q?: string; type?: string } => {
    const out: { q?: string; type?: string } = {};
    if (typeof search["q"] === "string" && search["q"]) out.q = search["q"];
    if (typeof search["type"] === "string" && search["type"]) out.type = search["type"];
    return out;
  },
  head: () => ({ meta: [{ title: "Clients — Wanda Froid" }] }),
  component: ClientsList,
});

function ClientsList() {
  const { q = "", type = "tous" } = Route.useSearch();
  const navigate = useNavigate({ from: "/app/clients/" });
  const setSearch = (next: { q?: string; type?: string }) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const merged = { ...prev, ...next };
        const out: { q?: string; type?: string } = {};
        if (merged.q) out.q = merged.q;
        if (merged.type && merged.type !== "tous") out.type = merged.type;
        return out;
      },
    });

  const needle = q.trim().toLowerCase();
  const list = clients.filter(
    (c) => (type === "tous" || c.type === type) && (!needle || c.name.toLowerCase().includes(needle)),
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold text-navy sm:text-3xl">Clients</h1>
        <Button onClick={() => toast("Création de client : bientôt disponible (maquette).")}>
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Nouveau client</span><span className="sm:hidden">Nouveau</span>
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setSearch({ q: e.target.value })} placeholder="Rechercher un client par nom…" aria-label="Rechercher un client par nom" className="bg-card pl-8" />
        </div>
        <Select value={type} onValueChange={(v) => setSearch({ type: v })}>
          <SelectTrigger aria-label="Filtrer par type" className="bg-card sm:w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les types</SelectItem>
            {(Object.keys(clientTypeLabels) as ClientType[]).map((t) => (
              <SelectItem key={t} value={t}>{clientTypeLabels[t]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-sm text-muted-foreground">{list.length} client{list.length > 1 ? "s" : ""}</p>
      <Card className="divide-y overflow-hidden p-0">
        {list.length === 0 && <p className="p-8 text-center text-muted-foreground">Aucun client ne correspond.</p>}
        {list.map((c) => (
          <Link key={c.id} to="/app/clients/$id" params={{ id: c.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-muted/60">
            <div className="min-w-0">
              <p className="truncate font-medium text-navy">{c.name}</p>
              <p className="truncate text-sm text-muted-foreground">{clientTypeLabels[c.type]} · {c.city} · {c.phone}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex"><AccountBadge hasAccount={c.hasAccount} /></span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="sm:hidden"><AccountBadge hasAccount={c.hasAccount} /></span>
          </Link>
        ))}
      </Card>
    </div>
  );
}
