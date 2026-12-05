import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, CalendarClock, FileText, Receipt } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { dashboardStats, euro, revenue6Months, todoToday } from "@/lib/mock-data";

export const Route = createFileRoute("/app/tableau-de-bord")({
  head: () => ({ meta: [{ title: "Tableau de bord — Wanda Froid" }] }),
  component: Dashboard,
});

const chartConfig = { ca: { label: "Chiffre d'affaires", color: "var(--primary)" } } satisfies ChartConfig;

function Dashboard() {
  const s = dashboardStats;
  const cards = [
    { label: "Interventions du jour", value: String(s.interventionsToday), sub: "dont 2 dépannages", icon: ClipboardList },
    { label: "Visites préventives à planifier", value: String(s.preventiveToPlan), sub: "avant le 31/12", icon: CalendarClock },
    { label: "Devis en attente", value: String(s.pendingQuotes.count), sub: euro(s.pendingQuotes.amount), icon: FileText },
    { label: "Factures impayées", value: String(s.unpaidInvoices.count), sub: euro(s.unpaidInvoices.amount), icon: Receipt },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">Tableau de bord</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <p className="mt-1 text-3xl font-bold text-navy">{c.value}</p>
                <p className="mt-1 text-sm text-muted-foreground">{c.sub}</p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-primary">
                <c.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle className="text-navy">Chiffre d'affaires — 6 derniers mois</CardTitle></CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <BarChart data={revenue6Months} margin={{ left: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => `${v / 1000} k€`} />
                <ChartTooltip content={<ChartTooltipContent formatter={(v) => euro(Number(v))} />} />
                <Bar dataKey="ca" fill="var(--color-ca)" radius={6} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-navy">À faire aujourd'hui</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y">
              {todoToday.map((t) => (
                <li key={t.label} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-3">
                  <span className="text-sm font-medium text-primary">{t.time}</span>
                  <div className="min-w-0">
                    <p className="text-sm">{t.label}</p>
                    <p className="text-xs text-muted-foreground">{t.who}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Link to="/app/clients" className="mt-2 inline-block text-sm text-primary hover:underline">Voir les clients</Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
