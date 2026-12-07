import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Activity, CalendarDays, ClipboardList, FileSignature, Package, RefreshCw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/app/tableau-de-bord")({
  head: () => ({ meta: [{ title: "Tableau de bord — Wanda Froid" }] }),
  component: Dashboard,
});

type DashboardCounts = {
  clients: number;
  equipments: number;
  interventions: number;
  plannedInterventions: number;
  contracts: number;
  quotes: number;
};

const emptyCounts: DashboardCounts = {
  clients: 0,
  equipments: 0,
  interventions: 0,
  plannedInterventions: 0,
  contracts: 0,
  quotes: 0,
};

function Dashboard() {
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }),
      supabase.from("equipments").select("id", { count: "exact", head: true }),
      supabase.from("interventions").select("id", { count: "exact", head: true }),
      supabase.from("interventions").select("id", { count: "exact", head: true }).in("status", ["planifiee", "confirmee"]),
      supabase.from("contracts").select("id", { count: "exact", head: true }),
      supabase.from("quotes").select("id", { count: "exact", head: true }),
    ]);

    const failed = results.find((result) => result.error);
    if (failed?.error) {
      setCounts(null);
      setError("Les indicateurs n'ont pas pu être chargés. Vérifiez les autorisations de votre compte ou réessayez.");
    } else {
      setCounts({
        clients: results[0].count ?? 0,
        equipments: results[1].count ?? 0,
        interventions: results[2].count ?? 0,
        plannedInterventions: results[3].count ?? 0,
        contracts: results[4].count ?? 0,
        quotes: results[5].count ?? 0,
      });
    }
    setLoading(false);
  }, []);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">Tableau de bord</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vue d'ensemble des données enregistrées dans l'espace WANDA FROID.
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

      {!loading && !error && counts && (
        <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          Ces chiffres proviennent directement de la base de données partagée. Ils se mettent à jour lorsque vous actualisez le tableau de bord.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Les factures définitives, paiements et indicateurs comptables ne sont pas inclus dans ce tableau de bord tant que leur mise en production n'est pas validée.
      </p>
    </div>
  );
}
