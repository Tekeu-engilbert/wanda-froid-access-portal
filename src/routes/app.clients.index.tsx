import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Search, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useRole } from "@/lib/role-context";
import { RealClientsList } from "@/components/real-clients-list";
import { useDemoCollection } from "@/lib/demo-store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccountBadge } from "@/components/client-badges";
import { clients as seedClients, clientTypeLabels, type Client, type ClientType } from "@/lib/mock-data";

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
  const { isDemo } = useRole();
  return isDemo ? <DemoClientsList /> : <RealClientsList />;
}

function DemoClientsList() {
  const { q = "", type = "tous" } = Route.useSearch();
  const [clientList, setClientList] = useDemoCollection<Client>("wanda-froid:clients", seedClients);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", contact: "", phone: "", email: "", address: "", city: "", type: "professionnel" as ClientType });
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
  const list = clientList.filter(
    (c) => (type === "tous" || c.type === type) && (!needle || c.name.toLowerCase().includes(needle)),
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold text-navy sm:text-3xl">Clients</h1>
        <Button onClick={() => setShowForm(v => !v)}>
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">{showForm ? "Fermer" : "Nouveau client"}</span><span className="sm:hidden">{showForm ? "Fermer" : "Nouveau"}</span>
        </Button>
      </div>
      {showForm && <Card><CardContent className="p-5"><form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (!form.name.trim() || !form.phone.trim() || !form.email.includes("@")) { toast.error("Renseignez le nom, le téléphone et un e-mail valide."); return; } const id = "client-" + Date.now(); const newClient: Client = { id, ...form, contact: form.contact || form.name, channel: "email", hasAccount: false, sites: [], equipments: [], interventions: [], quotes: [], invoices: [], exchanges: [] }; setClientList(prev => [newClient, ...prev]); setShowForm(false); setForm({ name: "", contact: "", phone: "", email: "", address: "", city: "", type: "professionnel" }); toast.success("Client enregistré. Sa fiche est maintenant accessible."); }}><div className="space-y-2"><Label>Nom du client</Label><Input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div><div className="space-y-2"><Label>Contact principal</Label><Input value={form.contact} onChange={e=>setForm({...form,contact:e.target.value})}/></div><div className="space-y-2"><Label>Téléphone</Label><Input required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></div><div className="space-y-2"><Label>E-mail</Label><Input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></div><div className="space-y-2"><Label>Adresse</Label><Input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></div><div className="space-y-2"><Label>Ville / code postal</Label><Input value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></div><div className="space-y-2"><Label>Type de client</Label><Select value={form.type} onValueChange={v=>setForm({...form,type:v as ClientType})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{(Object.keys(clientTypeLabels) as ClientType[]).map(t=><SelectItem key={t} value={t}>{clientTypeLabels[t]}</SelectItem>)}</SelectContent></Select></div><div className="flex items-end gap-2"><Button type="submit">Enregistrer le client</Button><Button type="button" variant="outline" onClick={()=>setShowForm(false)}>Annuler</Button></div></form></CardContent></Card>}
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
