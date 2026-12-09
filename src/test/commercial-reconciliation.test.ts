import { describe, expect, it } from "vitest";
import { getCommercialReconciliation } from "@/lib/commercial-reconciliation";

const quote = {
  id: "q-1",
  status: "accepte",
  client_id: "c-1",
  intervention_id: "i-1",
  source_intervention_report_id: "r-1",
  currency: "EUR",
  archived_at: null,
};
const invoice = {
  source_quote_id: "q-1",
  client_id: "c-1",
  currency: "EUR",
  status: "brouillon",
  archived_at: null,
};
const intervention = { id: "i-1", completed_at: "2026-12-09T10:00:00Z" };
const report = { id: "r-1", intervention_id: "i-1", status: "valide" };

describe("commercial reconciliation", () => {
  it("returns no alerts for a coherent linked workflow", () => {
    const result = getCommercialReconciliation({
      quotes: [quote],
      invoices: [invoice],
      interventions: [intervention],
      reports: [report],
    });
    expect(result.acceptedQuotes).toHaveLength(1);
    expect(result.activeDrafts).toHaveLength(1);
    expect(result.checks.every((check) => check.count === 0)).toBe(true);
  });

  it("detects missing operational and commercial links", () => {
    const result = getCommercialReconciliation({
      quotes: [{ ...quote, intervention_id: null, source_intervention_report_id: null }],
      invoices: [],
      interventions: [intervention],
      reports: [{ ...report, status: "valide" }],
    });
    const counts = Object.fromEntries(result.checks.map((check) => [check.key, check.count]));
    expect(counts.completed_without_validated_report).toBe(0);
    expect(counts.validated_report_without_quote).toBe(1);
    expect(counts.accepted_without_intervention).toBe(1);
    expect(counts.accepted_without_invoice).toBe(1);
  });

  it("keeps archived quotes for invoice source integrity but excludes them from active totals", () => {
    const archivedQuote = { ...quote, archived_at: "2026-12-01T00:00:00Z" };
    const result = getCommercialReconciliation({
      quotes: [archivedQuote],
      invoices: [{ ...invoice, client_id: "c-other" }],
      interventions: [],
      reports: [],
    });
    expect(result.activeQuotes).toHaveLength(0);
    expect(result.checks.find((check) => check.key === "invoice_client_or_currency_mismatch")?.count).toBe(1);
    expect(result.checks.find((check) => check.key === "invoice_without_source_quote")?.count).toBe(0);
  });

  it("flags archived invoice drafts separately and does not call them active drafts", () => {
    const result = getCommercialReconciliation({
      quotes: [quote],
      invoices: [{ ...invoice, archived_at: "2026-12-01T00:00:00Z" }],
      interventions: [],
      reports: [],
    });
    expect(result.activeDrafts).toHaveLength(0);
    expect(result.checks.find((check) => check.key === "accepted_with_archived_invoice")?.count).toBe(1);
    expect(result.checks.find((check) => check.key === "accepted_without_invoice")?.count).toBe(0);
  });

  it("does not flag an intervention before it has a completion timestamp", () => {
    const result = getCommercialReconciliation({
      quotes: [],
      invoices: [],
      interventions: [{ id: "i-open", completed_at: null }],
      reports: [],
    });
    expect(result.checks.find((check) => check.key === "completed_without_validated_report")?.count).toBe(0);
  });

  it("flags completed interventions that have no validated report", () => {
    const result = getCommercialReconciliation({
      quotes: [],
      invoices: [],
      interventions: [intervention],
      reports: [{ ...report, status: "soumis" }],
    });
    expect(result.checks.find((check) => check.key === "completed_without_validated_report")?.count).toBe(1);
  });

  it("identifies invoices whose source quote cannot be found", () => {
    const result = getCommercialReconciliation({
      quotes: [],
      invoices: [{ ...invoice, source_quote_id: "missing-quote" }],
      interventions: [],
      reports: [],
    });
    expect(result.checks.find((check) => check.key === "invoice_without_source_quote")?.count).toBe(1);
  });

  it("reports an empty dataset explicitly", () => {
    const result = getCommercialReconciliation({
      quotes: [],
      invoices: [],
      interventions: [],
      reports: [],
    });
    expect(result.hasBusinessData).toBe(false);
    expect(result.checks.every((check) => check.count === 0)).toBe(true);
  });

});
