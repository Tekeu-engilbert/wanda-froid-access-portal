export type ReconciliationQuote = {
  id: string;
  status: string;
  client_id: string;
  intervention_id: string | null;
  source_intervention_report_id: string | null;
  currency: string;
  archived_at: string | null;
};

export type ReconciliationInvoice = {
  source_quote_id: string;
  client_id: string;
  currency: string;
  status: string;
  archived_at: string | null;
};

export type ReconciliationIntervention = {
  id: string;
  completed_at: string | null;
};

export type ReconciliationReport = {
  id: string;
  intervention_id: string;
  status: string;
};

export type ReconciliationCheck = {
  key: string;
  label: string;
  count: number;
};

export function getCommercialReconciliation<Q extends ReconciliationQuote, I extends ReconciliationInvoice>(input: {
  quotes: Q[];
  invoices: I[];
  interventions: ReconciliationIntervention[];
  reports: ReconciliationReport[];
}) {
  const { quotes, invoices, interventions, reports } = input;
  const activeQuotes = quotes.filter((quote) => !quote.archived_at);
  const acceptedQuotes = activeQuotes.filter((quote) => quote.status === "accepte");
  const activeDrafts = invoices.filter((invoice) => invoice.status === "brouillon" && !invoice.archived_at);
  const completedInterventions = interventions.filter((intervention) => intervention.completed_at !== null);
  const validatedReportsByIntervention = new Set(
    reports.filter((report) => report.status === "valide").map((report) => report.intervention_id),
  );
  const quotesByReport = new Set(
    quotes.map((quote) => quote.source_intervention_report_id).filter((id): id is string => Boolean(id)),
  );
  const invoiceByQuote = new Map(invoices.map((invoice) => [invoice.source_quote_id, invoice]));
  const acceptedWithoutInvoice = acceptedQuotes.filter((quote) => !invoiceByQuote.has(quote.id));
  const acceptedWithArchivedInvoice = acceptedQuotes.filter((quote) => Boolean(invoiceByQuote.get(quote.id)?.archived_at));
  const invoiceWithoutSourceQuote = invoices.filter((invoice) => !quotes.some((quote) => quote.id === invoice.source_quote_id));
  const invoiceMismatches = invoices.filter((invoice) => {
    const quote = quotes.find((candidate) => candidate.id === invoice.source_quote_id);
    return quote && (quote.client_id !== invoice.client_id || quote.currency !== invoice.currency);
  });

  const checks: ReconciliationCheck[] = [
    { key: "completed_without_validated_report", label: "Interventions terminées sans rapport validé", count: completedInterventions.filter((intervention) => !validatedReportsByIntervention.has(intervention.id)).length },
    { key: "validated_report_without_quote", label: "Rapports validés sans devis associé", count: reports.filter((report) => report.status === "valide" && !quotesByReport.has(report.id)).length },
    { key: "accepted_without_intervention", label: "Devis acceptés sans intervention liée", count: acceptedQuotes.filter((quote) => !quote.intervention_id).length },
    { key: "accepted_without_invoice", label: "Devis acceptés sans projet de facture", count: acceptedWithoutInvoice.length },
    { key: "accepted_with_archived_invoice", label: "Devis liés à un projet de facture archivé", count: acceptedWithArchivedInvoice.length },
    { key: "invoice_without_source_quote", label: "Factures sans devis source retrouvé", count: invoiceWithoutSourceQuote.length },
    { key: "invoice_client_or_currency_mismatch", label: "Factures avec client ou devise différents du devis", count: invoiceMismatches.length },
  ];

  return {
    activeQuotes,
    acceptedQuotes,
    activeDrafts,
    completedInterventions,
    invoiceByQuote,
    checks,
    hasBusinessData: quotes.length + invoices.length + interventions.length + reports.length > 0,
  };
}
