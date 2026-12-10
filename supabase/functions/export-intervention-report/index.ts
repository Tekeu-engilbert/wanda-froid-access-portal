import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function safeText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Non renseigné";
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ").trim();
}

function safeTimeZone(value: unknown): string {
  const candidate = typeof value === "string" && value.trim() ? value.trim() : "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

function wrap(text: string, font: any, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });

  const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Connexion requise." });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json(503, { error: "Service d'export non configuré." });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide." });

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 2048) return json(413, { error: "Demande trop volumineuse." });
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: "Demande invalide." });
  }
  const reportId = typeof body.report_id === "string" ? body.report_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) return json(400, { error: "Identifiant de rapport invalide." });

  const [{ data: profile, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
    admin.from("profiles").select("actif").eq("id", auth.user.id).maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", auth.user.id),
  ]);
  if (profileError || rolesError) return json(503, { error: "Vérification des autorisations impossible." });
  const roleNames = (roles ?? []).map((item) => item.role);
  if (profile?.actif !== true) return json(403, { error: "Compte inactif." });

  const { data: report, error: reportError } = await admin
    .from("intervention_reports").select("*").eq("id", reportId).maybeSingle();
  if (reportError || !report) return json(404, { error: "Rapport introuvable." });

  const { data: intervention, error: interventionError } = await admin
    .from("interventions")
    .select("id,reference,title,description,intervention_type,status,planned_start,planned_end,assigned_technician_id,client_id,site_id,equipment_id")
    .eq("id", report.intervention_id).maybeSingle();
  if (interventionError || !intervention) return json(404, { error: "Intervention introuvable." });

  const officeRole = roleNames.some((role) => ["admin", "secretaire", "employe"].includes(role));
  const assignedTech = roleNames.includes("technicien") && intervention.assigned_technician_id === auth.user.id;
  if (!officeRole && !assignedTech) return json(403, { error: "Vous n'êtes pas autorisé à exporter ce rapport." });

  const { data: companySettings, error: companySettingsError } = await admin
    .from("company_settings")
    .select("company_name,country,activity_code,siren,siret,vat_number,registered_address,postal_code,city,legal_form,share_capital,registration_details,contact_phone,contact_email,website,legal_mentions,timezone")
    .eq("id", 1)
    .maybeSingle();
  if (companySettingsError || !companySettings) return json(503, { error: "Les paramètres de l’entreprise sont indisponibles. Contactez un administrateur." });
  const businessTimeZone = safeTimeZone(companySettings.timezone);

  const [{ data: client }, { data: site }, { data: equipment }] = await Promise.all([
    intervention.client_id ? admin.from("clients").select("display_name,legal_name").eq("id", intervention.client_id).maybeSingle() : Promise.resolve({ data: null }),
    intervention.site_id ? admin.from("client_sites").select("name,address,postal_code,city").eq("id", intervention.site_id).maybeSingle() : Promise.resolve({ data: null }),
    intervention.equipment_id ? admin.from("equipments").select("asset_code,designation,brand,model,serial_number").eq("id", intervention.equipment_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const { data: usedParts, error: usedPartsError } = await admin
    .from("intervention_part_usages")
    .select("quantity,unit_cost_ht,total_cost_ht,currency,status,spare_parts(reference,designation,unit)")
    .eq("intervention_id", intervention.id)
    .order("created_at", { ascending: true });
  if (usedPartsError) return json(502, { error: "Impossible de récupérer les pièces utilisées." });

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Bon d'intervention ${report.reference ?? intervention.reference ?? ""}`);
  pdf.setAuthor(companySettings.company_name || "Entreprise non configurée");
  pdf.setSubject("Rapport technique d'intervention");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [595.28, 841.89];
  const margin = 42;
  let page = pdf.addPage(pageSize);
  let y = pageSize[1] - margin;

  const ensureSpace = (height: number) => {
    if (y - height < margin + 24) {
      page = pdf.addPage(pageSize);
      y = pageSize[1] - margin;
    }
  };
  const line = (label: string, value: unknown) => {
    const text = `${label} : ${safeText(value)}`;
    const lines = wrap(text, regular, 9, pageSize[0] - margin * 2);
    ensureSpace(lines.length * 13 + 4);
    for (const item of lines) {
      page.drawText(item, { x: margin, y, size: 9, font: regular, color: rgb(0.16, 0.2, 0.25) });
      y -= 13;
    }
  };
  const section = (title: string) => {
    ensureSpace(32);
    y -= 8;
    page.drawText(title.toUpperCase(), { x: margin, y, size: 10, font: bold, color: rgb(0.05, 0.2, 0.35) });
    y -= 7;
    page.drawLine({ start: { x: margin, y }, end: { x: pageSize[0] - margin, y }, thickness: 0.7, color: rgb(0.78, 0.82, 0.86) });
    y -= 17;
  };
  const paragraph = (label: string, value: unknown) => {
    const content = safeText(value);
    ensureSpace(28);
    page.drawText(label, { x: margin, y, size: 9, font: bold, color: rgb(0.12, 0.16, 0.2) });
    y -= 13;
    for (const item of wrap(content, regular, 9, pageSize[0] - margin * 2)) {
      ensureSpace(14);
      page.drawText(item, { x: margin, y, size: 9, font: regular, color: rgb(0.16, 0.2, 0.25) });
      y -= 13;
    }
    y -= 5;
  };

  page.drawText(safeText(companySettings.company_name || "Votre entreprise"), { x: margin, y, size: 19, font: bold, color: rgb(0.04, 0.16, 0.3) });
  page.drawText("BON D'INTERVENTION", { x: 360, y: y + 2, size: 11, font: bold, color: rgb(0.04, 0.16, 0.3) });
  y -= 20;
  const companyAddress = [companySettings.registered_address, companySettings.postal_code, companySettings.city, companySettings.country].filter(Boolean).join(", ");
  if (companyAddress) line("Siège", companyAddress);
  const companyIds = [
    companySettings.siren ? "SIREN " + companySettings.siren : "",
    companySettings.siret ? "SIRET " + companySettings.siret : "",
    companySettings.vat_number ? "TVA " + companySettings.vat_number : "",
    companySettings.activity_code ? "NAF " + companySettings.activity_code : "",
  ].filter(Boolean).join(" · ");
  if (companyIds) line("Identifiants", companyIds);
  const companyContacts = [companySettings.contact_phone, companySettings.contact_email, companySettings.website].filter(Boolean).join(" · ");
  if (companyContacts) line("Contact entreprise", companyContacts);
  if (companySettings.legal_form || companySettings.share_capital || companySettings.registration_details) {
    line("Informations juridiques", [companySettings.legal_form, companySettings.share_capital, companySettings.registration_details].filter(Boolean).join(" · "));
  }
  y -= 8;
  line("Référence rapport", report.reference);
  line("Référence intervention", intervention.reference);
  line("Titre", intervention.title);
  line("Statut du rapport", report.status);
  line("Date de visite", report.visit_date);
  line("Horaires réels", `${report.arrival_time ?? "—"} à ${report.departure_time ?? "—"}`);
  const clockMinutes = (value: string | null) => {
    if (!value) return null;
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
  };
  const arrivalMinutes = clockMinutes(report.arrival_time);
  const departureMinutes = clockMinutes(report.departure_time);
  const grossMinutes = arrivalMinutes !== null && departureMinutes !== null ? Math.max(0, departureMinutes - arrivalMinutes) : null;
  const breakMinutes = Number(report.break_minutes ?? 0);
  const netMinutes = grossMinutes === null ? null : Math.max(0, grossMinutes - breakMinutes);
  const overtimeMinutes = Number(report.overtime_minutes ?? 0);
  const billableMinutes = report.billable_minutes == null ? netMinutes : Number(report.billable_minutes);
  const hoursLabel = (minutes: number | null) => minutes === null ? "Non renseigné" : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
  line("Durée de présence", hoursLabel(grossMinutes));
  line("Temps de pause", hoursLabel(breakMinutes));
  line("Temps travaillé net", hoursLabel(netMinutes));
  line("Heures supplémentaires (incluses dans le temps travaillé)", hoursLabel(overtimeMinutes));
  line("Temps facturable", hoursLabel(billableMinutes));
  line("Créneau prévu", `${new Date(intervention.planned_start).toLocaleString("fr-FR", { timeZone: businessTimeZone })} – ${new Date(intervention.planned_end).toLocaleString("fr-FR", { timeZone: businessTimeZone })}`);

  section("Client et site");
  line("Client", client?.display_name ?? client?.legal_name);
  line("Site", site?.name);
  line("Adresse", [site?.address, site?.postal_code, site?.city].filter(Boolean).join(", "));
  line("Contact client", report.client_contact_name);

  section("Équipement et intervenant");
  line("Équipement", equipment?.designation);
  line("Code matériel", equipment?.asset_code);
  line("Marque / modèle", [equipment?.brand, equipment?.model].filter(Boolean).join(" / "));
  line("N° de série", equipment?.serial_number);
  line("Type d'intervention", intervention.intervention_type);
  line("Technicien", report.technician_name);

  section("Pièces détachées utilisées");
  const activeParts = (usedParts ?? []).filter((item) => item.status === "active");
  const formatCost = (value: unknown, currency: string) =>
    `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)} ${currency}`;
  const currencyFor = (value: unknown) =>
    typeof value === "string" && /^[A-Z]{3}$/.test(value) ? value : "DEVISE NON RENSEIGNÉE";
  if ((usedParts ?? []).length === 0) line("Pièces", "Aucune pièce enregistrée.");
  for (const item of usedParts ?? []) {
    const part = Array.isArray(item.spare_parts) ? item.spare_parts[0] : item.spare_parts;
    const label = `${part?.reference ?? "Référence"} — ${part?.designation ?? "Pièce"}`;
    const currency = currencyFor(item.currency);
    line(item.status === "active" ? "Utilisée" : "Annulée", `${label} · ${item.quantity} ${part?.unit ?? "unité"} · ${formatCost(item.unit_cost_ht, currency)} HT/unité · ${formatCost(item.total_cost_ht, currency)} HT`);
  }
  // Ne jamais additionner des coûts exprimés dans des devises différentes.
  const totalsByCurrency = new Map<string, number>();
  for (const item of activeParts) {
    const currency = currencyFor(item.currency);
    totalsByCurrency.set(currency, (totalsByCurrency.get(currency) ?? 0) + Number(item.total_cost_ht));
  }
  if (totalsByCurrency.size === 0) line("Total des pièces actives HT", "0,00 — aucune pièce active.");
  else for (const [currency, total] of totalsByCurrency) {
    line(`Total des pièces actives HT (${currency})`, formatCost(total, currency));
  }

  section("Checklist technique");
  const checklist = Array.isArray(report.checklist) ? report.checklist as Array<Record<string, unknown>> : [];
  if (checklist.length === 0) line("Checklist", "Aucun contrôle enregistré.");
  for (const item of checklist) {
    const status = item.checked === true ? "Effectué" : "Non effectué";
    line(status, item.label);
    if (typeof item.comment === "string" && item.comment.trim()) paragraph("Observation", item.comment);
  }

  section("Diagnostic et travaux");
  paragraph("Constat et diagnostic", report.findings);
  paragraph("Travaux réalisés", report.work_done);
  paragraph("Pièces utilisées et quantités", report.parts_used);

  section("Mesures techniques");
  const measurements = report.measurements && typeof report.measurements === "object" ? report.measurements as Record<string, unknown> : {};
  const measurementNames: Record<string, string> = {
    high_pressure: "Haute pression (bar)", low_pressure: "Basse pression (bar)",
    room_temperature: "Température chambre (°C)", supply_temperature: "Température soufflage (°C)",
    compressor_amps: "Intensité compresseur (A)", other: "Autres mesures",
  };
  for (const [key, label] of Object.entries(measurementNames)) {
    if (measurements[key] !== undefined && measurements[key] !== "") line(label, measurements[key]);
  }
  line("Fluide frigorigène ajouté (kg)", report.refrigerant_added_kg);
  line("Fluide frigorigène récupéré (kg)", report.refrigerant_recovered_kg);
  line("Suite à donner", report.follow_up);
  paragraph("Recommandations", report.recommendations);
  paragraph("Observations / réserves client", report.client_comment);
  if (report.review_note) paragraph("Demande de correction", report.review_note);

  ensureSpace(95);
  y -= 10;
  page.drawLine({ start: { x: margin, y }, end: { x: pageSize[0] - margin, y }, thickness: 0.7, color: rgb(0.65, 0.69, 0.73) });
  y -= 22;
  page.drawText("Technicien intervenant", { x: margin, y, size: 9, font: bold });
  page.drawText("Représentant du client", { x: 310, y, size: 9, font: bold });
  y -= 48;
  page.drawLine({ start: { x: margin, y }, end: { x: 245, y }, thickness: 0.7, color: rgb(0.3, 0.3, 0.3) });
  page.drawLine({ start: { x: 310, y }, end: { x: 553, y }, thickness: 0.7, color: rgb(0.3, 0.3, 0.3) });
  y -= 14;
  page.drawText(safeText(report.technician_name), { x: margin, y, size: 8, font: regular });
  page.drawText(safeText(report.client_contact_name), { x: 310, y, size: 8, font: regular });
  y -= 22;
  if (companySettings.legal_mentions) {
    y -= 8;
    for (const item of wrap(safeText(companySettings.legal_mentions), regular, 7, pageSize[0] - margin * 2)) {
      ensureSpace(11);
      page.drawText(item, { x: margin, y, size: 7, font: regular, color: rgb(0.4, 0.4, 0.4) });
      y -= 10;
    }
  }
  y -= 8;
  page.drawText("Document généré depuis l'espace de gestion de l’entreprise. Les noms saisis ne constituent pas une signature électronique.", {
    x: margin, y, size: 7, font: regular, color: rgb(0.4, 0.4, 0.4),
  });

  const { data: files, error: listError } = await admin.storage.from("intervention-attachments").list(report.id, { limit: 30, sortBy: { column: "created_at", order: "asc" } });
  if (listError) return json(502, { error: "Impossible de récupérer les annexes privées." });
  let totalBytes = 0;
  let mergedPdfs = 0;
  let embeddedImages = 0;
  const omittedAttachments: string[] = [];
  const visibleFiles = (files ?? []).filter((item) => item.name && !item.name.startsWith("."));
  for (const [index, file] of visibleFiles.entries()) {
    const path = `${report.id}/${file.name}`;
    const { data: blob, error: downloadError } = await admin.storage.from("intervention-attachments").download(path);
    if (downloadError || !blob) { omittedAttachments.push(file.name + " (lecture impossible)"); continue; }
    if (totalBytes + blob.size > 24 * 1024 * 1024) {
      omittedAttachments.push(file.name + " (limite de 24 Mo atteinte)");
      omittedAttachments.push(...visibleFiles.slice(index + 1).map((item) => item.name + " (non traité : limite de taille)"));
      break;
    }
    totalBytes += blob.size;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mime = file.metadata?.mimetype ?? "";
    try {
      if (mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const source = await PDFDocument.load(bytes, { updateMetadata: false });
        const copied = await pdf.copyPages(source, source.getPageIndices());
        for (const copiedPage of copied) pdf.addPage(copiedPage);
        mergedPdfs += 1;
      } else if (mime === "image/jpeg" || /\.jpe?g$/i.test(file.name) || mime === "image/png" || /\.png$/i.test(file.name)) {
        const image = mime === "image/png" || /\.png$/i.test(file.name) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const imagePage = pdf.addPage(pageSize);
        imagePage.drawText(file.name.split("__")[0].toUpperCase() + " · PHOTOGRAPHIE", {
          x: margin, y: pageSize[1] - margin, size: 9, font: bold, color: rgb(0.05, 0.2, 0.35),
        });
        const scale = Math.min((pageSize[0] - margin * 2) / image.width, (pageSize[1] - margin * 2 - 28) / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        imagePage.drawImage(image, { x: (pageSize[0] - width) / 2, y: (pageSize[1] - height) / 2 - 10, width, height });
        embeddedImages += 1;
      } else {
        omittedAttachments.push(file.name + " (format non pris en charge pour la fusion)");
      }
    } catch (error) {
      console.warn("Attachment omitted from merged PDF:", file.name, error instanceof Error ? error.message : "invalid file");
      omittedAttachments.push(file.name + " (fichier illisible ou endommagé)");
    }
  }
  if (visibleFiles.length >= 30) omittedAttachments.push("D’autres fichiers peuvent exister : la liste est limitée à 30 pièces jointes.");
  if (omittedAttachments.length) {
    const notePage = pdf.addPage(pageSize);
    let noteY = pageSize[1] - margin;
    notePage.drawText("ANNEXES NON INTÉGRÉES", { x: margin, y: noteY, size: 13, font: bold, color: rgb(0.65, 0.25, 0.08) });
    noteY -= 28;
    notePage.drawText("Les fichiers suivants restent dans l’espace privé et doivent être transmis séparément :", { x: margin, y: noteY, size: 9, font: regular });
    noteY -= 24;
    for (const item of omittedAttachments) {
      for (const itemLine of wrap("• " + item, regular, 8, pageSize[0] - margin * 2)) {
        if (noteY < margin + 20) break;
        notePage.drawText(itemLine, { x: margin, y: noteY, size: 8, font: regular });
        noteY -= 12;
      }
    }
  }

  const output = await pdf.save();
  const filename = `RAPPORT-${String(report.reference ?? intervention.reference ?? "rapport").replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`;
  return new Response(output as unknown as BodyInit, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Merged-Pdf-Annexes": String(mergedPdfs),
      "X-Embedded-Photos": String(embeddedImages),
    },
  });
});
