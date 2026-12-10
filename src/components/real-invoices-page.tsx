import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FilePlus2, Printer, ChevronRight, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompanyHeader } from "@/components/documents/doc-shell";
import { downloadCommercialPdf } from "@/lib/commercial-pdf";
import { CommercialDocumentHistory } from "@/components/commercial-document-history";
import { getCompanyFiscalReadiness } from "@/lib/company-fiscal-readiness";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

const db = supabase as any;
type InvoiceRow = { id:string; internal_reference:string; source_quote_id:string; client_id:string; subject:string; description:string|null; issue_date:string; due_date:string|null; currency:string; status:string; archived_at:string|null; archived_by:string|null; created_at:string };
type QuoteRow = { id:string; reference:string; client_id:string; subject:string; currency:string; issue_date:string };
type ClientRow = { id:string; display_name:string; legal_name:string|null; billing_address:string|null; billing_postal_code:string|null; billing_city:string|null; phone:string|null; email:string|null };
type InvoiceItemRow = { id:string; invoice_id:string; position:number; item_type:string; description:string; quantity:number; unit:string; unit_price:number; discount_percent:number; line_total_ht:number; tax_rate:number|null; line_tax_amount:number|null; line_total_ttc:number|null; unit_cost_ht_snapshot:number|null };
type InterventionReportRow = { reference:string; visit_date:string; findings:string; work_done:string; parts_used:string|null; recommendations:string|null; follow_up:string|null };
const money = (value: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
const dateLabel = (value: string) => new Date(value + "T00:00:00").toLocaleDateString("fr-FR");

export function RealInvoicesPage() {
  useCompanyTimezone();
  const { roles } = useRole();
  const allowed = roles.includes("admin") || roles.includes("secretaire");
  const qc = useQueryClient();
  const companyProfileQuery = useQuery({
    queryKey: ["company", "document-profile"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("company_document_profile").select("*").maybeSingle();
      if (error) throw error;
      return data as Record<string, any> | null;
    },
    staleTime: 60_000,
  });
  const companyProfile = companyProfileQuery.data ?? {};
  const isFrenchCompany = String(companyProfile.country_code ?? (String(companyProfile.country ?? "").toLowerCase() === "france" ? "FR" : "")).toUpperCase() === "FR";
  const fiscalReadiness = getCompanyFiscalReadiness(companyProfile);
  const requiredCompanyChecks = fiscalReadiness.requiredChecks;
  const optionalIssuanceChecks = fiscalReadiness.additionalChecks;
  const companyFiscalProfileComplete = fiscalReadiness.requiredComplete;
  const [dueDate, setDueDate] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const invoices = useQuery({ queryKey: ["business", "invoices"], queryFn: async () => {
    const { data, error } = await db.from("invoices").select("*").order("created_at", { ascending: false });
    if (error) throw error; return data ?? [];
  }});
  const acceptedQuotes = useQuery({ queryKey: ["business", "invoices", "accepted-quotes"], queryFn: async () => {
    const { data, error } = await db.from("quotes").select("id,reference,client_id,subject,currency,issue_date").eq("status", "accepte").order("created_at", { ascending: false });
    if (error) throw error; return data ?? [];
  }});
  const clients = useQuery({ queryKey: ["business", "invoices", "clients"], queryFn: async () => {
    const { data, error } = await db.from("clients").select("id,display_name,legal_name,billing_address,billing_postal_code,billing_city,phone,email");
    if (error) throw error; return data ?? [];
  }});
  const items = useQuery({ queryKey: ["business", "invoices", selectedId, "items"], enabled: !!selectedId, queryFn: async () => {
    const { data, error } = await db.from("invoice_items").select("*").eq("invoice_id", selectedId).order("position");
    if (error) throw error; return data ?? [];
  }});
  const sourceReport = useQuery({ queryKey: ["business", "invoices", selectedId, "validated-source-report"], enabled: !!selectedId, queryFn: async () => {
    const { data: invoice, error: invoiceError } = await db.from("invoices").select("source_quote_id").eq("id", selectedId).single();
    if (invoiceError) throw invoiceError;
    if (!invoice?.source_quote_id) return null;
    const { data: quote, error: quoteError } = await db.from("quotes").select("intervention_id").eq("id", invoice.source_quote_id).single();
    if (quoteError) throw quoteError;
    if (!quote?.intervention_id) return null;
    const { data, error } = await db.from("intervention_reports").select("reference,visit_date,findings,work_done,parts_used,recommendations,follow_up").eq("intervention_id", quote.intervention_id).eq("status", "valide").maybeSingle();
    if (error) throw error;
    return data;
  }});
  const issuePreview = useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!allowed) throw new Error("Accès réservé à l’administration et au secrétariat.");
      const { data, error } = await db.rpc("preview_customer_invoice_issue", { p_invoice_id: invoiceId });
      if (error) throw error;
      return data as { invoice_id: string; preparation_checks_passed: boolean; issuance_enabled: boolean; blockers: string[]; warnings: string[]; issuance_blockers: string[]; line_count: number; lines_without_vat_rate: number; message: string };
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Vérification impossible."),
  });
  const create = useMutation({ mutationFn: async (quoteId: string) => {
    if (!allowed) throw new Error("Accès réservé à l’administration et au secrétariat.");
    const { data, error } = await db.rpc("create_invoice_draft_from_quote", { _quote_id: quoteId, _due_date: dueDate || null });
    if (error) throw error; return data as string;
  }, onSuccess: async (id) => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["business", "invoices"] }), qc.invalidateQueries({ queryKey: ["business", "invoices", "accepted-quotes"] })]);
    setSelectedId(id); toast.success("Projet de facture créé à partir du devis accepté.");
  }, onError: (error) => toast.error(error instanceof Error ? error.message : "Création impossible.") });
  const clientMap = useMemo(() => new Map<string, ClientRow>((clients.data ?? []).map((c: ClientRow) => [c.id, c] as [string, ClientRow])), [clients.data]);
  const selected = (invoices.data ?? []).find((invoice: any) => invoice.id === selectedId);
  const selectedClient = selected ? clientMap.get(selected.client_id) : null;
  const total = (items.data ?? []).reduce((sum: any, item: any) => sum + Number(item.line_total_ht ?? 0), 0);
  const invoiceTaxComplete = (items.data ?? []).length > 0 && (items.data ?? []).every((item: any) => item.tax_rate != null && item.line_tax_amount != null && item.line_total_ttc != null);
  const totalVat = invoiceTaxComplete ? (items.data ?? []).reduce((sum: number, item: any) => sum + Number(item.line_tax_amount), 0) : null;
  const totalTtc = invoiceTaxComplete ? total + Number(totalVat) : null;
  const vatBreakdown: Array<{ rate: number; base: number; vat: number }> = invoiceTaxComplete ? (Object.values((items.data ?? []).reduce((groups: Record<string, { rate: number; base: number; vat: number }>, item: InvoiceItemRow) => {
    const rate = Number(item.tax_rate);
    const key = String(rate);
    const group = groups[key] ?? { rate, base: 0, vat: 0 };
    group.base += Number(item.line_total_ht ?? 0);
    group.vat += Number(item.line_tax_amount ?? 0);
    groups[key] = group;
    return groups;
  }, {})) as Array<{ rate: number; base: number; vat: number }>).sort((a, b) => a.rate - b.rate) : [];
  const partsMargin = (items.data ?? []).reduce((sum: any, item: any) => item.unit_cost_ht_snapshot == null ? sum : sum + (Number(item.unit_price)-Number(item.unit_cost_ht_snapshot))*Number(item.quantity)*(1-Number(item.discount_percent)/100), 0);
  const businessToday = new Intl.DateTimeFormat("sv-SE", { timeZone: getBusinessTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const horizon = new Date(businessToday + "T12:00:00");
  horizon.setDate(horizon.getDate() + 7);
  const horizonDate = new Intl.DateTimeFormat("sv-SE", { timeZone: getBusinessTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(horizon);
  const activeDrafts = (invoices.data ?? []).filter((invoice: any) => !invoice.archived_at && invoice.status === "brouillon");
  const draftDueOverdue = activeDrafts.filter((invoice: any) => !!invoice.due_date && invoice.due_date < businessToday);
  const draftDueSoon = activeDrafts.filter((invoice: any) => !!invoice.due_date && invoice.due_date >= businessToday && invoice.due_date <= horizonDate);
  const draftNoDueDate = activeDrafts.filter((invoice: any) => !invoice.due_date);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy">Factures</h1><p className="text-sm text-muted-foreground">Projets de factures issus des devis acceptés. Émission définitive désactivée.</p></div>
      <div className="flex flex-wrap items-center gap-2"><Badge variant="outline" className="border-amber-500 text-amber-800">Mode brouillon non fiscal</Badge><Button size="sm" variant="outline" onClick={() => setShowArchived(value => !value)}>{showArchived ? "Voir les projets actifs" : "Voir les archives"}</Button></div>
    </div>
    <div role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
      <strong>Important :</strong> ces documents sont des projets internes, pas des factures fiscales. Le numéro affiché est une référence interne. Aucune taxe, pénalité, transmission ou déclaration de paiement n’est présumée.
    </div>
    {allowed && <Card><CardContent className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-semibold">Dossier entreprise — contrôle préalable</h2><p className="text-sm text-muted-foreground">État des paramètres officiels enregistrés pour cette entreprise.</p></div>
        <Badge variant={companyProfileQuery.isPending ? "outline" : companyFiscalProfileComplete ? "default" : "secondary"}>{companyProfileQuery.isPending ? "Vérification…" : companyFiscalProfileComplete ? "Informations confirmées" : "À compléter"}</Badge>
      </div>
      {companyProfileQuery.isError ? <p role="alert" className="text-sm text-destructive">Impossible de lire le profil documentaire sécurisé. Vérifiez vos droits administrateur et réessayez.</p>
        : companyProfileQuery.isPending ? <p className="text-sm text-muted-foreground">Lecture du profil documentaire…</p>
        : !companyProfileQuery.data ? <p role="alert" className="text-sm text-amber-800">Aucun profil documentaire d’entreprise n’est disponible. Complétez les paramètres généraux avant de poursuivre.</p>
        : <>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Éléments requis pour confirmer l’identité et la fiscalité</p>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              {requiredCompanyChecks.map((item) => <li key={item.label} className="flex items-center gap-2">
                {item.complete ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />}
                <span>{item.label}</span><span className="ml-auto text-xs text-muted-foreground">{item.complete ? "Renseigné" : "Manquant"}</span>
              </li>)}
            </ul>
          </div>
          <div className="border-t pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Autres éléments à vérifier avant toute émission</p>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              {optionalIssuanceChecks.map((item) => <li key={item.label} className="flex items-center gap-2">
                {item.complete ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />}
                <span>{item.label}</span><span className="ml-auto text-xs text-muted-foreground">{item.complete ? "Renseigné" : "À vérifier"}</span>
              </li>)}
            </ul>
          </div>
          <p className="text-xs text-muted-foreground">Les champs facultatifs ou dépendants de la forme juridique doivent être vérifiés selon les justificatifs et les règles applicables. Ce contrôle technique ne constitue pas une validation juridique ou fiscale.</p>
        </>}
      <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        <strong>Émission toujours désactivée.</strong> Même si le dossier est complet, cette version ne crée que des projets internes. L’émission fiscale nécessitera un workflow dédié, des mentions validées, une numérotation réglementaire et un journal d’audit.
      </div>
    </CardContent></Card>}
    {allowed && !showArchived && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Suivi des projets de factures">
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Projets brouillons actifs</p><p className="mt-1 text-2xl font-bold">{invoices.isPending ? "…" : activeDrafts.length}</p><p className="text-xs text-muted-foreground">Documents internes non émis</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Échéance indicative dépassée</p><p className="mt-1 text-2xl font-bold">{invoices.isPending ? "…" : draftDueOverdue.length}</p><p className="text-xs text-muted-foreground">Projets à revoir, pas des impayés</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Échéance dans les 7 jours</p><p className="mt-1 text-2xl font-bold">{invoices.isPending ? "…" : draftDueSoon.length}</p><p className="text-xs text-muted-foreground">Date prévue au niveau du projet</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Sans échéance renseignée</p><p className="mt-1 text-2xl font-bold">{invoices.isPending ? "…" : draftNoDueDate.length}</p><p className="text-xs text-muted-foreground">À compléter si nécessaire</p></CardContent></Card>
    </section>}
    {allowed && <Card><CardContent className="space-y-3 p-5">
      <div><h2 className="font-semibold">Créer un projet depuis un devis accepté</h2><p className="text-sm text-muted-foreground">Les lignes, quantités, prix, remises, taux de taxe renseignés et devise sont copiés en une seule opération.</p></div>
      <div className="max-w-xs space-y-1"><label className="text-sm font-medium" htmlFor="invoice-due-date">Échéance souhaitée (facultatif)</label><Input id="invoice-due-date" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></div>
      {acceptedQuotes.isPending ? <p className="text-sm text-muted-foreground">Chargement des devis acceptés…</p> : acceptedQuotes.isError ? <p className="text-sm text-destructive">Impossible de charger les devis : {acceptedQuotes.error.message}</p> : (acceptedQuotes.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Aucun devis accepté disponible pour le moment.</p> :
        <div className="divide-y rounded-md border">{(acceptedQuotes.data ?? []).map((quote: any) => {
          const alreadyInvoiced = (invoices.data ?? []).some((invoice: any) => invoice.source_quote_id === quote.id);
          const client = clientMap.get(quote.client_id);
          return <div key={quote.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0"><p className="font-medium">{quote.reference} · {quote.subject}</p><p className="text-sm text-muted-foreground">{client?.display_name ?? "Client"} · {quote.currency}</p></div>
            <Button size="sm" variant={alreadyInvoiced ? "outline" : "default"} disabled={alreadyInvoiced || create.isPending || invoices.isPending || !allowed} onClick={() => create.mutate(quote.id)}>
              <FilePlus2 className="mr-2 h-4 w-4"/>{alreadyInvoiced ? "Projet déjà créé" : "Créer le projet"}
            </Button>
          </div>;
        })}</div>}
    </CardContent></Card>}
    <Card><CardContent className="p-0">
      <div className="border-b p-4"><h2 className="font-semibold">Projets de factures</h2><p className="text-sm text-muted-foreground">{invoices.data?.length ?? 0} document(s) interne(s)</p></div>
      {invoices.isPending ? <p className="p-8 text-center text-muted-foreground">Chargement…</p> : invoices.isError ? <div className="space-y-3 p-8 text-center"><p>Erreur : {invoices.error.message}</p><Button variant="outline" onClick={() => void invoices.refetch()}>Réessayer</Button></div> : (invoices.data ?? []).filter((invoice: any) => Boolean(invoice.archived_at) === showArchived).length === 0 ? <p className="p-8 text-center text-muted-foreground">{showArchived ? "Aucun projet de facture archivé." : "Aucun projet de facture actif."}</p> :
        <div className="divide-y">{(invoices.data ?? []).filter((invoice: any) => Boolean(invoice.archived_at) === showArchived).map((invoice: any) => {
          const client = clientMap.get(invoice.client_id);
          return <button type="button" key={invoice.id} onClick={() => setSelectedId(invoice.id)} className={"flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/50 " + (selectedId === invoice.id ? "bg-muted" : "")}>
            <span className="min-w-0"><span className="block font-semibold">{invoice.internal_reference} · {invoice.subject}{invoice.archived_at ? " · Archivé" : ""} · Brouillon interne</span><span className="block truncate text-sm text-muted-foreground">{client?.display_name ?? "Client"} · créé le {dateLabel(invoice.issue_date)} · {invoice.currency} · {invoice.due_date ? "Échéance indicative : " + dateLabel(invoice.due_date) : "Sans échéance"}</span></span><ChevronRight className="h-4 w-4 shrink-0"/>
          </button>;
        })}</div>}
    </CardContent></Card>
    {selected && <Card id="invoice-print-area" className="print-sheet"><CardContent className="space-y-5 p-5">
      <CommercialDocumentHistory kind="invoice" documentId={selected.id} archivedAt={selected.archived_at ?? null} canManage={allowed}/>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><Button variant="ghost" onClick={() => setSelectedId(null)}><ArrowLeft className="mr-2 h-4 w-4"/>Fermer le document</Button><Button variant="outline" disabled={exportingPdf} onClick={async () => { setExportingPdf(true); try { await downloadCommercialPdf("invoice", selected.id); toast.success("PDF du projet de facture téléchargé."); } catch (error) { toast.error(error instanceof Error ? error.message : "Export PDF impossible."); } finally { setExportingPdf(false); } }}><Printer className="mr-2 h-4 w-4"/>{exportingPdf ? "Génération du PDF…" : "Télécharger le PDF"}</Button><Button variant="outline" disabled={issuePreview.isPending || !allowed} onClick={() => issuePreview.mutate(selected.id)}>{issuePreview.isPending ? "Vérification…" : "Vérifier la préparation"}</Button><Button variant="ghost" onClick={() => window.print()}>Aperçu / imprimer</Button></div>
      <div className="hidden print:block"><CompanyHeader docTitle="Projet de facture" number={selected.internal_reference} lines={[["Date du projet",dateLabel(selected.issue_date)],["Échéance",selected.due_date?dateLabel(selected.due_date):"Non définie"],["Statut","Brouillon interne"]]}/></div>
      <div className="border-2 border-amber-500 p-3 text-center text-sm font-bold uppercase tracking-wide text-amber-800">Projet de facture — brouillon non fiscal</div>
      {issuePreview.data?.invoice_id === selected.id && <div role="status" className="space-y-2 rounded-lg border p-3 text-sm">
        <p className="font-semibold">{issuePreview.data!.preparation_checks_passed ? "Contrôles de préparation renseignés" : "Préparation incomplète"}</p>
        {issuePreview.data!.blockers.length > 0 && <div><p className="font-medium text-amber-800">Points bloquants :</p><ul className="list-disc pl-5">{issuePreview.data!.blockers.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
        {issuePreview.data!.warnings.length > 0 && <div><p className="font-medium">À vérifier :</p><ul className="list-disc pl-5">{issuePreview.data!.warnings.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
        <div><p className="font-medium text-amber-800">Émission désactivée dans cette version :</p><ul className="list-disc pl-5">{issuePreview.data!.issuance_blockers.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
        <p className="text-xs text-muted-foreground">{issuePreview.data!.message}</p>
      </div>}
      
      <div className="rounded border p-3"><p className="text-xs uppercase text-muted-foreground">Client</p><p className="font-semibold">{selectedClient?.legal_name || selectedClient?.display_name || "Client"}</p><p>{selectedClient?.billing_address ?? ""}</p><p>{[selectedClient?.billing_postal_code, selectedClient?.billing_city].filter(Boolean).join(" ")}</p><p className="text-sm">{selectedClient?.phone ?? ""} {selectedClient?.email ?? ""}</p></div>
      <div><p className="text-xs uppercase text-muted-foreground">Objet</p><p className="font-semibold">{selected.subject}</p>{selected.description && <p className="whitespace-pre-wrap text-sm">{selected.description}</p>}</div>
      {sourceReport.data && <div className="space-y-2 rounded-lg border p-3"><h3 className="text-sm font-semibold">Rapport d’intervention associé</h3><p className="text-xs text-muted-foreground">{sourceReport.data.reference} · Visite du {dateLabel(sourceReport.data.visit_date)}</p><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase text-muted-foreground">Diagnostic</p><p className="whitespace-pre-wrap text-sm">{sourceReport.data.findings}</p></div><div><p className="text-xs font-semibold uppercase text-muted-foreground">Travaux réalisés</p><p className="whitespace-pre-wrap text-sm">{sourceReport.data.work_done}</p></div></div>{sourceReport.data.parts_used && <p className="text-sm"><strong>Pièces utilisées :</strong> {sourceReport.data.parts_used}</p>}{sourceReport.data.recommendations && <p className="text-sm"><strong>Recommandations :</strong> {sourceReport.data.recommendations}</p>}{sourceReport.data.follow_up && <p className="text-xs text-muted-foreground">Suite à donner : {sourceReport.data.follow_up}</p>}<p className="text-xs text-muted-foreground">Référence de traçabilité issue du rapport validé ; ce rappel ne modifie pas les lignes chiffrées du devis.</p></div>}
      {items.isPending ? <p>Chargement des lignes…</p> : items.isError ? <p className="text-destructive">Impossible de charger les lignes : {items.error.message}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left"><th className="p-2">Désignation</th><th className="p-2 text-right">Qté</th><th className="p-2">Unité</th><th className="p-2 text-right">Prix unitaire</th><th className="p-2 text-right">Remise</th><th className="p-2 text-right">Total HT indicatif</th><th className="p-2 text-right">Taxe</th><th className="p-2 text-right">Total TTC indicatif</th><th className="p-2 text-right print:hidden">Marge HT interne</th></tr></thead><tbody>{(items.data ?? []).map((item: any) => <tr key={item.id} className="border-b"><td className="p-2">{item.description}</td><td className="p-2 text-right">{item.quantity}</td><td className="p-2">{item.unit}</td><td className="p-2 text-right">{money(Number(item.unit_price), selected.currency)}</td><td className="p-2 text-right">{item.discount_percent}%</td><td className="p-2 text-right">{money(Number(item.line_total_ht), selected.currency)}</td><td className="p-2 text-right">{item.tax_rate == null ? "À définir" : `${Number(item.tax_rate)}% · ${money(Number(item.line_tax_amount), selected.currency)}`}</td><td className="p-2 text-right">{item.line_total_ttc == null ? "Non calculé" : money(Number(item.line_total_ttc), selected.currency)}</td><td className="p-2 text-right print:hidden">{item.unit_cost_ht_snapshot == null ? "—" : money((Number(item.unit_price)-Number(item.unit_cost_ht_snapshot))*Number(item.quantity)*(1-Number(item.discount_percent)/100), selected.currency)}</td></tr>)}</tbody></table></div>}
      <div className="ml-auto max-w-xs border-t pt-3 text-right"><p className="text-sm text-muted-foreground">Total indicatif hors taxes</p><p className="text-xl font-bold">{money(total, selected.currency)}</p>{invoiceTaxComplete ? <><p className="text-sm text-muted-foreground">Détail des taxes par taux (base HT · taxe)</p>{vatBreakdown.map((group) => <p key={group.rate} className="text-xs">{group.rate}% : {money(group.base, selected.currency)} · {money(group.vat, selected.currency)}</p>)}<p className="text-sm text-muted-foreground">Total taxes</p><p className="font-semibold">{money(Number(totalVat), selected.currency)}</p><p className="text-sm text-muted-foreground">Total TTC indicatif</p><p className="text-xl font-bold">{money(Number(totalTtc), selected.currency)}</p></> : <p className="text-xs text-amber-700">Taxe non calculable : au moins une ligne ne comporte pas de taux confirmé. Aucun taux n’est supposé.</p>}<p className="text-sm print:hidden">Marge brute estimée sur pièces : <strong>{money(partsMargin, selected.currency)}</strong></p></div>
      <p className="text-xs text-muted-foreground">Ce document est un projet interne non émis. Il ne constitue pas une facture fiscale et ne prouve aucun paiement. L’adresse du siège, la forme juridique, le capital social, les paramètres fiscaux et les mentions de paiement doivent être complétés et validés avant toute émission.</p>
      <footer className="hidden border-t pt-3 text-[10px] text-muted-foreground print:block">{[companyProfile["company_name"], companyProfile["siren"] ? "SIREN " + companyProfile["siren"] : "", companyProfile["siret"] ? "SIRET " + companyProfile["siret"] : "", companyProfile["vat_number"] ? "TVA intracommunautaire " + companyProfile["vat_number"] : "", companyProfile["activity_code"] ? "Code NAF " + companyProfile["activity_code"] : "", companyProfile["legal_mentions"]].filter(Boolean).join(" · ")}<br/>Référence interne uniquement — aucune émission fiscale ni preuve de paiement.</footer>
    </CardContent></Card>}
  </div>;
}
