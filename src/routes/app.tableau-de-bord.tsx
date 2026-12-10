import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Activity, CalendarDays, ClipboardList, FileSignature, Package, RefreshCw, Users, Clock3, CalendarClock, AlertTriangle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

export const Route = createFileRoute("/app/tableau-de-bord")({
  head: () => ({ meta: [{ title: "Tableau de bord" }] }),
  component: Dashboard,
});

type DashboardCounts = {
  clients: number;
  equipments: number;
  interventions: number;
  plannedInterventions: number;
  contracts: number;
  quotes: number;
  quotesAwaiting: number;
  remindersDue: number;
  quotesExpired: number;
  invoiceDrafts: number;
};

function Dashboard() {
  const { timeZone } = useCompanyTimezone();
  const { roles } = useRole();
  const canViewCommercial = roles.includes("admin") || roles.includes("secretaire");
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const businessToday = new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const results = await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }),
      supabase.from("equipments").select("id", { count: "exact", head: true }),
      supabase.from("interventions").select("id", { count: "exact", head: true }),
      supabase.from("interventions").select("id", { count: "exact", head: true }).in("status", ["planifiee", "confirmee"]),
      supabase.from("contracts").select("id", { count: "exact", head: true }),
      supabase.from("quotes").select("id", { count: "exact", head: true }),
      ...(canViewCommercial ? [
        supabase.from("quotes").select("id", { count: "exact", head: true }).eq("status", "envoye"),
        supabase.from("quotes").select("id", { count: "exact", head: true }).eq("status", "envoye").not("next_reminder_at", "is", null).lte("next_reminder_at", businessToday),
        supabase.from("quotes").select("id", { count: "exact", head: true }).eq("status", "envoye").not("valid_until", "is", null).lt("valid_until", businessToday),
        supabase.from("invoices").select("id", { count: "exact", head: true }).eq("status", "brouillon"),
      ] : []),
    ]);

    const failed = results.find((result) => result.error);
    if (failed?.error) {
      setCounts(null);
      setError("Les indicateurs n'ont pas pu être chargés. Vérifiez les autorisations de votre compte ou réessayez.");
    } else {
      setCounts({
        clients: results[0]?.count ?? 0,
        equipments: results[1]?.count ?? 0,
        interventions: results[2]?.count ?? 0,
        plannedInterventions: results[3]?.count ?? 0,
        contracts: results[4]?.count ?? 0,
        quotes: results[5]?.count ?? 0,
        quotesAwaiting: canViewCommercial ? results[6]?.count ?? 0 : 0,
        remindersDue: canViewCommercial ? results[7]?.count ?? 0 : 0,
        quotesExpired: canViewCommercial ? results[8]?.count ?? 0 : 0,
        invoiceDrafts: canViewCommercial ? results[9]?.count ?? 0 : 0,
      });
    }
    setLoading(false);
  }, [canViewCommercial, timeZone]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const cards = [
    { label: "Clients", value: counts?.clients, description: "Fiches clients enregistrées", icon: Users, href: "/app/clients" },
    { label: "Équipements", value: counts?.equipments, description: "Équipements suivis", icon: Package, href: "/app/equipements" },
    { label: "Interventions", value: counts?.interventions, description: "Toutes les interventions", icon: Activity, href: "/app/interventions" },
    { label: "À planifier / confirmées", value: counts?.plannedInterventions, description: "Interventions planifiées", icon: CalendarDays, href: "/app/planning" },
    { label: "Contrats", value: counts?.contracts, description: "Contrats enregistrés", icon: FileSignature, href: "/app/contrats" },
    { label: "Devis", value: counts?.quotes, description: "Devis enregistrés", icon: ClipboardList, href: "/app/documents/devis" },
  ];
  const commercialCards = [
    { label: "Devis en attente", value: counts?.quotesAwaiting, description: "Propositions envoyées sans décision", icon: Clock3, href: "/app/documents/devis" },
    { label: "Relances à effectuer", value: counts?.remindersDue, description: "Échéances de relance atteintes", icon: CalendarClock, href: "/app/documents/devis" },
    { label: "Devis hors validité", value: counts?.quotesExpired, description: "Devis envoyés dont la validité est dépassée", icon: AlertTriangle, href: "/app/documents/devis" },
    { label: "Projets de factures", value: counts?.invoiceDrafts, description: "Brouillons internes non émis", icon: FileText, href: "/app/documents/facture" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">Tableau de bord</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vue d'ensemble des données enregistrées dans votre entreprise.
          </p>
        </div>
        <Button variant="outline" onClick={() => void loadDashboard()} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.label} to={card.href as never} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{card.label}</p>
                  <p className="mt-1 text-3xl font-bold text-navy">
                    {loading ? "…" : card.value ?? "—"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{card.description}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-primary">
                  <card.icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {canViewCommercial && (
        <section className="space-y-3">
          <div><h2 className="text-lg font-semibold text-navy">Suivi commercial</h2><p className="text-sm text-muted-foreground">Indicateurs réservés à l’administration et au secrétariat.</p></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {commercialCards.map((card) => (
              <Link key={card.label} to={card.href as never} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="h-full transition-colors hover:border-primary/40"><CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0"><p className="text-sm text-muted-foreground">{card.label}</p><p className="mt-1 text-2xl font-bold text-navy">{loading ? "…" : card.value ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">{card.description}</p></div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-primary"><card.icon className="h-5 w-5"/></div>
                </CardContent></Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!loading && !error && counts && (
        <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          Ces chiffres proviennent directement de la base de données partagée. Ils se mettent à jour lorsque vous actualisez le tableau de bord.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Les projets de factures restent des brouillons internes. Aucun paiement ni encaissement n’est comptabilisé à ce stade.
      </p>
    </div>
  );
}
