import { createFileRoute, Link } from "@tanstack/react-router";
import { useRole } from "@/lib/role-context";
import { RealClientDetail } from "@/components/real-client-detail";
import { ArrowLeft, Mail, MapPin, Phone, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AccountBadge } from "@/components/client-badges";
import { channelLabels, clients, clientTypeLabels, euro, type Client } from "@/lib/mock-data";
import { useDemoCollection } from "@/lib/demo-store";
import { equipments as seedEquipments, type Equipment } from "@/lib/mock-equipments";
import { interventions as seedInterventions, type Intervention } from "@/lib/mock-interventions";
import { type InterventionReport } from "@/lib/mock-intervention-reports";

type ClientQuote = { id: string; client: string; clientId?: string; subject: string; date: string; amount: number; status: string; interventionId?: string };
type ClientInvoice = { id: string; client: string; clientId?: string; subject: string; date: string; due: string; amount: number; status: string; quoteId?: string; payments?: { id: string; date: string; amount: number; method?: string; reference?: string }[]; paidAmount?: number };
const normalizeClientName = (value: string) => value.trim().toLocaleLowerCase("fr-FR");

export const Route = createFileRoute("/app/clients/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche client — Wanda Froid" }] }),
  component: ClientPage,
  notFoundComponent: () => <p className="text-muted-foreground">Client introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

function Rows({ items, empty }: { items: ReactNode[]; empty: string }) {
  return (
    <Card className="divide-y p-0">
      {items.length === 0 ? <p className="p-6 text-center text-muted-foreground">{empty}</p> : items}
    </Card>
  );
}
function Row({ main, sub, right }: { main: string; sub: string; right?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
      <div className="min-w-0"><p className="font-medium">{main}</p><p className="text-sm text-muted-foreground">{sub}</p></div>
      {right}
    </div>
  );
}

function ClientPage() {
  const { id } = Route.useLoaderData();
  const { isDemo } = useRole();
  return isDemo ? <DemoClientPage /> : <RealClientDetail id={id} />;
}

