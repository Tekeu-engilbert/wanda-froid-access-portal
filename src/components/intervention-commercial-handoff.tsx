import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus2, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  interventionId: string;
  clientId: string;
  interventionReference: string;
  interventionTitle: string;
  interventionStatus: string;
};

type ValidatedReport = { id: string; reference: string; visit_date: string; status: string };
type LinkedQuote = { id: string; reference: string; subject: string; status: string };

export function InterventionCommercialHandoff({
  interventionId,
  clientId,
  interventionReference,
  interventionTitle,
  interventionStatus,
}: Props) {
  const { roles } = useRole();
  const allowed = roles.includes("admin") || roles.includes("secretaire");
  const qc = useQueryClient();

  const reportQuery = useQuery({
    queryKey: ["business", "interventions", interventionId, "commercial-report"],
    enabled: allowed && interventionStatus === "terminee",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intervention_reports")
        .select("id,reference,visit_date,status")
        .eq("intervention_id", interventionId)
        .eq("status", "valide")
        .order("reviewed_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as ValidatedReport | null;
    },
  });

  const reportId = reportQuery.data?.id;
  const quoteQuery = useQuery({
    queryKey: ["business", "interventions", interventionId, "commercial-quote", reportId],
    enabled: Boolean(allowed && reportId),
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("quotes")
        .select("id,reference,subject,status")
        .eq("source_intervention_report_id", reportId)
        .maybeSingle();
      if (error) throw error;
      return data as LinkedQuote | null;
    },
  });

  const createQuote = useMutation({
    mutationFn: async () => {
      if (!allowed || !reportId || interventionStatus !== "terminee") {
        throw new Error("Le transfert commercial n’est pas autorisé.");
      }
      const { data, error } = await (supabase as any).rpc(
        "create_quote_draft_from_validated_intervention_report",
        { p_report_id: reportId },
      );
      if (error) throw error;
      if (typeof data !== "string") throw new Error("La référence du devis créé est invalide.");
      return data as string;
    },
    onSuccess: async (quoteId) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["business", "quotes"] }),
        qc.invalidateQueries({ queryKey: ["business", "interventions", interventionId, "commercial-quote"] }),
      ]);
      window.location.assign("/app/documents/devis/" + quoteId);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Création du devis impossible."),
  });

  if (!allowed || interventionStatus !== "terminee") return null;

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <h2 className="font-semibold text-navy">Suite commerciale de l’intervention</h2>
        </div>
        {reportQuery.isPending ? (
          <p className="text-sm text-muted-foreground">Recherche du rapport validé…</p>
        ) : reportQuery.isError ? (
          <p className="text-sm text-destructive">Le rapport validé n’a pas pu être vérifié.</p>
        ) : !reportQuery.data ? (
          <p className="text-sm text-muted-foreground">La préparation d’un devis sera disponible après validation du rapport d’intervention.</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Rapport {reportQuery.data.reference} · visite du {new Date(reportQuery.data.visit_date + "T00:00:00").toLocaleDateString("fr-FR")}
            </p>
            {quoteQuery.isPending ? (
              <p className="text-sm text-muted-foreground">Vérification du devis associé…</p>
            ) : quoteQuery.isError ? (
              <p className="text-sm text-destructive">Impossible de vérifier si un devis existe déjà.</p>
            ) : quoteQuery.data ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                <div>
                  <p className="font-medium">{quoteQuery.data.reference} · {quoteQuery.data.subject}</p>
                  <p className="text-xs text-muted-foreground">Statut : {quoteQuery.data.status}</p>
                </div>
                <Button asChild variant="outline">
                  <Link to="/app/documents/devis/$id" params={{ id: quoteQuery.data.id }}>Ouvrir le devis</Link>
                </Button>
              </div>
            ) : (
              <>
                <p className="text-sm">
                  Le rapport et les informations de l’intervention seront repris dans un devis brouillon en EUR. Aucun prix, taux de TVA ou ligne facturable ne sera inventé.
                </p>
                <Button onClick={() => createQuote.mutate()} disabled={createQuote.isPending}>
                  {createQuote.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FilePlus2 className="mr-2 h-4 w-4" />}
                  Préparer le devis brouillon
                </Button>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
