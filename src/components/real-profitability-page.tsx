import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, TrendingUp, Package, Users, Wrench, AlertCircle, Download, FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { OperationalCostSettings } from "@/components/operational-cost-settings";
import { CommercialReconciliationPanel } from "@/components/commercial-reconciliation-panel";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

type QuoteRow = { id: string; reference: string; client_id: string; intervention_id: string | null; subject: string; issue_date: string; currency: string };
type InterventionRow = { id: string; reference: string; client_id: string; assigned_technician_id: string | null; status: string };
type UsageRow = { intervention_id: string; total_cost_ht: number | null; currency: string; status: string };
type ClientRow = { id: string; display_name: string };
type ProfileRow = { id: string; prenom: string | null; nom: string | null };
type ReportRow = { intervention_id: string; visit_date: string; arrival_time: string | null; departure_time: string | null; break_minutes: number; overtime_minutes: number; billable_minutes: number | null; status: string };
type RateRow = { technician_id: string; hourly_cost_ht: number; currency: string; effective_from: string; effective_to: string | null };
type OvertimePremiumRow = { technician_id: string; premium_percent: number; effective_from: string; effective_to: string | null };
type OperationalCostRow = { intervention_id: string; travel_minutes: number; travel_cost_ht: number; other_cost_ht: number; currency: string };
type WeeklyInterventionDetail = { interventionId: string; reference: string; visitDate: string; arrivalTime: string; departureTime: string; grossMinutes: number; breakMinutes: number; netMinutes: number; overtimeMinutes: number; billableMinutes: number; laborCost: number | null; overtimePremiumCost: number | null };
type WeeklyTechnicianSummary = { key: string; technicianId: string; technician: string; weekStart: string; grossMinutes: number; breakMinutes: number; netMinutes: number; overtimeMinutes: number; billableMinutes: number; laborCost: number; overtimePremiumCost: number; unconfiguredOvertimePremiumReports: number; details: WeeklyInterventionDetail[] };
type QuoteItemRow = { quote_id: string; line_total_ht: number | null; quantity: number; unit_price: number; discount_percent: number; unit_cost_ht_snapshot: number | null };
type Dataset = { currency: string; quotes: QuoteRow[]; items: QuoteItemRow[]; interventions: InterventionRow[]; usages: UsageRow[]; clients: ClientRow[]; profiles: ProfileRow[]; reports: ReportRow[]; rates: RateRow[]; overtimePremiums: OvertimePremiumRow[]; operationalCosts: OperationalCostRow[] };

