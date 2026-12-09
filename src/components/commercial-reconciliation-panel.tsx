import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ReceiptText } from "lucide-react";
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

type Quote = { id: string; reference: string; client_id: string; intervention_id: string | null; subject: string; currency: string; issue_date: string };
type Invoice = { id: string; source_quote_id: string; internal_reference: string; status: string; archived_at: string | null; issue_date: string; currency: string };
type InvoiceItem = { invoice_id: string; line_total_ht: number | null };
type QuoteItem = { quote_id: string; line_total_ht: number | null; quantity: number; unit_price: number; discount_percent: number };
type Intervention = { id: string; reference: string };
type Client = { id: string; display_name: string };
const money = (amount: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);

export function CommercialReconciliationPanel() {
  const query = useQuery({
    queryKey: ["business", "commercial-reconciliation"],
    queryFn: async () => {
      const [quotes, invoices, items, quoteItems, interventions, clients] = await Promise.all([
        allRows<Quote>(() => supabase.from("quotes").select("id,reference,client_id,intervention_id,subject,currency,issue_date").eq("status", "accepte").is("archived_at", null).order("issue_date", { ascending: false }) as unknown as RowQuery<Quote>),
        allRows<Invoice>(() => supabase.from("invoices").select("id,source_quote_id,internal_reference,status,archived_at,issue_date,currency") as unknown as RowQuery<Invoice>),
        allRows<InvoiceItem>(() => supabase.from("invoice_items").select("invoice_id,line_total_ht") as unknown as RowQuery<InvoiceItem>),
        allRows<QuoteItem>(() => supabase.from("quote_items").select("quote_id,line_total_ht,quantity,unit_price,discount_percent") as unknown as RowQuery<QuoteItem>),
        allRows<Intervention>(() => supabase.from("interventions").select("id,reference") as unknown as RowQuery<Intervention>),
        allRows<Client>(() => supabase.from("clients").select("id,display_name") as unknown as RowQuery<Client>),
      ]);
      return { quotes, invoices, items, quoteItems, interventions, clients };
    },
    staleTime: 30_000,
  });

  if (query.isPending) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Chargement du rapprochement commercial…</CardContent></Card>;
  if (query.isError || !query.data) return <Card><CardContent className="p-5 text-sm text-destructive">Impossible de charger le rapprochement devis / projets de factures : {query.error instanceof Error ? query.error.message : "erreur inconnue"}.</CardContent></Card>;

  const { quotes, invoices, items, quoteItems, interventions, clients } = query.data;
  const invoiceByQuote = new Map(invoices.map((invoice) => [invoice.source_quote_id, invoice]));
  const totalsByInvoice = new Map<string, number>();
  for (const item of items) totalsByInvoice.set(item.invoice_id, (totalsByInvoice.get(item.invoice_id) ?? 0) + Number(item.line_total_ht ?? 0));
  const totalsByQuote = new Map<string, number>();
  for (const item of quoteItems) {
    const lineTotal = item.line_total_ht == null ? Number(item.quantity) * Number(item.unit_price) * (1 - Number(item.discount_percent) / 100) : Number(item.line_total_ht);
    totalsByQuote.set(item.quote_id, (totalsByQuote.get(item.quote_id) ?? 0) + lineTotal);
  }
  const activeDrafts = invoices.filter((invoice) => invoice.status === "brouillon" && !invoice.archived_at);
  const interventionMap = new Map(interventions.map((item) => [item.id, item.reference]));
  const clientMap = new Map(clients.map((item) => [item.id, item.display_name]));
  const currencies = [...new Set(quotes.map((quote) => quote.currency))].sort();
  const rows = quotes.map((quote) => ({ quote, invoice: invoiceByQuote.get(quote.id) ?? null }))
    .sort((a, b) => b.quote.issue_date.localeCompare(a.quote.issue_date));

  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2"><ReceiptText className="h-5 w-5"/>Rapprochement devis acceptés et projets de factures</CardTitle>
      <p className="text-sm text-muted-foreground">Chaque projet de facture est relié à son devis source. Les deux montants restent séparés : ils ne sont jamais additionnés comme du chiffre d’affaires distinct.</p>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Devis acceptés non archivés</p><p className="mt-1 text-2xl font-semibold">{quotes.length}</p><p className="text-xs text-muted-foreground">Prévision commerciale, pas une vente encaissée</p></div>
        <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Projets de facture actifs</p><p className="mt-1 text-2xl font-semibold">{activeDrafts.length}</p><p className="text-xs text-muted-foreground">Brouillons internes non émis</p></div>
      </div>
      <div role="alert" className="flex gap-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>
        <span>Le système actuel ne possède pas encore de factures clients émises ni de journal des règlements clients. Il est donc impossible de calculer honnêtement le chiffre d’affaires facturé, les encaissements ou les impayés. Aucun paiement n’est déduit d’un statut de facture.</span>
      </div>
      <div className="space-y-2">
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">Aucun devis accepté non archivé.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Devis accepté</th><th className="p-2">Client</th><th className="p-2">Intervention</th><th className="p-2">Projet de facture lié</th><th className="p-2">État</th><th className="p-2 text-right">Devis HT</th><th className="p-2 text-right">Projet HT</th></tr></thead>
          <tbody>{rows.map(({ quote, invoice }) => <tr key={quote.id} className="border-b">
            <td className="p-2"><strong>{quote.reference}</strong><p className="text-xs text-muted-foreground">{quote.subject}</p></td>
            <td className="p-2">{clientMap.get(quote.client_id) ?? "Client"}</td>
            <td className="p-2">{quote.intervention_id ? interventionMap.get(quote.intervention_id) ?? "Intervention liée" : "Non liée"}</td>
            <td className="p-2">{invoice?.internal_reference ?? "Aucun projet"}</td>
            <td className="p-2">{invoice ? <Badge variant="outline">{invoice.archived_at ? "Archivé" : "Brouillon non fiscal"}</Badge> : <Badge variant="secondary">À préparer</Badge>}</td>
            <td className="p-2 text-right">{money(totalsByQuote.get(quote.id) ?? 0, quote.currency)}</td>
            <td className="p-2 text-right">{invoice ? money(totalsByInvoice.get(invoice.id) ?? 0, invoice.currency) : "—"}</td>
          </tr>)}</tbody>
        </table></div>}
      </div>
      {currencies.length > 0 && <p className="text-xs text-muted-foreground">Devis suivis par devise : {currencies.join(", ")}. Aucun taux de conversion n’est appliqué. Le montant d’un projet de facture provient de ses propres lignes HT.</p>}
      <p className="text-xs text-muted-foreground">Les projets archivés restent visibles dans le rapprochement pour conserver la traçabilité. Leur montant n’est pas compté dans le nombre de projets actifs.</p>
    </CardContent>
  </Card>;
}
