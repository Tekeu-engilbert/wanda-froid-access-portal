import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" } });
}
function safe(value: unknown, fallback = "Non renseigné"): string {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ").replace(/[\u202f\u00a0]/g, " ").replace(/[^\x00-\xFF]/g, "-").trim();
}
function wrap(value: string, font: any, size: number, width: number): string[] {
  const words = value.split(/\s+/); const lines: string[] = []; let line = "";
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (line && font.widthOfTextAtSize(next, size) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function date(value: unknown, timeZone = "UTC") {
  if (!value) return "Non définie";
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [year, month, day] = raw.split("-").map(Number);
    return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)));
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? safe(value) : parsed.toLocaleDateString("fr-FR", { timeZone });
}
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });
  const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Connexion requise." });
  const url = Deno.env.get("SUPABASE_URL"); const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json(503, { error: "Service d'export non configuré." });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide." });
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 2048) return json(413, { error: "Demande trop volumineuse." });
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch { return json(400, { error: "Demande invalide." }); }
  const kind = body.kind === "quote" || body.kind === "invoice" ? body.kind : null;
  const id = typeof body.document_id === "string" ? body.document_id : "";
  if (!kind || !/^[0-9a-f-]{36}$/i.test(id)) return json(400, { error: "Document invalide." });
  const [{ data: profile, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
    admin.from("profiles").select("actif").eq("id", auth.user.id).maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", auth.user.id),
  ]);
  if (profileError || rolesError) return json(503, { error: "Vérification des autorisations impossible." });
  if (profile?.actif !== true || !(roles ?? []).some((r) => ["admin", "secretaire"].includes(r.role))) return json(403, { error: "Accès réservé à l’administration et au secrétariat." });

  let document: any; let items: any[] = []; let client: any; let sourceQuote: any = null;
  if (kind === "quote") {
    const { data, error } = await admin.from("quotes").select("*").eq("id", id).maybeSingle();
    if (error || !data) return json(404, { error: "Devis introuvable." });
    document = data;
    const [{ data: rows, error: itemsError }, { data: customer, error: clientError }] = await Promise.all([
      admin.from("quote_items").select("position,item_type,description,quantity,unit,unit_price,discount_percent,line_total_ht,tax_rate,line_tax_amount,line_total_ttc").eq("quote_id", id).order("position"),
      admin.from("clients").select("display_name,legal_name,contact_name,email,phone,billing_address,billing_postal_code,billing_city").eq("id", data.client_id).maybeSingle(),
    ]);
    if (itemsError || clientError) return json(503, { error: "Impossible de charger le contenu du devis." });
    items = rows ?? []; client = customer;
  } else {
    const { data, error } = await admin.from("invoices").select("*").eq("id", id).maybeSingle();
    if (error || !data) return json(404, { error: "Projet de facture introuvable." });
    if (data.status !== "brouillon") return json(409, { error: "Seuls les projets de facture en brouillon peuvent être exportés." });
    document = data;
    const [{ data: rows, error: itemsError }, { data: customer, error: clientError }, { data: quote, error: quoteError }] = await Promise.all([
      admin.from("invoice_items").select("position,item_type,description,quantity,unit,unit_price,discount_percent,line_total_ht,tax_rate,line_tax_amount,line_total_ttc").eq("invoice_id", id).order("position"),
      admin.from("clients").select("display_name,legal_name,contact_name,email,phone,billing_address,billing_postal_code,billing_city").eq("id", data.client_id).maybeSingle(),
      admin.from("quotes").select("reference,payment_terms,delivery_terms").eq("id", data.source_quote_id).maybeSingle(),
    ]);
    if (itemsError || clientError || quoteError) return json(503, { error: "Impossible de charger le contenu du projet de facture." });
    items = rows ?? []; client = customer; sourceQuote = quote;
  }
  if (!items.length) return json(409, { error: "Ajoutez au moins une ligne avant de générer le PDF." });

  const { data: companySettings, error: companySettingsError } = await admin
    .from("company_settings")
    .select("company_name,country,country_code,timezone,activity_code,siren,siret,registration_number_label,registration_number,vat_number,registered_address,postal_code,city,legal_form,share_capital,registration_details,contact_phone,contact_email,website,legal_mentions,tax_regime,vat_status,fiscal_information_confirmed,payment_terms")
    .eq("id", 1)
    .maybeSingle();
  if (companySettingsError || !companySettings) return json(503, { error: "Les paramètres de l’entreprise sont indisponibles. Contactez un administrateur." });

  const pdf = await PDFDocument.create();
  const title = kind === "quote" ? "DEVIS COMMERCIAL" : "PROJET DE FACTURE";
  const reference = kind === "quote" ? document.reference : document.internal_reference;
  pdf.setTitle(title + " " + reference); pdf.setAuthor(safe(companySettings.company_name, "Entreprise non configurée"));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const size: [number, number] = [595.28, 841.89]; const margin = 42; const right = size[0] - margin;
  let page = pdf.addPage(size); let y = size[1] - margin;
  const newPage = () => { page = pdf.addPage(size); y = size[1] - margin; };
  const ensure = (height: number) => { if (y - height < margin + 35) newPage(); };
  const textLine = (value: string, opts: { font?: any; fontSize?: number; x?: number; color?: any } = {}) => {
    const font = opts.font ?? regular; const fontSize = opts.fontSize ?? 9; const x = opts.x ?? margin;
    for (const part of wrap(value, font, fontSize, right - x)) { ensure(fontSize + 7); page.drawText(part, { x, y, size: fontSize, font, color: opts.color ?? rgb(0.16, 0.2, 0.25) }); y -= fontSize + 5; }
  };
  const section = (label: string) => { ensure(30); y -= 8; textLine(label.toUpperCase(), { font: bold, fontSize: 10, color: rgb(0.04, 0.16, 0.3) }); page.drawLine({ start: { x: margin, y: y + 1 }, end: { x: right, y: y + 1 }, thickness: 0.7, color: rgb(0.78, 0.82, 0.86) }); y -= 8; };
  const labelValue = (label: string, value: unknown) => textLine(label + " : " + safe(value));
  const money = (value: unknown) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value ?? 0)).replace(/[\u202f\u00a0]/g, " ") + " " + safe(document.currency, "");
  const total = items.reduce((sum, item) => sum + Number(item.line_total_ht ?? 0), 0);
  const documentTaxComplete = items.length > 0 && items.every((item) => item.tax_rate !== null && item.tax_rate !== undefined && item.line_tax_amount !== null && item.line_total_ttc !== null);
  const totalVat = documentTaxComplete ? items.reduce((sum, item) => sum + Number(item.line_tax_amount), 0) : null;
  const totalTtc = documentTaxComplete ? total + Number(totalVat) : null;
  const vatBreakdown: Array<{ rate: number; base: number; vat: number }> = documentTaxComplete ? (Object.values(items.reduce((groups: Record<number, { rate: number; base: number; vat: number }>, item) => {
    const rate = Number(item.tax_rate);
    const group = groups[rate] ?? { rate, base: 0, vat: 0 };
    group.base += Number(item.line_total_ht ?? 0);
    group.vat += Number(item.line_tax_amount ?? 0);
    groups[rate] = group;
    return groups;
  }, {})).sort((a, b) => a.rate - b.rate) as Array<{ rate: number; base: number; vat: number }>) : [];

  const companyName = safe(companySettings.company_name, "Entreprise non configurée");
  page.drawText(companyName, { x: margin, y, size: 20, font: bold, color: rgb(0.04, 0.16, 0.3) });
  page.drawText(title, { x: 350, y: y + 3, size: 10, font: bold, color: rgb(0.04, 0.16, 0.3) }); y -= 22;
  const companyAddress = [companySettings.registered_address, companySettings.postal_code, companySettings.city, companySettings.country].filter(Boolean).join(", ");
  if (companyAddress) textLine(companyAddress, { fontSize: 8 });
  const countryCode = String(companySettings.country_code ?? (String(companySettings.country ?? "").toLowerCase() === "france" ? "FR" : "")).toUpperCase();
  const companyIds = countryCode === "FR"
    ? [
        companySettings.siren ? "SIREN " + safe(companySettings.siren) : "",
        companySettings.siret ? "SIRET " + safe(companySettings.siret) : "",
        companySettings.vat_number ? "TVA " + safe(companySettings.vat_number) : "",
        companySettings.activity_code ? "Code activité " + safe(companySettings.activity_code) : "",
      ].filter(Boolean).join(" · ")
    : [
        companySettings.registration_number_label && companySettings.registration_number
          ? safe(companySettings.registration_number_label) + " " + safe(companySettings.registration_number)
          : "",
        companySettings.vat_number ? "Identifiant fiscal / TVA " + safe(companySettings.vat_number) : "",
        companySettings.activity_code ? "Code activité " + safe(companySettings.activity_code) : "",
      ].filter(Boolean).join(" · ");
  if (companyIds) textLine(companyIds, { fontSize: 7, color: rgb(0.38, 0.42, 0.46) });
  const companyContacts = [companySettings.contact_phone, companySettings.contact_email, companySettings.website].filter(Boolean).join(" · ");
  if (companyContacts) textLine(companyContacts, { fontSize: 7, color: rgb(0.38, 0.42, 0.46) });
  if (companySettings.legal_form || companySettings.share_capital || companySettings.registration_details) {
    textLine([companySettings.legal_form, companySettings.share_capital, companySettings.registration_details].filter(Boolean).join(" · "), { fontSize: 7, color: rgb(0.38, 0.42, 0.46) });
  }
  textLine("Référence : " + safe(reference), { font: bold, fontSize: 11 }); y -= 2;
  labelValue("Date du document", date(document.issue_date, companySettings.timezone || "UTC"));
  if (kind === "quote") { labelValue("Validité", date(document.valid_until, companySettings.timezone || "UTC")); labelValue("Statut", ({ brouillon: "Brouillon", envoye: "Envoyé", accepte: "Accepté", refuse: "Refusé", expire: "Expiré", annule: "Annulé" } as Record<string,string>)[document.status] ?? document.status); }
  else { labelValue("Échéance souhaitée", date(document.due_date, companySettings.timezone || "UTC")); textLine("PROJET — BROUILLON NON FISCAL — NON ÉMIS", { font: bold, fontSize: 11, color: rgb(0.72, 0.28, 0.08) }); }
  section("Client");
  labelValue("Nom / raison sociale", client?.legal_name || client?.display_name);
  if (client?.contact_name) labelValue("Contact", client.contact_name);
  labelValue("Adresse de facturation", [client?.billing_address, client?.billing_postal_code, client?.billing_city].filter(Boolean).join(", "));
  if (client?.phone) labelValue("Téléphone", client.phone);
  if (client?.email) labelValue("E-mail", client.email);
  section("Objet et détail");
  labelValue("Objet", document.subject);
  if (document.description) textLine(safe(document.description));
  if (kind === "invoice" && sourceQuote?.reference) labelValue("Devis accepté d’origine", sourceQuote.reference);

  const x = [margin, 245, 300, 355, 420, 485]; const widths = [195, 50, 50, 60, 60, 68];
  const drawTableHeader = () => {
    ensure(28); page.drawRectangle({ x: margin, y: y - 5, width: right - margin, height: 22, color: rgb(0.91, 0.94, 0.96) });
    const heads = ["Désignation", "Qté", "Unité", "P.U.", "Remise", "Total HT"];
    heads.forEach((h, i) => page.drawText(h, { x: x[i] + 3, y: y + 2, size: 7, font: bold, color: rgb(0.08, 0.15, 0.22) }));
    y -= 24;
  };
  section("Prestations et fournitures"); drawTableHeader();
  for (const item of items) {
    const descLines = wrap(safe(item.description), regular, 8, widths[0] - 8);
    const vatLine = item.tax_rate !== null && item.tax_rate !== undefined ? `Taxe ${Number(item.tax_rate)}% · ${money(item.line_tax_amount)} · TTC ${money(item.line_total_ttc)}` : "Taxe non renseignée — montant TTC non calculé";
    const rowHeight = Math.max(20, descLines.length * 10 + (vatLine ? 20 : 8)); ensure(rowHeight + 3);
    if (y < margin + rowHeight + 5) { newPage(); drawTableHeader(); }
    descLines.forEach((line, index) => page.drawText(line, { x: x[0] + 3, y: y - 7 - index * 10, size: 8, font: regular }));
    if (vatLine) page.drawText(vatLine, { x: x[0] + 3, y: y - 7 - descLines.length * 10, size: 7, font: regular, color: rgb(0.38, 0.42, 0.46) });
    const vals = [String(item.quantity), safe(item.unit, ""), money(item.unit_price), Number(item.discount_percent ?? 0) + "%", money(item.line_total_ht)];
    vals.forEach((v, index) => page.drawText(v, { x: x[index + 1] + 3, y: y - 7, size: 7, font: regular }));
    page.drawLine({ start: { x: margin, y: y - rowHeight }, end: { x: right, y: y - rowHeight }, thickness: 0.4, color: rgb(0.84, 0.86, 0.88) });
    y -= rowHeight;
  }
  ensure(70); y -= 8;
  page.drawText("TOTAL HORS TAXES", { x: 340, y, size: 10, font: bold, color: rgb(0.04, 0.16, 0.3) });
  page.drawText(money(total), { x: 465, y, size: 10, font: bold, color: rgb(0.04, 0.16, 0.3) }); y -= 18;
  if (documentTaxComplete) {
    page.drawText("RÉCAPITULATIF DES TAXES PAR TAUX (BASE HT / TAXE)", { x: 300, y, size: 8, font: bold, color: rgb(0.04, 0.16, 0.3) }); y -= 13;
    for (const group of vatBreakdown) {
      page.drawText(`${group.rate}% : ${money(group.base)} / ${money(group.vat)}`, { x: 320, y, size: 8, font: regular, color: rgb(0.2, 0.24, 0.28) });
      y -= 11;
    }
    page.drawText("TOTAL TAXES INDICATIVES", { x: 340, y, size: 9, font: bold, color: rgb(0.04, 0.16, 0.3) });
    page.drawText(money(totalVat), { x: 465, y, size: 9, font: bold, color: rgb(0.04, 0.16, 0.3) }); y -= 16;
    page.drawText("TOTAL TTC INDICATIF", { x: 340, y, size: 10, font: bold, color: rgb(0.04, 0.16, 0.3) });
    page.drawText(money(totalTtc), { x: 465, y, size: 10, font: bold, color: rgb(0.04, 0.16, 0.3) }); y -= 18;
    textLine(kind === "invoice" ? "Taux recopiés du devis accepté. Montants indicatifs ; validation fiscale requise avant émission." : "Taux issus du barème configuré par l’entreprise. Vérifiez leur application au dossier avant transmission.", { fontSize: 8 });
  } else {
    textLine("Taxes non calculables pour toutes les lignes : aucun taux n’a été supposé. Vérifiez le régime et les taux applicables.", { fontSize: 8 });
  }
  if (kind === "quote") {
    section("Conditions");
    labelValue("Règlement", document.payment_terms || companySettings.payment_terms || "À définir");
    labelValue("Exécution", document.delivery_terms || "À définir");
    if (document.status === "envoye") { y -= 8; textLine("BON POUR ACCORD — Nom : ____________________   Date : ______________", { font: bold }); textLine("Signature du client :"); y -= 45; page.drawLine({ start: { x: margin, y }, end: { x: 300, y }, thickness: 0.7, color: rgb(0.35, 0.35, 0.35) }); }
  } else {
    section("Informations de traçabilité");
    labelValue("Devis source", sourceQuote?.reference);
    labelValue("Échéance", date(document.due_date, companySettings.timezone || "UTC"));
    textLine("Ce projet interne ne constitue pas une facture fiscale et ne prouve aucun paiement.", { font: bold, fontSize: 8, color: rgb(0.72, 0.28, 0.08) });
  }
  ensure(32); y -= 10;
  page.drawLine({ start: { x: margin, y }, end: { x: right, y }, thickness: 0.6, color: rgb(0.7, 0.73, 0.76) }); y -= 14;
  const footerIds = [companySettings.company_name, companySettings.country_code === "FR" || String(companySettings.country ?? "").toLowerCase() === "france" ? (companySettings.siren ? "SIREN " + companySettings.siren : "") : (companySettings.registration_number_label && companySettings.registration_number ? companySettings.registration_number_label + " " + companySettings.registration_number : ""), companySettings.vat_number ? "Identifiant TVA / fiscal " + companySettings.vat_number : "", companySettings.activity_code ? "Code activité " + companySettings.activity_code : ""].filter(Boolean).join(" · ");
  if (footerIds) textLine(safe(footerIds), { fontSize: 7, color: rgb(0.38, 0.42, 0.46) });
  if (companySettings.legal_mentions) textLine(safe(companySettings.legal_mentions), { fontSize: 7, color: rgb(0.38, 0.42, 0.46) });
  textLine(kind === "invoice" ? "RÉFÉRENCE INTERNE — DOCUMENT NON ÉMIS — AUCUNE PREUVE DE PAIEMENT" : documentTaxComplete ? "Devis commercial — taxes indicatives calculées selon le barème configuré, à vérifier avant transmission" : "Devis commercial hors taxes — aucun taux de taxe supposé — régime fiscal à confirmer", { fontSize: 7, color: rgb(0.38, 0.42, 0.46) });

  const bytes = await pdf.save();
  const filename = (kind === "quote" ? "devis-" : "projet-facture-") + String(reference).replace(/[^a-zA-Z0-9_-]/g, "_") + ".pdf";
  return new Response(bytes as unknown as BodyInit, { status: 200, headers: { ...corsHeaders, "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="' + filename + '"', "Cache-Control": "no-store" } });
});