const money = (value: number, currency: string) => {
  try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value)} ${currency}`; }
};
const number = (value: unknown) => Number(value ?? 0) || 0;

type PagedQuery<T> = {
  range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>;
};

async function fetchAllRows<T>(queryFactory: () => PagedQuery<T>): Promise<T[]> {
  const pageSize = 500;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryFactory().range(from, from + pageSize - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export function RealProfitabilityPage() {
  useCompanyTimezone();
  const [data, setData] = useState<Dataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [weeklyTechnicianFilter, setWeeklyTechnicianFilter] = useState("all");
  const [weeklyFromFilter, setWeeklyFromFilter] = useState("");
  const [weeklyToFilter, setWeeklyToFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [quotes, items, interventions, usages, clients, profiles, reports, rates, overtimePremiums, operationalCosts, companySettings] = await Promise.all([
      fetchAllRows<QuoteRow>(() => supabase.from("quotes").select("id,reference,client_id,intervention_id,subject,issue_date,currency").eq("status", "accepte").is("archived_at", null).order("issue_date", { ascending: false })),
      fetchAllRows<QuoteItemRow>(() => supabase.from("quote_items").select("quote_id,line_total_ht,quantity,unit_price,discount_percent,unit_cost_ht_snapshot")),
      fetchAllRows<InterventionRow>(() => supabase.from("interventions").select("id,reference,client_id,assigned_technician_id,status")),
      fetchAllRows<UsageRow>(() => supabase.from("intervention_part_usages").select("intervention_id,total_cost_ht,currency,status").eq("status", "active")),
      fetchAllRows<ClientRow>(() => supabase.from("clients").select("id,display_name")),
      fetchAllRows<ProfileRow>(() => supabase.from("profiles").select("id,prenom,nom")),
      fetchAllRows<ReportRow>(() => supabase.from("intervention_reports").select("intervention_id,visit_date,arrival_time,departure_time,break_minutes,overtime_minutes,billable_minutes,status").eq("status","valide")),
      fetchAllRows<RateRow>(() => supabase.from("technician_cost_rate_history").select("technician_id,hourly_cost_ht,currency,effective_from,effective_to")),
      fetchAllRows<OvertimePremiumRow>(() => supabase.from("technician_overtime_premium_history").select("technician_id,premium_percent,effective_from,effective_to")),
      fetchAllRows<OperationalCostRow>(() => supabase.from("intervention_operational_costs").select("intervention_id,travel_minutes,travel_cost_ht,other_cost_ht,currency")),
      supabase.from("company_settings").select("currency").eq("id", 1).maybeSingle(),
    ]);
    const failed = [quotes, items, interventions, usages, clients, profiles, reports, rates, overtimePremiums, operationalCosts, companySettings].find((r) => r.error);
    if (failed?.error) { setData(null); setError("Impossible de charger les indicateurs. Vérifiez que votre compte administrateur est actif, puis réessayez."); }
    else setData({ currency: companySettings.data?.currency?.toUpperCase() ?? "", quotes: quotes.data ?? [], items: items.data ?? [], interventions: interventions.data ?? [], usages: usages.data ?? [], clients: clients.data ?? [], profiles: profiles.data ?? [], reports: reports.data ?? [], rates: rates.data ?? [], overtimePremiums: overtimePremiums.data ?? [], operationalCosts: operationalCosts.data ?? [] });
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const exportWeeklyCsv = () => {
    const rows = filteredWeeklyRows;
    if (!rows.length) return;
    const headers = ["Type de ligne", "Semaine (lundi)", "Date intervention", "Technicien", "Intervention", "Arrivée", "Départ", "Présence (heures)", "Pauses (heures)", "Travail net (heures)", "Heures supplémentaires (heures)", "Temps facturable (heures)", `Coût normal (${currency})`, `Majoration HS (${currency})`];
    const decimal = (minutes: number) => (minutes / 60).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
    const quote = (value: string | number) => `"${String(value).replaceAll('"','""')}"`;
    const csvRows = rows.flatMap((r) => [
      ["Récapitulatif", r.weekStart, "", r.technician, "", "", "", decimal(r.grossMinutes), decimal(r.breakMinutes), decimal(r.netMinutes), decimal(r.overtimeMinutes), decimal(r.billableMinutes), r.laborCost.toFixed(2).replace(".", ","), r.overtimePremiumCost.toFixed(2).replace(".", ",")],
      ...r.details.map((d) => ["Intervention", r.weekStart, d.visitDate, r.technician, d.reference, d.arrivalTime, d.departureTime, decimal(d.grossMinutes), decimal(d.breakMinutes), decimal(d.netMinutes), decimal(d.overtimeMinutes), decimal(d.billableMinutes), d.laborCost == null ? "" : d.laborCost.toFixed(2).replace(".", ","), d.overtimePremiumCost == null ? "" : d.overtimePremiumCost.toFixed(2).replace(".", ",")]),
    ]);
    const csv = [headers, ...csvRows].map((row) => row.map(quote).join(";")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const businessDate = new Intl.DateTimeFormat("sv-SE", { timeZone: getBusinessTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    link.download = `releves-hebdomadaires-${businessDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportWeeklyPdf = () => {
    const rows = report?.weeklyRows ?? [];
    if (!rows.length) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) { setError("Autorisez les fenêtres contextuelles pour imprimer le relevé PDF."); return; }
    printWindow.opener = null;
    const escapeHtml = (value: string) => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
    const hours = (minutes: number) => `${(minutes / 60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h`;
    const body = rows.map((r) => `<tr class="summary"><td>${escapeHtml(new Date(r.weekStart+"T12:00:00").toLocaleDateString("fr-FR",{timeZone:getBusinessTimeZone()}))}</td><td>${escapeHtml(r.technician)}</td><td colspan="2">TOTAL SEMAINE</td><td>${hours(r.grossMinutes)}</td><td>${hours(r.breakMinutes)}</td><td>${hours(r.netMinutes)}</td><td>${hours(r.overtimeMinutes)}</td><td>${hours(r.billableMinutes)}</td><td>${money(r.laborCost,currency)}</td><td>${money(r.overtimePremiumCost,currency)}</td></tr>${r.details.map((d) => `<tr><td>${escapeHtml(new Date(d.visitDate+"T12:00:00").toLocaleDateString("fr-FR",{timeZone:getBusinessTimeZone()}))}</td><td>${escapeHtml(r.technician)}</td><td>${escapeHtml(d.reference)}</td><td>${escapeHtml(d.arrivalTime.slice(0,5))}–${escapeHtml(d.departureTime.slice(0,5))}</td><td>${hours(d.grossMinutes)}</td><td>${hours(d.breakMinutes)}</td><td>${hours(d.netMinutes)}</td><td>${hours(d.overtimeMinutes)}</td><td>${hours(d.billableMinutes)}</td><td>${d.laborCost == null ? "—" : money(d.laborCost,currency)}</td><td>${d.overtimePremiumCost == null ? "—" : money(d.overtimePremiumCost,currency)}</td></tr>`).join("")}`).join("");
    printWindow.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Relevés hebdomadaires</title><style>
      body{font:12px Arial,sans-serif;color:#172033;margin:24px}h1{font-size:20px;margin:0 0 6px}p{color:#596579;margin:0 0 18px}.meta{font-size:10px;margin-bottom:14px}table{width:100%;border-collapse:collapse;font-size:8px}th,td{border:1px solid #cbd2dc;padding:6px 4px;text-align:right}th{background:#edf1f6;text-align:center}td:nth-child(1),td:nth-child(2),td:nth-child(3){text-align:left}.summary{font-weight:bold;background:#edf1f6}tr{page-break-inside:avoid}.note{margin-top:18px;font-size:10px;line-height:1.5}@media print{body{margin:12mm}button{display:none}}
    </style></head><body><h1>Relevés hebdomadaires</h1><p>Temps déclaré dans les rapports d’intervention validés</p><div class="meta">Édité le ${new Date().toLocaleDateString("fr-FR",{timeZone:getBusinessTimeZone()})} · Regroupement du lundi au dimanche · Fuseau de référence : ${getBusinessTimeZone()}</div><table><thead><tr><th>Date</th><th>Technicien</th><th>Intervention / période</th><th>Horaires</th><th>Présence</th><th>Pauses</th><th>Travail net</th><th>Heures sup.</th><th>Facturable</th><th>Coût normal</th><th>Majoration HS</th></tr></thead><tbody>${body}</tbody></table><p class="note">Document de suivi interne, non assimilable à un bulletin de paie ni à un décompte légal des heures supplémentaires. Les heures supplémentaires sont reprises telles qu'elles ont été déclarées dans les rapports validés. Les coûts sont estimatifs et dépendent des taux internes configurés.</p><script>window.onload=()=>window.print();</script></body></html>`);
    printWindow.document.close();
    printWindow.focus();
  };

  const currency = data?.currency || "NON CONFIGURÉ";
  const currencyConfigured = Boolean(data?.currency);

  const report = useMemo(() => {
    if (!data) return null;
    const currency = data.currency || "NON CONFIGURÉ";
    const clientNames = new Map(data.clients.map((c) => [c.id, c.display_name]));
    const profileNames = new Map(data.profiles.map((p) => [p.id, [p.prenom, p.nom].filter(Boolean).join(" ") || "Technicien sans nom"]));
    const interventions = new Map(data.interventions.map((i) => [i.id, i]));
    const quoteAmounts = new Map<string, number>();
    const quoteForecastCosts = new Map<string, { cost: number; missingSnapshots: number; itemCount: number }>();
    const totalsByCurrency = new Map<string, number>();
    for (const item of data.items) {
      quoteAmounts.set(item.quote_id, (quoteAmounts.get(item.quote_id) ?? 0) + (item.line_total_ht == null ? number(item.quantity) * number(item.unit_price) * (1 - number(item.discount_percent) / 100) : number(item.line_total_ht)));
      const forecast = quoteForecastCosts.get(item.quote_id) ?? { cost: 0, missingSnapshots: 0, itemCount: 0 };
      forecast.itemCount += 1;
      if (item.unit_cost_ht_snapshot == null) forecast.missingSnapshots += 1;
      else forecast.cost += number(item.quantity) * number(item.unit_cost_ht_snapshot);
      quoteForecastCosts.set(item.quote_id, forecast);
    }
    const costsByIntervention = new Map<string, number>();
    const incompatibleCostsByIntervention = new Set<string>();
    const laborByIntervention = new Map<string, number>();
    const overtimePremiumByIntervention = new Map<string, number>();
    const weeklySummary = new Map<string, WeeklyTechnicianSummary>();
    const laborCoverageByIntervention = new Map<string, { reports: number; unpriced: number }>();
    const unconfiguredOvertimePremiumByIntervention = new Map<string, number>();
    const rateHistoryByTechnician = new Map<string, RateRow[]>();
    const overtimeHistoryByTechnician = new Map<string, OvertimePremiumRow[]>();
    for (const rate of data.rates) rateHistoryByTechnician.set(rate.technician_id, [...(rateHistoryByTechnician.get(rate.technician_id) ?? []), rate]);
    for (const rate of data.overtimePremiums) overtimeHistoryByTechnician.set(rate.technician_id, [...(overtimeHistoryByTechnician.get(rate.technician_id) ?? []), rate]);
    const travelByIntervention = new Map(data.operationalCosts.filter((r) => r.currency === currency).map((r) => [r.intervention_id, number(r.travel_cost_ht)]));
    const otherByIntervention = new Map(data.operationalCosts.filter((r) => r.currency === currency).map((r) => [r.intervention_id, number(r.other_cost_ht)]));
    for (const cost of data.operationalCosts) if (cost.currency !== currency) incompatibleCostsByIntervention.add(cost.intervention_id);
    let totalLaborCost = 0;
    let totalOvertimePremiumCost = 0;
    let totalOvertimeMinutes = 0;
    let totalBillableMinutes = 0;
    let totalTravelCost = 0;
    let totalOtherCost = 0;
    const costsByClient = new Map<string, number>();
    let totalPartsCost = 0;
    for (const usage of data.usages) {
      const cost = number(usage.total_cost_ht);
      if (usage.currency !== currency) { incompatibleCostsByIntervention.add(usage.intervention_id); continue; }
      totalPartsCost += cost;
      costsByIntervention.set(usage.intervention_id, (costsByIntervention.get(usage.intervention_id) ?? 0) + cost);
      const intervention = interventions.get(usage.intervention_id);
    }
    for (const report of data.reports) {
      const coverage = laborCoverageByIntervention.get(report.intervention_id) ?? { reports: 0, unpriced: 0 };
      coverage.reports += 1;
      laborCoverageByIntervention.set(report.intervention_id, coverage);
      if (!report.arrival_time || !report.departure_time) { coverage.unpriced += 1; continue; }
      const toMinutes = (value: string) => { const [h,m,s] = value.split(":").map(Number) as [number, number, number]; return h * 60 + m + (s || 0) / 60; };
      const grossDuration = toMinutes(report.departure_time) - toMinutes(report.arrival_time);
      const breakMinutes = Math.max(0, number(report.break_minutes));
      const duration = grossDuration - breakMinutes;
      if (duration <= 0 || breakMinutes > grossDuration) { coverage.unpriced += 1; continue; }
      totalOvertimeMinutes += Math.min(duration, Math.max(0, number(report.overtime_minutes)));
      totalBillableMinutes += report.billable_minutes == null ? duration : Math.min(duration, Math.max(0, number(report.billable_minutes)));
      const technicianId = interventions.get(report.intervention_id)?.assigned_technician_id;
      if (!technicianId) { coverage.unpriced += 1; continue; }
      const [year, month, day] = report.visit_date.split("-").map(Number) as [number, number, number];
      const visitDay = new Date(Date.UTC(year, month - 1, day));
      const weekday = visitDay.getUTCDay() || 7;
      visitDay.setUTCDate(visitDay.getUTCDate() - weekday + 1);
      const weekStart = visitDay.toISOString().slice(0, 10);
      const weeklyKey = `${technicianId}:${weekStart}`;
      const weekly = weeklySummary.get(weeklyKey) ?? { key: weeklyKey, technicianId, technician: profileNames.get(technicianId) ?? "Technicien", weekStart, grossMinutes: 0, breakMinutes: 0, netMinutes: 0, overtimeMinutes: 0, billableMinutes: 0, laborCost: 0, overtimePremiumCost: 0, unconfiguredOvertimePremiumReports: 0, details: [] };
      weekly.grossMinutes += grossDuration;
      weekly.breakMinutes += breakMinutes;
      weekly.netMinutes += duration;
      weekly.overtimeMinutes += Math.min(duration, Math.max(0, number(report.overtime_minutes)));
      weekly.billableMinutes += report.billable_minutes == null ? duration : Math.min(duration, Math.max(0, number(report.billable_minutes)));
      const intervention = interventions.get(report.intervention_id);
      const detail: WeeklyInterventionDetail = {
        interventionId: report.intervention_id,
        reference: intervention?.reference ?? "Intervention",
        visitDate: report.visit_date,
        arrivalTime: report.arrival_time,
        departureTime: report.departure_time,
        grossMinutes: grossDuration,
        breakMinutes,
        netMinutes: duration,
        overtimeMinutes: Math.min(duration, Math.max(0, number(report.overtime_minutes))),
        billableMinutes: report.billable_minutes == null ? duration : Math.min(duration, Math.max(0, number(report.billable_minutes))),
        laborCost: null,
        overtimePremiumCost: null,
      };
      weekly.details.push(detail);
      weeklySummary.set(weeklyKey, weekly);
      const applicableRate = (rateHistoryByTechnician.get(technicianId) ?? []).filter((rate) => rate.effective_from <= report.visit_date && (!rate.effective_to || rate.effective_to >= report.visit_date)).sort((a,b) => b.effective_from.localeCompare(a.effective_from))[0];
      if (!applicableRate || applicableRate.currency !== currency) { coverage.unpriced += 1; continue; }
      const labor = Math.round(duration / 60 * number(applicableRate.hourly_cost_ht) * 100) / 100;
      weekly.laborCost += labor;
      detail.laborCost = labor;
      const overtimeMinutes = Math.min(duration, Math.max(0, number(report.overtime_minutes)));
      const applicablePremium = (overtimeHistoryByTechnician.get(technicianId) ?? []).filter((rate) => rate.effective_from <= report.visit_date && (!rate.effective_to || rate.effective_to >= report.visit_date)).sort((a,b) => b.effective_from.localeCompare(a.effective_from))[0];
      const overtimePremium = applicablePremium ? Math.round(overtimeMinutes / 60 * number(applicableRate.hourly_cost_ht) * number(applicablePremium.premium_percent) / 100 * 100) / 100 : 0;
      if (overtimeMinutes > 0 && !applicablePremium) { unconfiguredOvertimePremiumByIntervention.set(report.intervention_id, (unconfiguredOvertimePremiumByIntervention.get(report.intervention_id) ?? 0) + 1); weekly.unconfiguredOvertimePremiumReports += 1; }
      weekly.overtimePremiumCost += overtimePremium;
      detail.overtimePremiumCost = overtimeMinutes > 0 && !applicablePremium ? null : overtimePremium;
      if (overtimePremium) { overtimePremiumByIntervention.set(report.intervention_id, (overtimePremiumByIntervention.get(report.intervention_id) ?? 0) + overtimePremium); totalOvertimePremiumCost += overtimePremium; }
      laborByIntervention.set(report.intervention_id, (laborByIntervention.get(report.intervention_id) ?? 0) + labor);
      totalLaborCost += labor;
    }
    for (const value of travelByIntervention.values()) totalTravelCost += value;
    for (const value of otherByIntervention.values()) totalOtherCost += value;
    const acceptedCompanyCurrencyByIntervention = new Map<string, number>();
    const forecastByIntervention = new Map<string, { cost: number; missingSnapshots: number; itemCount: number; quoteCount: number; quotesWithoutItems: number }>();
    const clientRows = new Map<string, { name: string; totals: Map<string, number>; companyCurrencyCosts: number; companyCurrencyQuotes: number; quoteCount: number; lastQuoteDate: string | null }>();
    for (const quote of data.quotes) {
      const amount = quoteAmounts.get(quote.id) ?? 0;
      totalsByCurrency.set(quote.currency, (totalsByCurrency.get(quote.currency) ?? 0) + amount);
      const row = clientRows.get(quote.client_id) ?? { name: clientNames.get(quote.client_id) ?? "Client", totals: new Map<string, number>(), companyCurrencyCosts: 0, companyCurrencyQuotes: 0, quoteCount: 0, lastQuoteDate: null };
      row.totals.set(quote.currency, (row.totals.get(quote.currency) ?? 0) + amount);
      row.quoteCount += 1;
      if (!row.lastQuoteDate || quote.issue_date > row.lastQuoteDate) row.lastQuoteDate = quote.issue_date;
      if (quote.currency === currency && quote.intervention_id) {
        acceptedCompanyCurrencyByIntervention.set(quote.intervention_id, (acceptedCompanyCurrencyByIntervention.get(quote.intervention_id) ?? 0) + amount);
        const quoteForecast = quoteForecastCosts.get(quote.id) ?? { cost: 0, missingSnapshots: 0, itemCount: 0 };
        const interventionForecast = forecastByIntervention.get(quote.intervention_id) ?? { cost: 0, missingSnapshots: 0, itemCount: 0, quoteCount: 0, quotesWithoutItems: 0 };
        interventionForecast.quoteCount += 1;
        if (quoteForecast.itemCount === 0) interventionForecast.quotesWithoutItems += 1;
        interventionForecast.cost += quoteForecast.cost;
        interventionForecast.missingSnapshots += quoteForecast.missingSnapshots;
        interventionForecast.itemCount += quoteForecast.itemCount;
        forecastByIntervention.set(quote.intervention_id, interventionForecast);
        row.companyCurrencyQuotes += amount;
      }
      clientRows.set(quote.client_id, row);
    }
    for (const [clientId, row] of clientRows) {
      const clientInterventionIds = new Set(data.quotes.filter((q) => q.client_id === clientId && q.currency === currency && q.intervention_id && acceptedCompanyCurrencyByIntervention.has(q.intervention_id)).map((q) => q.intervention_id!));
      row.companyCurrencyCosts = [...clientInterventionIds].reduce((sum, interventionId) => sum + (costsByIntervention.get(interventionId) ?? 0) + (laborByIntervention.get(interventionId) ?? 0) + (overtimePremiumByIntervention.get(interventionId) ?? 0) + (travelByIntervention.get(interventionId) ?? 0) + (otherByIntervention.get(interventionId) ?? 0), 0);
    }
    const interventionRows = [...acceptedCompanyCurrencyByIntervention.entries()].map(([id, revenue]) => {
      const intervention = interventions.get(id);
      const partsCost = costsByIntervention.get(id) ?? 0;
      const laborCost = laborByIntervention.get(id) ?? 0;
      const overtimePremiumCost = overtimePremiumByIntervention.get(id) ?? 0;
      const travelCost = travelByIntervention.get(id) ?? 0;
      const otherCost = otherByIntervention.get(id) ?? 0;
      const cost = partsCost + laborCost + overtimePremiumCost + travelCost + otherCost;
      const laborCoverage = laborCoverageByIntervention.get(id);
      const unconfiguredOvertimePremiumReports = unconfiguredOvertimePremiumByIntervention.get(id) ?? 0;
      const laborCostComplete = Boolean(laborCoverage && laborCoverage.reports > 0 && laborCoverage.unpriced === 0 && unconfiguredOvertimePremiumReports === 0 && !incompatibleCostsByIntervention.has(id));
      const forecast = forecastByIntervention.get(id) ?? { cost: 0, missingSnapshots: 0, itemCount: 0, quoteCount: 0, quotesWithoutItems: 0 };
      const forecastComplete = forecast.quoteCount > 0 && forecast.itemCount > 0 && forecast.missingSnapshots === 0 && forecast.quotesWithoutItems === 0;
      return { id, reference: intervention?.reference ?? "Intervention", client: intervention ? clientNames.get(intervention.client_id) ?? "Client" : "Client", revenue, cost, partsCost, laborCost, overtimePremiumCost, travelCost, otherCost, contribution: revenue - cost, laborCostComplete, forecastCost: forecast.cost, forecastContribution: revenue - forecast.cost, forecastComplete, missingForecastSnapshots: forecast.missingSnapshots, quotesWithoutItems: forecast.quotesWithoutItems, unconfiguredOvertimePremiumReports, technicianId: intervention?.assigned_technician_id ?? null, technician: intervention?.assigned_technician_id ? profileNames.get(intervention.assigned_technician_id) ?? "Technicien" : "Non affecté" };
    }).sort((a,b) => b.contribution-a.contribution);
    const technicianIds = new Set(interventionRows.map((row) => row.technicianId).filter((id): id is string => Boolean(id)));
    const technicianRows = [...technicianIds].map((id) => {
      const linked = interventionRows.filter((row) => row.technicianId === id);
      const acceptedRevenue = linked.reduce((sum, row) => sum + row.revenue, 0);
      const linkedPartsCost = linked.reduce((sum, row) => sum + row.partsCost, 0);
      const laborCost = linked.reduce((sum, row) => sum + row.laborCost, 0);
      const directCosts = linked.reduce((sum, row) => sum + row.travelCost + row.otherCost, 0);
      const overtimePremiumCost = linked.reduce((sum, row) => sum + row.overtimePremiumCost, 0);
      const cost = linkedPartsCost + laborCost + overtimePremiumCost + directCosts;
      return { id, name: profileNames.get(id) ?? "Technicien", cost, acceptedRevenue, linkedPartsCost, laborCost, overtimePremiumCost, directCosts, contribution: acceptedRevenue - cost, contributionComplete: linked.length > 0 && linked.every((row) => row.laborCostComplete) };
    }).sort((a,b)=>b.contribution-a.contribution);
    const clientsRows = [...clientRows.entries()].map(([id,row])=>{
      const linkedIds = new Set(data.quotes.filter((q) => q.client_id === id && q.currency === currency && q.intervention_id && acceptedCompanyCurrencyByIntervention.has(q.intervention_id)).map((q) => q.intervention_id!));
      const contributionComplete = linkedIds.size === 0 || [...linkedIds].every((interventionId) => interventionRows.find((item) => item.id === interventionId)?.laborCostComplete === true);
      return {id,...row,companyCurrencyContribution:row.companyCurrencyQuotes-row.companyCurrencyCosts,contributionComplete};
    }).sort((a,b)=>b.companyCurrencyQuotes-a.companyCurrencyQuotes);
    const weeklyRows = [...weeklySummary.values()].sort((a,b) => b.weekStart.localeCompare(a.weekStart) || a.technician.localeCompare(b.technician));
    return { totalsByCurrency, totalPartsCost, totalLaborCost, totalOvertimePremiumCost, totalOvertimeMinutes, totalBillableMinutes, totalTravelCost, totalOtherCost, interventionRows, technicianRows, clientsRows, weeklyRows, acceptedCount: data.quotes.length, linkedCount: acceptedCompanyCurrencyByIntervention.size };
  }, [data]);


  const globalPerformance = {
    interventions: data?.interventions.length ?? 0,
    clients: data?.clients.length ?? 0,
    technicians: new Set((data?.interventions ?? []).map((row) => row.assigned_technician_id).filter(Boolean)).size,
    acceptedQuotes: report?.acceptedCount ?? 0,
    linkedInterventions: report?.linkedCount ?? 0,
    acceptedCompanyCurrency: (report?.interventionRows ?? []).reduce((sum, row) => sum + row.revenue, 0),
    partsCost: report?.totalPartsCost ?? 0,
    laborCost: report?.totalLaborCost ?? 0,
    overtimeCost: report?.totalOvertimePremiumCost ?? 0,
    directCosts: (report?.totalTravelCost ?? 0) + (report?.totalOtherCost ?? 0),
    contributionCompanyCurrency: (report?.interventionRows ?? []).filter((row) => row.laborCostComplete).reduce((sum, row) => sum + row.contribution, 0),
    incompleteContributionCount: (report?.interventionRows ?? []).filter((row) => !row.laborCostComplete).length,
    forecastContributionCompanyCurrency: (report?.interventionRows ?? []).filter((row) => row.forecastComplete).reduce((sum, row) => sum + row.forecastContribution, 0),
    incompleteForecastCount: (report?.interventionRows ?? []).filter((row) => !row.forecastComplete).length,
    validatedReports: (data?.reports ?? []).length,
  };

  const weeklyTechnicians = [...new Map((report?.weeklyRows ?? []).map((row) => [row.technicianId, row.technician])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const filteredWeeklyRows = (report?.weeklyRows ?? []).filter((row) =>
    (weeklyTechnicianFilter === "all" || row.technicianId === weeklyTechnicianFilter) &&
    (!weeklyFromFilter || row.weekStart >= weeklyFromFilter) &&
    (!weeklyToFilter || row.weekStart <= weeklyToFilter)
  );
  const weeklyDashboard = filteredWeeklyRows.reduce((totals, row) => ({
    presence: totals.presence + row.grossMinutes,
    breaks: totals.breaks + row.breakMinutes,
    net: totals.net + row.netMinutes,
    overtime: totals.overtime + row.overtimeMinutes,
    billable: totals.billable + row.billableMinutes,
    laborCost: totals.laborCost + row.laborCost,
    overtimePremium: totals.overtimePremium + row.overtimePremiumCost,
    unconfiguredPremiumReports: totals.unconfiguredPremiumReports + row.unconfiguredOvertimePremiumReports,
    interventions: totals.interventions + row.details.length,
  }), { presence: 0, breaks: 0, net: 0, overtime: 0, billable: 0, laborCost: 0, overtimePremium: 0, unconfiguredPremiumReports: 0, interventions: 0 });
  const technicianComparisons = [...filteredWeeklyRows.reduce((map, row) => {
    const current = map.get(row.technicianId) ?? { technicianId: row.technicianId, technician: row.technician, presence: 0, net: 0, overtime: 0, billable: 0, interventions: 0 };
    current.presence += row.grossMinutes;
    current.net += row.netMinutes;
    current.overtime += row.overtimeMinutes;
    current.billable += row.billableMinutes;
    current.interventions += row.details.length;
    map.set(row.technicianId, current);
    return map;
  }, new Map<string, { technicianId: string; technician: string; presence: number; net: number; overtime: number; billable: number; interventions: number }>()).values()]
    .sort((a, b) => a.technician.localeCompare(b.technician, "fr"));

  const monthlyRows = (() => {
    const grouped = new Map<string, { key: string; month: string; technicianId: string; technician: string; presence: number; breaks: number; net: number; overtime: number; billable: number; laborCost: number; premiumCost: number; pricedInterventions: number; unconfiguredPremiumReports: number; interventions: number }>();
    for (const week of report?.weeklyRows ?? []) {
      if (weeklyTechnicianFilter !== "all" && week.technicianId !== weeklyTechnicianFilter) continue;
      for (const detail of week.details) {
        if (weeklyFromFilter && detail.visitDate < weeklyFromFilter) continue;
        if (weeklyToFilter && detail.visitDate > weeklyToFilter) continue;
        const month = detail.visitDate.slice(0, 7);
        const key = `${week.technicianId}:${month}`;
        const row = grouped.get(key) ?? { key, month, technicianId: week.technicianId, technician: week.technician, presence: 0, breaks: 0, net: 0, overtime: 0, billable: 0, laborCost: 0, premiumCost: 0, pricedInterventions: 0, unconfiguredPremiumReports: 0, interventions: 0 };
        row.presence += detail.grossMinutes;
        row.breaks += detail.breakMinutes;
        row.net += detail.netMinutes;
        row.overtime += detail.overtimeMinutes;
        row.billable += detail.billableMinutes;
        row.interventions += 1;
        if (detail.overtimeMinutes > 0 && detail.overtimePremiumCost == null) row.unconfiguredPremiumReports += 1;
        if (detail.laborCost != null) {
          row.laborCost += detail.laborCost;
          row.premiumCost += detail.overtimePremiumCost ?? 0;
          row.pricedInterventions += 1;
        }
        grouped.set(key, row);
      }
    }
    const rows = [...grouped.values()];
    const previousCost = new Map(rows.map((row) => {
      const [year, month] = row.month.split("-").map(Number) as [number, number, number];
      const previous = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
      const match = grouped.get(`${row.technicianId}:${previous}`);
      return [row.key, match && match.pricedInterventions > 0 ? match.laborCost + match.premiumCost : null] as const;
    }));
    return rows.map((row) => {
      const previous = previousCost.get(row.key) ?? null;
      const current = row.pricedInterventions > 0 ? row.laborCost + row.premiumCost : null;
      const changePercent = previous != null && previous > 0 && current != null ? ((current - previous) / previous) * 100 : null;
      return { ...row, totalCost: current, previousCost: previous, changePercent };
    }).sort((a, b) => b.month.localeCompare(a.month) || a.technician.localeCompare(b.technician, "fr"));
  })();


  const annualRows = (() => {
    const grouped = new Map<string, { key: string; year: string; technicianId: string; technician: string; presence: number; breaks: number; net: number; overtime: number; billable: number; laborCost: number; premiumCost: number; pricedInterventions: number; unconfiguredPremiumReports: number; interventions: number }>();
    for (const month of monthlyRows) {
      const year = month.month.slice(0, 4);
      const key = `${month.technicianId}:${year}`;
      const row = grouped.get(key) ?? { key, year, technicianId: month.technicianId, technician: month.technician, presence: 0, breaks: 0, net: 0, overtime: 0, billable: 0, laborCost: 0, premiumCost: 0, pricedInterventions: 0, unconfiguredPremiumReports: 0, interventions: 0 };
      row.presence += month.presence;
      row.breaks += month.breaks;
      row.net += month.net;
      row.overtime += month.overtime;
      row.billable += month.billable;
      row.interventions += month.interventions;
      row.unconfiguredPremiumReports += month.unconfiguredPremiumReports;
      if (month.totalCost != null) {
        row.laborCost += month.laborCost;
        row.premiumCost += month.premiumCost;
        row.pricedInterventions += month.pricedInterventions;
      }
      grouped.set(key, row);
    }
    return [...grouped.values()].map((row) => {
      const previousYear = String(Number(row.year) - 1);
      const previous = grouped.get(`${row.technicianId}:${previousYear}`);
      const totalCost = row.pricedInterventions > 0 ? row.laborCost + row.premiumCost : null;
      const previousCost = previous && previous.pricedInterventions > 0 ? previous.laborCost + previous.premiumCost : null;
      const changePercent = previousCost != null && previousCost > 0 && totalCost != null ? ((totalCost - previousCost) / previousCost) * 100 : null;
      return { ...row, totalCost, previousCost, changePercent };
    }).sort((a, b) => b.year.localeCompare(a.year) || a.technician.localeCompare(b.technician, "fr"));
  })();

  const formatHours = (minutes: number) => `${(minutes / 60).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} h`;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Rentabilité</h1><p className="mt-1 text-sm text-muted-foreground">Suivi commercial des devis acceptés et coût des pièces réellement consommées.</p></div>
      <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Actualiser</Button>
    </div>
    {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}
    {!loading && data && !currencyConfigured && <div role="alert" className="rounded-lg border border-amber-500/30 bg-amber-50 p-4 text-sm text-amber-900">La devise de l’entreprise n’est pas configurée. Renseignez une devise ISO à 3 lettres dans Paramètres avant d’enregistrer ou d’interpréter les coûts de rentabilité. Les valeurs provisoires affichées ne doivent pas servir à une décision comptable.</div>}

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5"/>Vue globale de performance de l’entreprise</CardTitle><p className="text-sm text-muted-foreground">Synthèse des données opérationnelles et commerciales actuellement enregistrées. Les montants de contribution ne concernent que les devis acceptés en {currency} liés à une intervention.</p></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Interventions enregistrées</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : globalPerformance.interventions}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Clients enregistrés</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : globalPerformance.clients}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Techniciens affectés</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : globalPerformance.technicians}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Rapports validés</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : globalPerformance.validatedReports}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Devis acceptés</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : globalPerformance.acceptedQuotes}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Interventions avec devis accepté lié ({currency})</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : globalPerformance.linkedInterventions}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Montant commercial lié (HT)</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : money(globalPerformance.acceptedCompanyCurrency,currency)}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Contribution sur coûts réels connus ({currency})</p><p className="mt-1 text-2xl font-semibold">{loading ? "…" : money(globalPerformance.contributionCompanyCurrency,currency)}</p><p className="mt-1 text-xs text-muted-foreground">{loading ? "" : `${globalPerformance.incompleteContributionCount} intervention(s) exclue(s) : main-d’œuvre ou majoration HS non entièrement valorisée.`}</p><div className="mt-3 border-t pt-3"><p className="text-xs text-muted-foreground">Marge prévisionnelle des devis ({currency})</p><p className="mt-1 text-xl font-semibold">{loading ? "…" : money(globalPerformance.forecastContributionCompanyCurrency,currency)}</p><p className="mt-1 text-xs text-muted-foreground">{loading ? "" : `${globalPerformance.incompleteForecastCount} intervention(s) incomplète(s) : coût absent sur une ligne ou devis accepté sans ligne.`}</p></div></div></div><div className="mt-4 rounded-lg bg-muted/40 p-3"><p className="mb-2 text-sm font-medium">Coûts directs enregistrés ({currency})</p><div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4"><div className="flex justify-between gap-2"><span className="text-muted-foreground">Pièces</span><strong>{loading ? "…" : money(globalPerformance.partsCost,currency)}</strong></div><div className="flex justify-between gap-2"><span className="text-muted-foreground">Main-d’œuvre</span><strong>{loading ? "…" : money(globalPerformance.laborCost,currency)}</strong></div><div className="flex justify-between gap-2"><span className="text-muted-foreground">Majoration HS</span><strong>{loading ? "…" : money(globalPerformance.overtimeCost,currency)}</strong></div><div className="flex justify-between gap-2"><span className="text-muted-foreground">Déplacements et autres frais</span><strong>{loading ? "…" : money(globalPerformance.directCosts,currency)}</strong></div></div></div><p className="mt-3 text-xs text-muted-foreground">La contribution opérationnelle est calculée uniquement sur les interventions disposant d’un devis accepté en {currency} associé et de coûts de main-d’œuvre et majorations entièrement valorisés. Elle ne représente pas le bénéfice net : les charges fixes, impôts et frais généraux ne sont pas inclus. Les montants dans d’autres devises restent visibles dans les indicateurs commerciaux ci-dessous, sans conversion artificielle.</p></CardContent></Card>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Devis acceptés</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : report?.acceptedCount ?? 0}</div><p className="text-xs text-muted-foreground">Documents non archivés</p></CardContent></Card>
      {[...((report?.totalsByCurrency ?? new Map()).entries())].map(([currency,total])=><Card key={currency}><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Montant accepté — {currency}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{money(total,currency)}</div><p className="text-xs text-muted-foreground">Montant commercial estimatif HT</p></CardContent></Card>)}
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Coût des pièces consommées</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : money(report?.totalPartsCost ?? 0,currency)}</div><p className="text-xs text-muted-foreground">Coûts d'achat enregistrés, en {currency}</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Main-d’œuvre calculée</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : money(report?.totalLaborCost ?? 0,currency)}</div><p className="text-xs text-muted-foreground">Rapports validés et taux configurés</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Déplacements et autres frais</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : money((report?.totalTravelCost ?? 0)+(report?.totalOtherCost ?? 0),currency)}</div><p className="text-xs text-muted-foreground">Frais directs saisis</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Heures supplémentaires suivies</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : `${((report?.totalOvertimeMinutes ?? 0)/60).toLocaleString("fr-FR",{maximumFractionDigits:1})} h`}</div><p className="text-xs text-muted-foreground">Rapports validés</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Coût des majorations HS</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : money(report?.totalOvertimePremiumCost ?? 0,currency)}</div><p className="text-xs text-muted-foreground">Selon les taux internes configurés</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Temps facturable suivi</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{loading ? "…" : `${((report?.totalBillableMinutes ?? 0)/60).toLocaleString("fr-FR",{maximumFractionDigits:1})} h`}</div><p className="text-xs text-muted-foreground">Vide dans le rapport = durée nette automatique</p></CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5"/>Tableau de bord des heures techniciens</CardTitle><p className="text-sm text-muted-foreground">Comparaison des heures de présence, du travail net, des heures supplémentaires et du temps facturable pour la période et le technicien sélectionnés ci-dessous.</p></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Présence totale</p><p className="mt-1 text-xl font-semibold">{loading ? "…" : formatHours(weeklyDashboard.presence)}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Travail net</p><p className="mt-1 text-xl font-semibold">{loading ? "…" : formatHours(weeklyDashboard.net)}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Heures supplémentaires déclarées</p><p className="mt-1 text-xl font-semibold">{loading ? "…" : formatHours(weeklyDashboard.overtime)}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Temps facturable</p><p className="mt-1 text-xl font-semibold">{loading ? "…" : formatHours(weeklyDashboard.billable)}</p></div></div><div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground"><span>{weeklyDashboard.interventions} intervention(s) validée(s)</span><span>Pauses : {formatHours(weeklyDashboard.breaks)}</span><span>Coût de main-d’œuvre : {money(weeklyDashboard.laborCost,currency)}</span><span>Majoration HS : {money(weeklyDashboard.overtimePremium,currency)}{weeklyDashboard.unconfiguredPremiumReports > 0 ? ` · ${weeklyDashboard.unconfiguredPremiumReports} rapport(s) sans taux` : ""}</span></div>{technicianComparisons.length > 0 ? <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[700px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Technicien</th><th className="p-2 text-right">Présence</th><th className="p-2 text-right">Travail net</th><th className="p-2 text-right">Heures sup.</th><th className="p-2 text-right">Facturable</th><th className="p-2 text-right">Interventions</th></tr></thead><tbody>{technicianComparisons.map((tech)=><tr key={tech.technicianId} className="border-b"><td className="p-2 font-medium">{tech.technician}</td><td className="p-2 text-right">{formatHours(tech.presence)}</td><td className="p-2 text-right">{formatHours(tech.net)}</td><td className="p-2 text-right">{formatHours(tech.overtime)}</td><td className="p-2 text-right">{formatHours(tech.billable)}</td><td className="p-2 text-right">{tech.interventions}</td></tr>)}</tbody></table></div> : <p className="mt-4 text-sm text-muted-foreground">Aucun rapport validé ne correspond encore à cette sélection.</p>}</CardContent></Card>


    <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5"/>Bilan annuel par technicien</CardTitle><p className="text-sm text-muted-foreground">Cumul annuel des heures, interventions et coûts de main-d’œuvre. Les filtres de technicien et de dates sélectionnent les visites incluses dans le bilan.</p></CardHeader><CardContent>{annualRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Année</th><th className="p-2">Technicien</th><th className="p-2 text-right">Présence</th><th className="p-2 text-right">Travail net</th><th className="p-2 text-right">Heures sup.</th><th className="p-2 text-right">Facturable</th><th className="p-2 text-right">Interventions</th><th className="p-2 text-right">Coût main-d’œuvre + HS</th><th className="p-2 text-right">Année précédente</th><th className="p-2 text-right">Évolution</th></tr></thead><tbody>{annualRows.map((row)=><tr key={row.key} className="border-b"><td className="p-2 font-medium">{row.year}</td><td className="p-2">{row.technician}</td><td className="p-2 text-right">{formatHours(row.presence)}</td><td className="p-2 text-right">{formatHours(row.net)}</td><td className="p-2 text-right">{formatHours(row.overtime)}</td><td className="p-2 text-right">{formatHours(row.billable)}</td><td className="p-2 text-right">{row.interventions}</td><td className="p-2 text-right">{row.totalCost == null ? "Tarif non renseigné" : money(row.totalCost,currency)}{row.unconfiguredPremiumReports > 0 && <p className="text-xs text-amber-700">Majoration non configurée : {row.unconfiguredPremiumReports} rapport(s)</p>}</td><td className="p-2 text-right">{row.previousCost == null ? "—" : money(row.previousCost,currency)}</td><td className="p-2 text-right">{row.changePercent == null ? "—" : `${row.changePercent > 0 ? "+" : ""}${row.changePercent.toLocaleString("fr-FR",{maximumFractionDigits:1})} %`}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">Aucune intervention validée ne correspond à cette période.</p>}<p className="mt-3 text-xs text-muted-foreground">La comparaison annuelle n’est disponible que si l’année précédente est présente dans les données sélectionnées. Le coût reste une estimation interne calculée selon les tarifs historiques configurés, et non un calcul de paie.</p></CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5"/>Historique mensuel par technicien</CardTitle><p className="text-sm text-muted-foreground">Comparaison des heures et du coût de main-d’œuvre par mois. Les filtres de technicien et de dates ci-dessous s’appliquent également à cet historique. Le coût n’est affiché que lorsqu’un tarif applicable est renseigné.</p></CardHeader><CardContent>{monthlyRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Mois</th><th className="p-2">Technicien</th><th className="p-2 text-right">Présence</th><th className="p-2 text-right">Travail net</th><th className="p-2 text-right">Heures sup.</th><th className="p-2 text-right">Facturable</th><th className="p-2 text-right">Interventions</th><th className="p-2 text-right">Coût main-d’œuvre + HS</th><th className="p-2 text-right">Mois précédent</th><th className="p-2 text-right">Évolution</th></tr></thead><tbody>{monthlyRows.map((row)=><tr key={row.key} className="border-b"><td className="p-2 font-medium">{new Date(row.month+"-15T12:00:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}</td><td className="p-2">{row.technician}</td><td className="p-2 text-right">{formatHours(row.presence)}</td><td className="p-2 text-right">{formatHours(row.net)}</td><td className="p-2 text-right">{formatHours(row.overtime)}</td><td className="p-2 text-right">{formatHours(row.billable)}</td><td className="p-2 text-right">{row.interventions}</td><td className="p-2 text-right">{row.totalCost == null ? "Tarif non renseigné" : money(row.totalCost,currency)}</td><td className="p-2 text-right">{row.previousCost == null ? "—" : money(row.previousCost,currency)}</td><td className="p-2 text-right">{row.changePercent == null ? "—" : `${row.changePercent > 0 ? "+" : ""}${row.changePercent.toLocaleString("fr-FR",{maximumFractionDigits:1})} %`}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">Aucune intervention validée ne correspond à cette période.</p>}<p className="mt-3 text-xs text-muted-foreground">L’évolution compare le coût du mois au mois civil précédent pour le même technicien. Elle reste indisponible si l’un des deux mois n’a pas de tarif exploitable. Ce suivi interne ne constitue pas un calcul de paie.</p></CardContent></Card>
    <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5"/>Récapitulatif hebdomadaire des heures par technicien</CardTitle><p className="mt-1 text-sm text-muted-foreground">Rapports validés regroupés du lundi au dimanche, selon la date de visite. Les coûts sont calculés uniquement lorsque le coût horaire applicable est configuré.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={exportWeeklyCsv} disabled={loading||!currencyConfigured||!filteredWeeklyRows.length}><FileSpreadsheet className="mr-2 h-4 w-4"/>Exporter Excel (CSV)</Button><Button variant="outline" size="sm" onClick={exportWeeklyPdf} disabled={loading||!currencyConfigured||!report?.weeklyRows.length}><Printer className="mr-2 h-4 w-4"/>Imprimer / PDF</Button></div></div></CardHeader><CardContent><div className="mb-4 grid gap-3 rounded-lg border p-3 sm:grid-cols-3"><label className="space-y-1 text-sm font-medium">Technicien<select className="w-full rounded-md border border-input bg-background px-3 py-2 font-normal" value={weeklyTechnicianFilter} onChange={(event) => setWeeklyTechnicianFilter(event.target.value)}><option value="all">Tous les techniciens</option>{weeklyTechnicians.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label className="space-y-1 text-sm font-medium">À partir de la semaine du<input type="date" className="w-full rounded-md border border-input bg-background px-3 py-2 font-normal" value={weeklyFromFilter} onChange={(event) => setWeeklyFromFilter(event.target.value)} /></label><label className="space-y-1 text-sm font-medium">Jusqu’à la semaine du<input type="date" className="w-full rounded-md border border-input bg-background px-3 py-2 font-normal" value={weeklyToFilter} onChange={(event) => setWeeklyToFilter(event.target.value)} /></label></div><div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>{filteredWeeklyRows.length} relevé(s) affiché(s)</span><button type="button" className="underline underline-offset-2" onClick={() => { setWeeklyTechnicianFilter("all"); setWeeklyFromFilter(""); setWeeklyToFilter(""); }}>Réinitialiser les filtres</button></div>{loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : !filteredWeeklyRows.length ? <p className="text-sm text-muted-foreground">Aucun relevé ne correspond aux filtres sélectionnés.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Semaine (lundi)</th><th className="p-2">Technicien</th><th className="p-2 text-right">Présence</th><th className="p-2 text-right">Pauses</th><th className="p-2 text-right">Travail net</th><th className="p-2 text-right">Heures sup.</th><th className="p-2 text-right">Facturable</th><th className="p-2 text-right">Coût normal</th><th className="p-2 text-right">Majoration HS</th></tr></thead><tbody>{filteredWeeklyRows.map((r)=><Fragment key={r.key}><tr className="border-b"><td className="p-2">{new Date(r.weekStart+"T12:00:00").toLocaleDateString("fr-FR",{timeZone:getBusinessTimeZone()})}</td><td className="p-2 font-medium">{r.technician}</td><td className="p-2 text-right">{(r.grossMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(r.breakMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(r.netMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(r.overtimeMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(r.billableMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{money(r.laborCost,currency)}</td><td className="p-2 text-right">{money(r.overtimePremiumCost,currency)}{r.unconfiguredOvertimePremiumReports > 0 && <p className="text-xs text-amber-700">Partiel : {r.unconfiguredOvertimePremiumReports} rapport(s) sans taux</p>}</td></tr><tr key={r.key+"-details"} className="border-b bg-muted/20"><td colSpan={9} className="px-3 py-2"><details><summary className="cursor-pointer text-sm font-medium text-primary">Voir les {r.details.length} intervention(s) de cette semaine</summary><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[900px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Date</th><th className="p-2">Référence</th><th className="p-2">Horaires</th><th className="p-2 text-right">Présence</th><th className="p-2 text-right">Pauses</th><th className="p-2 text-right">Travail net</th><th className="p-2 text-right">HS</th><th className="p-2 text-right">Facturable</th><th className="p-2 text-right">Coût normal</th><th className="p-2 text-right">Majoration HS</th></tr></thead><tbody>{r.details.map((d)=><tr key={d.interventionId} className="border-b"><td className="p-2">{new Date(d.visitDate+"T12:00:00").toLocaleDateString("fr-FR",{timeZone:getBusinessTimeZone()})}</td><td className="p-2 font-medium">{d.reference}</td><td className="p-2">{d.arrivalTime.slice(0,5)} – {d.departureTime.slice(0,5)}</td><td className="p-2 text-right">{(d.grossMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(d.breakMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(d.netMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(d.overtimeMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{(d.billableMinutes/60).toLocaleString("fr-FR",{maximumFractionDigits:2})} h</td><td className="p-2 text-right">{d.laborCost == null ? "—" : money(d.laborCost,currency)}</td><td className="p-2 text-right">{d.overtimePremiumCost == null ? "—" : money(d.overtimePremiumCost,currency)}</td></tr>)}</tbody></table></div></details></td></tr></Fragment>)}</tbody></table></div>}</CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5"/>Contribution estimée par intervention ({currency})</CardTitle></CardHeader><CardContent>
      <p className="mb-4 text-xs text-muted-foreground">Deux lectures distinctes : la marge prévisionnelle compare le devis accepté au coût d’achat figé sur ses lignes ; la contribution opérationnelle compare le même montant aux consommations, temps et frais réellement enregistrés. Aucune des deux ne représente le bénéfice net (charges fixes et frais généraux exclus).</p>
      {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : !report?.interventionRows.length ? <p className="text-sm text-muted-foreground">Aucun devis accepté en {currency} lié à une intervention.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Intervention</th><th className="p-2">Client</th><th className="p-2">Technicien</th><th className="p-2 text-right">Devis HT</th><th className="p-2 text-right">Coût prévisionnel devis</th><th className="p-2 text-right">Marge prévisionnelle</th><th className="p-2 text-right">Pièces consommées</th><th className="p-2 text-right">Main-d’œuvre réelle</th><th className="p-2 text-right">Majoration HS</th><th className="p-2 text-right">Déplacement + frais</th><th className="p-2 text-right">Contribution opérationnelle</th></tr></thead><tbody>{report.interventionRows.map((r)=><tr key={r.id} className="border-b"><td className="p-2 font-medium">{r.reference}</td><td className="p-2">{r.client}</td><td className="p-2">{r.technician}</td><td className="p-2 text-right">{money(r.revenue,currency)}</td><td className="p-2 text-right">{r.forecastComplete?money(r.forecastCost,currency):"Incomplet"}{!r.forecastComplete&&<p className="text-xs text-amber-700">{r.missingForecastSnapshots} ligne(s) sans coût enregistré{r.quotesWithoutItems > 0 ? ` · ${r.quotesWithoutItems} devis sans ligne` : ""}</p>}</td><td className="p-2 text-right font-medium">{r.forecastComplete?money(r.forecastContribution,currency):"Incomplète"}</td><td className="p-2 text-right">{money(r.partsCost,currency)}</td><td className="p-2 text-right">{money(r.laborCost,currency)}{!r.laborCostComplete&&<p className="text-xs text-amber-700">Main-d’œuvre / majoration à compléter</p>}</td><td className="p-2 text-right">{money(r.overtimePremiumCost,currency)}{r.unconfiguredOvertimePremiumReports > 0 && <p className="text-xs text-amber-700">Majoration non configurée ({r.unconfiguredOvertimePremiumReports} rapport(s))</p>}</td><td className="p-2 text-right">{money(r.travelCost+r.otherCost,currency)}</td><td className="p-2 text-right font-semibold">{r.laborCostComplete?money(r.contribution,currency):"Incomplète"}</td></tr>)}</tbody></table></div>}
    </CardContent></Card>
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Wrench className="h-5 w-5"/>Contribution estimée par technicien</CardTitle></CardHeader><CardContent>{loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : !report?.technicianRows.length ? <p className="text-sm text-muted-foreground">Aucune intervention avec devis accepté et technicien affecté.</p> : <div className="space-y-3">{report.technicianRows.map((r)=><div key={r.id} className="border-b pb-3 text-sm"><div className="flex items-center justify-between gap-3 font-medium"><span>{r.name}</span><strong>{r.contributionComplete?money(r.contribution,currency):"Incomplète"}</strong></div><p className="mt-1 text-xs text-muted-foreground">Devis acceptés liés : {money(r.acceptedRevenue,currency)} · Pièces liées : {money(r.linkedPartsCost,currency)} · Main-d’œuvre : {money(r.laborCost,currency)} · Majoration HS : {money(r.overtimePremiumCost,currency)} · Autres frais directs : {money(r.directCosts,currency)}</p></div>)}</div>}</CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5"/>Classement et performance commerciale par client</CardTitle><p className="text-sm text-muted-foreground">Classement par montant des devis acceptés en {currency} liés à une intervention. Les autres devises sont affichées séparément, sans conversion.</p></CardHeader><CardContent>{loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : !report?.clientsRows.length ? <p className="text-sm text-muted-foreground">Aucun devis accepté.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Client</th><th className="p-2 text-right">Devis acceptés</th><th className="p-2 text-right">Dernier devis</th><th className="p-2 text-right">Montants par devise</th><th className="p-2 text-right">CA lié {currency}</th><th className="p-2 text-right">Coûts directs {currency}</th><th className="p-2 text-right">Contribution estimée {currency}</th></tr></thead><tbody>{report.clientsRows.map((r)=><tr key={r.id} className="border-b"><td className="p-2 font-medium">{r.name}</td><td className="p-2 text-right">{r.quoteCount}</td><td className="p-2 text-right">{r.lastQuoteDate ? new Date(r.lastQuoteDate+"T12:00:00").toLocaleDateString("fr-FR") : "—"}</td><td className="p-2 text-right">{[...r.totals.entries()].map(([c,v])=>money(v,c)).join(" · ")}</td><td className="p-2 text-right">{money(r.companyCurrencyQuotes,currency)}</td><td className="p-2 text-right">{money(r.companyCurrencyCosts,currency)}</td><td className="p-2 text-right font-semibold">{r.contributionComplete?money(r.companyCurrencyContribution,currency):"Incomplète"}</td></tr>)}</tbody></table></div>}<p className="mt-3 text-xs text-muted-foreground">La contribution est calculée uniquement sur les devis acceptés en {currency} associés aux interventions du client. Elle n’est pas un bénéfice net et ne déduit pas les charges fixes. Les devis acceptés non liés à une intervention sont inclus dans les montants par devise, mais exclus du calcul de contribution.</p></CardContent></Card>
    </div>
    <CommercialReconciliationPanel />
    <div className="space-y-3"><h2 className="text-lg font-semibold">Paramétrage des coûts opérationnels</h2><OperationalCostSettings /></div>
    <div className="rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground flex gap-2"><AlertCircle className="h-4 w-4 shrink-0"/>Les montants acceptés sont calculés à partir des devis acceptés, pas des factures émises ni des paiements encaissés. Les factures actuelles restent des projets internes. Les contributions affichées ici sont limitées à la devise de l’entreprise ({currency}) : tout coût de pièce, taux horaire ou frais directs dans une autre devise rend la contribution de l’intervention incomplète. Aucun montant de devise différente n’est additionné ou converti. La main-d’œuvre est calculée à partir de la durée réelle moins les pauses, avec le tarif applicable à la date de visite. Les heures supplémentaires sont incluses dans les heures travaillées. Une majoration interne est ajoutée uniquement si un taux daté a été configuré pour le technicien. Ce paramétrage ne constitue pas un calcul de paie légal. Le temps facturable est suivi séparément. Les périodes tarifaires sont historisées. Les déplacements et frais directs sont saisis manuellement. Les charges fixes restent exclues.</div>
  </div>;
}