function DemoClientPage() {
  const { id } = Route.useLoaderData();
  const [clientList] = useDemoCollection<Client>("wanda-froid:clients", clients);
  const [equipmentList] = useDemoCollection<Equipment>("wanda-froid:equipments", seedEquipments);
  const [interventionList] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [reports] = useDemoCollection<InterventionReport>("wanda-froid:intervention-reports", []);
  const [workspaceQuotes] = useDemoCollection<ClientQuote>("wanda-froid:quotes", []);
  const [workspaceInvoices] = useDemoCollection<ClientInvoice>("wanda-froid:invoices", []);
  const reportByIntervention = new Map(reports.map((report) => [report.interventionId, report]));
  const c = clientList.find((client) => client.id === id);
  if (!c) return <p className="text-muted-foreground">Client introuvable. Retournez à la liste des clients et vérifiez que le dossier existe sur cet appareil.</p>;
  const clientEquipments = equipmentList.filter((equipment) => equipment.clientId === c.id);
  const clientInterventions = interventionList.filter((intervention) => intervention.clientId === c.id);
  const clientName = normalizeClientName(c.name);
  const linkedQuotes = workspaceQuotes.filter((quote) => quote.clientId ? quote.clientId === c.id : normalizeClientName(quote.client) === clientName);
  const linkedInvoices = workspaceInvoices.filter((invoice) => invoice.clientId ? invoice.clientId === c.id : normalizeClientName(invoice.client) === clientName);
  const quoteRows = [
    ...c.quotes.map((quote) => ({ id: quote.ref, date: quote.date, amount: quote.amount, status: quote.status, subject: "Devis enregistré dans la fiche client" })),
    ...linkedQuotes.filter((quote) => !c.quotes.some((existing) => existing.ref === quote.id)),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const invoiceRows: ClientInvoice[] = [
    ...c.invoices.map((invoice) => ({ id: invoice.ref, client: c.name, due: "", date: invoice.date, amount: invoice.amount, status: invoice.status, subject: "Facture enregistrée dans la fiche client" })),
    ...linkedInvoices.filter((invoice) => !c.invoices.some((existing) => existing.ref === invoice.id)),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="space-y-5">
      <Link to="/app/clients" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" /> Retour aux clients
      </Link>
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="mr-2 text-2xl font-bold text-navy sm:text-3xl">{c.name}</h1>
            <Badge variant="secondary">{clientTypeLabels[c.type]}</Badge>
            <AccountBadge hasAccount={c.hasAccount} />
          </div>
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-primary" />{c.address}, {c.city}</p>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-primary" />{c.phone}</p>
            <p className="flex min-w-0 items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{c.email}</span></p>
            <p className="flex items-center gap-2"><MessageCircle className="h-4 w-4 shrink-0 text-primary" />Canal préféré : <strong>{channelLabels[c.channel]}</strong></p>
          </div>
        </CardContent>
      </Card>
      <Tabs defaultValue="infos">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="infos">Informations</TabsTrigger>
            <TabsTrigger value="sites">Sites</TabsTrigger>
            <TabsTrigger value="equipements">Équipements</TabsTrigger>
            <TabsTrigger value="interventions">Interventions</TabsTrigger>
            <TabsTrigger value="devis">Devis</TabsTrigger>
            <TabsTrigger value="factures">Factures</TabsTrigger>
            <TabsTrigger value="echanges">Échanges</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="infos">
          <Card><CardContent className="grid grid-cols-1 gap-4 p-5 text-sm sm:grid-cols-2">
            <div><p className="text-muted-foreground">Contact principal</p><p className="font-medium">{c.contact}</p></div>
            <div><p className="text-muted-foreground">Type</p><p className="font-medium">{clientTypeLabels[c.type]}</p></div>
            <div><p className="text-muted-foreground">SIRET</p><p className="font-medium">{c.siret ?? "—"}</p></div>
            <div><p className="text-muted-foreground">Accès au portail</p><p className="font-medium">{c.hasAccount ? "Oui, compte client actif" : "Non, géré par l'entreprise"}</p></div>
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="sites"><Rows empty="Aucun site." items={c.sites.map((s) => <Row key={s.name} main={s.name} sub={s.address} />)} /></TabsContent>
        <TabsContent value="equipements"><Rows empty="Aucun équipement rattaché à ce client." items={clientEquipments.map((e) => <Row key={e.id} main={e.label} sub={`${e.site} · ${e.fluid} · ${e.brand} ${e.model}`} right={<Link to="/app/equipements/$id" params={{ id: e.id }} className="text-sm text-primary hover:underline">Ouvrir</Link>} />)} /></TabsContent>
        <TabsContent value="interventions"><Rows empty="Aucune intervention enregistrée pour ce client." items={clientInterventions.map((i) => { const report = reportByIntervention.get(i.id); return <Row key={i.id} main={i.reason} sub={`${i.planned} · ${i.tech}`} right={<div className="flex flex-wrap items-center justify-end gap-2"><Badge variant={report?.status === "valide" ? "default" : "outline"}>{report?.status === "valide" ? "Bon validé" : report ? "Bon en brouillon" : "Bon à compléter"}</Badge><Link to="/app/interventions/$id" params={{ id: i.id }} className="text-sm text-primary hover:underline">Ouvrir</Link></div>} />; })} /></TabsContent>
        <TabsContent value="devis"><Rows empty="Aucun devis enregistré pour ce client. Les devis créés depuis l’espace Devis et associés à ce client apparaîtront ici." items={quoteRows.map((q) => <Row key={q.id} main={`${q.id} — ${euro(q.amount)}`} sub={`${q.date} · ${q.subject}`} right={<Badge variant={q.status === "Refusé" ? "destructive" : q.status === "Accepté" ? "default" : "outline"}>{q.status}</Badge>} />)} /></TabsContent>
        <TabsContent value="factures"><Rows empty="Aucune facture enregistrée pour ce client. Les factures créées depuis l’espace Factures et associées à ce client apparaîtront ici." items={invoiceRows.map((f) => { const paid = f.payments?.length ? f.payments.reduce((sum, payment) => sum + Math.max(0, Number(payment.amount) || 0), 0) : typeof f.paidAmount === "number" ? Math.max(0, f.paidAmount) : f.status === "Payée" ? f.amount : 0; const balance = Math.max(0, f.amount - paid); const dueMatch = f.due?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); const dueDate = dueMatch ? new Date(Number(dueMatch[3]), Number(dueMatch[2]) - 1, Number(dueMatch[1])) : null; const today = new Date(); today.setHours(0, 0, 0, 0); const status = balance <= 0 ? "Payée" : paid > 0 ? "Partiellement payée" : dueDate && dueDate < today ? "En retard" : "En attente"; return <Row key={f.id} main={`${f.id} — ${euro(f.amount)}`} sub={`${f.date} · ${f.subject} · Réglé : ${euro(paid)} · Solde : ${euro(balance)}`} right={<Badge variant={status === "En retard" ? "destructive" : status === "Payée" ? "default" : "outline"}>{status}</Badge>} />; })} /></TabsContent>
        <TabsContent value="echanges"><Rows empty="Aucun échange." items={c.exchanges.map((x) => <Row key={x.date + x.summary} main={x.summary} sub={`${x.date} · ${channelLabels[x.channel]}`} />)} /></TabsContent>
      </Tabs>
    </div>
  );
}
