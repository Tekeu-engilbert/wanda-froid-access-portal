import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ClipboardCheck, ReceiptText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

type RowQuery<T> = { range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }> };
async function allRows<T>(factory: () => RowQuery<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await factory().range(from, from + 499);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}

type Quote = { id: string; status: string; reference: string; client_id: string; intervention_id: string | null; source_intervention_report_id: string | null; subject: string; currency: string; issue_date: string };
type Invoice = { id: string; source_quote_id: string; client_id: string; internal_reference: string; status: string; archived_at: string | null; issue_date: string; currency: string };
type InvoiceItem = { invoice_id: string; line_total_ht: number | null };
type QuoteItem = { quote_id: string; line_total_ht: number | null; quantity: number; unit_price: number; discount_percent: number };
type Intervention = { id: string; reference: string; client_id: string; completed_at: string | null };
type Report = { id: string; intervention_id: string; status: string };
type Client = { id: string; display_name: string };
const money = (amount: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);

export function CommercialReconciliationPanel() {
  const query = useQuery({
    queryKey: ["business", "commercial-reconciliation"],
    queryFn: async () => {
      const [quotes, invoices, items, quoteItems, interventions, reports, clients] = await Promise.all([
        allRows<Quote>(() => supabase.from("quotes").select("id,status,reference,client_id,intervention_id,source_intervention_report_id,subject,currency,issue_date").is("archived_at", null).order("issue_date", { ascending: false }) as unknown as RowQuery<Quote>),
        allRows<Invoice>(() => supabase.from("invoices").select("id,source_quote_id,client_id,internal_reference,status,archived_at,issue_date,currency") as unknown as RowQuery<Invoice>),
        allRows<InvoiceItem>(() => supabase.from("invoice_items").select("invoice_id,line_total_ht") as unknown as RowQuery<InvoiceItem>),
        allRows<QuoteItem>(() => supabase.from("quote_items").select("quote_id,line_total_ht,quantity,unit_price,discount_percent") as unknown as RowQuery<QuoteItem>),
        allRows<Intervention>(() => supabase.from("interventions").select("id,reference,client_id,completed_at") as unknown as RowQuery<Intervention>),
        allRows<Report>(() => supabase.from("intervention_reports").select("id,intervention_id,status") as unknown as RowQuery<Report>),
        allRows<Client>(() => supabase.from("clients").select("id,display_name") as unknown as RowQuery<Client>),
      ]);
      return { quotes, invoices, items, quoteItems, interventions, reports, clients };
    },
    staleTime: 30_000,
  });

  if (query.isPending) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Chargement du rapprochement commercial…</CardContent></Card>;
  if (query.isError || !query.data) return <Card><CardContent className="p-5 text-sm text-destructive">Impossible de charger le rapprochement devis / interventions / factures : {query.error instanceof Error ? query.error.message : "erreur inconnue"}.</CardContent></Card>;

  const { quotes, invoices, items, quoteItems, interventions, reports, clients } = query.data;
  const quoteById = new Map(quotes.map((quote) => [quote.id, quote]));
  const interventionById = new Map(interventions.map((intervention) => [intervention.id, intervention]));
  const invoiceByQuote = new Map(invoices.map((invoice) => [invoice.source_quote_id, invoice]));
  const clientById = new Map(clients.map((client) => [client.id, client.display_name]));
  const validatedReportsByIntervention = new Map<string, number>();
  for (const report of reports) if (report.status === "valide") validatedReportsByIntervention.set(report.intervention_id, (validatedReportsByIntervention.get(report.intervention_id) ?? 0) + 1);
  const quotesByReport = new Set(quotes.map((quote) => quote.source_intervention_report_id).filter((id): id is string => Boolean(id)));
  const totalsByInvoice = new Map<string, number>();
  for (const item of items) totalsByInvoice.set(item.invoice_id, (totalsByInvoice.get(item.invoice_id) ?? 0) + Number(item.line_total_ht ?? 0));
  const totalsByQuote = new Map<string, number>();
  for (const item of quoteItems) {
    const lineTotal = item.line_total_ht == null ? Number(item.quantity) * Number(item.unit_price) * (1 - Number(item.discount_percent) / 100) : Number(item.line_total_ht);
    totalsByQuote.set(item.quote_id, (totalsByQuote.get(item.quote_id) ?? 0) + lineTotal);
  }

  const acceptedQuotes = quotes.filter((quote) => {
    // Les devis archivés sont exclus plus haut ; le statut accepté reste la seule base de prévision commerciale.
    return quote.status === "accepte";
  });
  const activeDrafts = invoices.filter((invoice) => invoice.status === "brouillon" && !invoice.archived_at);
  const completedInterventions = interventions.filter((intervention) => intervention.completed_at !== null);
  const completedWithoutReport = completedInterventions.filter((intervention) => !validatedReportsByIntervention.has(intervention.id));
  const validatedReportsWithoutQuote = reports.filter((report) => report.status === "valide" && !quotesByReport.has(report.id));
  const acceptedWithoutInvoice = acceptedQuotes.filter((quote) => !invoiceByQuote.has(quote.id));
  const acceptedWithArchivedInvoice = acceptedQuotes.filter((quote) => invoiceByQuote.get(quote.id)?.archived_at);
  const acceptedWithoutIntervention = acceptedQuotes.filter((quote) => !quote.intervention_id);
  const invoiceMismatches = invoices.filter((invoice) => {
    const quote = quoteById.get(invoice.source_quote_id);
    return quote && (quote.client_id !== invoice.client_id || quote.currency !== invoice.currency);
  });
  const currencies = [...new Set(acceptedQuotes.map((quote) => quote.currency))].sort();
  const rows = acceptedQuotes.map((quote) => ({ quote, invoice: invoiceByQuote.get(quote.id) ?? null }))
    .sort((a, b) => b.quote.issue_date.localeCompare(a.quote.issue_date));
  const checks = [
    { label: "Interventions terminées sans rapport validé", count: completedWithoutReport.length },
    { label: "Rapports validés sans devis associé", count: validatedReportsWithoutQuote.length },
    { label: "Devis acceptés sans intervention liée", count: acceptedWithoutIntervention.length },
    { label: "Devis acceptés sans projet de facture", count: acceptedWithoutInvoice.length },
    { label: "Devis liés à un projet de facture archivé", count: acceptedWithArchivedInvoice.length },
    { label: "Factures avec client ou devise différents du devis", count: invoiceMismatches.length },
  ];
  const hasBusinessData = quotes.length + invoices.length + interventions.length + reports.length > 0;

  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2"><ReceiptText className="h-5 w-5"/>Rapprochement devis, interventions et projets de factures</CardTitle>
      <p className="text-sm text-muted-foreground">Suivi des liens entre rapports validés, devis acceptés, interventions et projets de factures. Les montants prévisionnels restent distincts des factures émises et des règlements.</p>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Devis acceptés non archivés</p><p className="mt-1 text-2xl font-semibold">{acceptedQuotes.length}</p><p className="text-xs text-muted-foreground">Prévision commerciale uniquement</p></div>
        <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Interventions terminées</p><p className="mt-1 text-2xl font-semibold">{completedInterventions.length}</p><p className="text-xs text-muted-foreground">Date de fin enregistrée</p></div>
        <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Projets de facture actifs</p><p className="mt-1 text-2xl font-semibold">{activeDrafts.length}</p><p className="text-xs text-muted-foreground">Brouillons internes non émis</p></div>
      </div>
      <div className="rounded-lg border p-3 space-y-2">
        <div className="flex items-center gap-2 font-medium text-sm"><ClipboardCheck className="h-4 w-4"/>Contrôles de cohérence du parcours</div>
        {checks.map((check) => <div key={check.label} className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{check.label}</span>
          <Badge variant={check.count > 0 ? "destructive" : "outline"}>{check.count}</Badge>
        </div>)}
        {!hasBusinessData && <p className="text-xs text-muted-foreground">Aucune donnée métier à contrôler pour le moment. Les compteurs à zéro ne constituent pas une validation du parcours réel.</p>}
      </div>
      <div role="alert" className="flex gap-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>
        <span>Le système ne possède pas encore de factures clients émises ni de journal des règlements clients. Il est donc impossible de calculer le chiffre d’affaires facturé, les encaissements ou les impayés. Aucun paiement n’est déduit d’un statut de facture.</span>
      </div>
      <div className="space-y-2">
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">Aucun devis accepté non archivé.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Devis accepté</th><th className="p-2">Client</th><th className="p-2">Intervention</th><th className="p-2">Projet de facture lié</th><th className="p-2">État</th><th className="p-2 text-right">Devis HT</th><th className="p-2 text-right">Projet HT</th></tr></thead>
          <tbody>{rows.map(({ quote, invoice }) => {
            const intervention = quote.intervention_id ? interventionById.get(quote.intervention_id) : null;
            const linkedInvoice = invoice;
            return <tr key={quote.id} className="border-b">
              <td className="p-2"><strong>{quote.reference}</strong><p className="text-xs text-muted-foreground">{quote.subject}</p></td>
              <td className="p-2">{clientById.get(quote.client_id) ?? "Client"}</td>
              <td className="p-2">{intervention?.reference ?? (quote.intervention_id ? "Intervention liée" : "Non liée")}</td>
              <td className="p-2">{linkedInvoice?.internal_reference ?? "Aucun projet"}</td>
              <td className="p-2">{linkedInvoice ? <Badge variant="outline">{linkedInvoice.archived_at ? "Archivé" : "Brouillon non fiscal"}</Badge> : <Badge variant="secondary">À préparer</Badge>}</td>
              <td className="p-2 text-right">{money(totalsByQuote.get(quote.id) ?? 0, quote.currency)}</td>
              <td className="p-2 text-right">{linkedInvoice ? money(totalsByInvoice.get(linkedInvoice.id) ?? 0, linkedInvoice.currency) : "—"}</td>
            </tr>;
          })}</tbody>
        </table></div>}
      </div>
      {currencies.length > 0 && <p className="text-xs text-muted-foreground">Devis suivis par devise : {currencies.join(", ")}. Aucun taux de conversion n’est appliqué. Le montant d’un projet de facture provient de ses propres lignes HT.</p>}
      <p className="text-xs text-muted-foreground">Les projets archivés restent visibles pour la traçabilité. Une facture archivée liée à un devis est signalée comme telle et n'est pas comptée parmi les projets actifs.</p>
    </CardContent>
  </Card>;
}
