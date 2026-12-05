import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, CalendarClock, FileText, Receipt } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { euro, clients as seedClients } from "@/lib/mock-data";
import { interventions as seedInterventions, type Intervention } from "@/lib/mock-interventions";
import { useDemoCollection } from "@/lib/demo-store";

type Quote = { id: string; client: string; subject: string; date: string; amount: number; status: "Brouillon" | "Envoyé" | "Accepté" | "Refusé" };
type Payment = { amount: number };
type Invoice = { id: string; client: string; date: string; due: string; amount: number; status: string; payments?: Payment[]; paidAmount?: number };

export const Route = createFileRoute("/app/tableau-de-bord")({
  head: () => ({ meta: [{ title: "Tableau de bord — Wanda Froid" }] }),
  component: Dashboard,
});

const chartConfig = { ca: { label: "Facturé", color: "var(--primary)" } } satisfies ChartConfig;

function parseFrenchDate(value: string): Date | null {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function paidAmount(invoice: Invoice): number {
  if (invoice.payments?.length) return invoice.payments.reduce((sum, payment) => sum + Math.max(0, Number(payment.amount) || 0), 0);
  if (typeof invoice.paidAmount === "number") return Math.max(0, invoice.paidAmount);
  return invoice.status === "Payée" ? invoice.amount : 0;
}

function Dashboard() {
  const [interventions] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [quotes] = useDemoCollection<Quote>("wanda-froid:quotes", [
    { id: "DEV-2026-121", client: "Boulangerie Au Bon Pain Doré", subject: "Remplacement ventilateur", date: "05/12/2026", amount: 485, status: "Envoyé" },
    { id: "DEV-2026-120", client: "Restaurant La Table de Léon", subject: "Remplacement compresseur", date: "04/12/2026", amount: 1850, status: "Accepté" },
    { id: "DEV-2026-119", client: "Jean Martin", subject: "Installation climatisation", date: "02/12/2026", amount: 1450, status: "Brouillon" },
  ]);
  const [invoices] = useDemoCollection<Invoice>("wanda-froid:invoices", [
    { id: "FAC-2026-321", client: "Jean Martin", date: "02/12/2026", due: "01/01/2027", amount: 180, status: "En attente" },
    { id: "FAC-2026-320", client: "Boucherie Renard", date: "28/11/2026", due: "28/12/2026", amount: 620, status: "Payée" },
    { id: "FAC-2026-298", client: "Restaurant La Table de Léon", date: "10/11/2026", due: "10/12/2026", amount: 340, status: "En retard" },
  ]);
  const [clients] = useDemoCollection("wanda-froid:clients", seedClients);
  const today = new Date();
  const todayKey = today.toLocaleDateString("fr-FR");
  const todayInterventions = interventions.filter(item => item.planned.startsWith(todayKey));
  const preventiveToPlan = interventions.filter(item => item.status === "a-planifier");
  const pendingQuotes = quotes.filter(quote => quote.status === "Brouillon" || quote.status === "Envoyé");
  const unpaidInvoices = invoices.filter(invoice => invoice.amount - paidAmount(invoice) > 0);
  const unpaidAmount = unpaidInvoices.reduce((sum, invoice) => sum + Math.max(0, invoice.amount - paidAmount(invoice)), 0);

  const revenue6Months = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1);
    const month = monthDate.toLocaleDateString("fr-FR", { month: "short" });
    const ca = invoices.reduce((sum, invoice) => {
      const date = parseFrenchDate(invoice.date);
      return date && date.getFullYear() === monthDate.getFullYear() && date.getMonth() === monthDate.getMonth()
        ? sum + Math.max(0, invoice.amount)
        : sum;
    }, 0);
    return { month: month.charAt(0).toUpperCase() + month.slice(1).replace(".", ""), ca };
  });

  const upcoming = interventions
    .map(item => ({ item, date: parseFrenchDate(item.planned) }))
    .filter(entry => entry.date && entry.date >= new Date(today.getFullYear(), today.getMonth(), today.getDate()))
    .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0))
    .slice(0, 5);

  const cards = [
    { label: "Interventions aujourd'hui", value: String(todayInterventions.length), sub: "Selon le planning enregistré", icon: ClipboardList },
    { label: "Interventions à planifier", value: String(preventiveToPlan.length), sub: "Date à définir", icon: CalendarClock },
    { label: "Devis en attente", value: String(pendingQuotes.length), sub: euro(pendingQuotes.reduce((sum, quote) => sum + quote.amount, 0)), icon: FileText },
    { label: "Factures non soldées", value: String(unpaidInvoices.length), sub: euro(unpaidAmount) + " à encaisser", icon: Receipt },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Tableau de bord</h1><p className="mt-1 text-sm text-muted-foreground">{clients.length} client(s) dans la base de démonstration · {today.toLocaleDateString("fr-FR")}</p></div>
        <p className="text-xs text-muted-foreground">Indicateurs calculés à partir des données locales du navigateur.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="mt-1 text-3xl font-bold text-navy">{card.value}</p>
                <p className="mt-1 text-sm text-muted-foreground">{card.sub}</p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-primary"><card.icon className="h-5 w-5" /></div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle className="text-navy">Montant facturé — 6 derniers mois</CardTitle></CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <BarChart data={revenue6Months} margin={{ left: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={(value: number) => `${value / 1000} k€`} />
                <ChartTooltip content={<ChartTooltipContent formatter={(value) => euro(Number(value))} />} />
                <Bar dataKey="ca" fill="var(--color-ca)" radius={6} />
              </BarChart>
            </ChartContainer>
            <p className="mt-2 text-xs text-muted-foreground">Calcul basé sur les dates et montants des factures enregistrées ; il ne représente pas les encaissements.</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-navy">Prochaines interventions</CardTitle></CardHeader>
          <CardContent>
            {upcoming.length ? <ul className="divide-y">{upcoming.map(({ item }) => (
              <li key={item.id} className="py-3">
                <p className="text-xs font-medium text-primary">{item.planned}</p>
                <p className="mt-1 text-sm font-medium">{item.reason}</p>
                <p className="text-xs text-muted-foreground">{item.client} · {item.tech}</p>
              </li>
            ))}</ul> : <p className="py-6 text-sm text-muted-foreground">Aucune intervention planifiée à venir.</p>}
            <Link to="/app/planning" className="mt-2 inline-block text-sm text-primary hover:underline">Ouvrir le planning</Link>
          </CardContent>
        </Card>
      </div>
      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Wanda Froid fonctionne encore avec des données de démonstration stockées dans ce navigateur. Ces chiffres ne sont pas synchronisés entre plusieurs utilisateurs et ne constituent pas une comptabilité certifiée.</p>
    </div>
  );
}
