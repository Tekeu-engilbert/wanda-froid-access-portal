import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileText, Paperclip, Printer, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { useRole } from "@/lib/role-context";
import { company } from "@/lib/company";
import { formatBusinessDateTimeLocal, getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Intervention = Tables<"interventions">;
type Report = Tables<"intervention_reports"> & { break_minutes?: number; overtime_minutes?: number; billable_minutes?: number | null };
type Measurements = Record<string, string>;
type ChecklistItem = { id: string; label: string; required: boolean; checked: boolean; comment?: string };
const emptyMeasurements: Measurements = {
  refrigerant_code: "",
  high_pressure: "", low_pressure: "", room_temperature: "",
  supply_temperature: "", compressor_amps: "", other: "",
};
const measurementLabels: Record<string, string> = {
  refrigerant_code: "Fluide frigorigène (code, ex. R-410A)",
  high_pressure: "Haute pression (bar)", low_pressure: "Basse pression (bar)",
  room_temperature: "Température chambre (°C)", supply_temperature: "Température soufflage (°C)",
  compressor_amps: "Intensité compresseur (A)", other: "Autres mesures",
};
const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export function RealInterventionReport({ intervention, clientName, siteName, siteAddress, equipmentName, equipmentCategory = "Autre", technicianName }: { intervention: Intervention; clientName?: string; siteName?: string; siteAddress?: string; equipmentName?: string; equipmentCategory?: string; technicianName?: string }) {
  useCompanyTimezone();
  const { roles } = useRole();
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
  const [form, setForm] = useState({
    visit_date: formatBusinessDateTimeLocal(new Date()).date,
    arrival_time: "", departure_time: "", break_minutes: "0", overtime_minutes: "0", billable_minutes: "", technician_name: "",
    findings: "", work_done: "", measurements: emptyMeasurements,
    parts_used: "", refrigerant_added_kg: "0", refrigerant_recovered_kg: "0",
    follow_up: "Aucune", recommendations: "", client_contact_name: "", client_comment: "",
  });
  const [initialized, setInitialized] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const { data: user } = useQuery({
    queryKey: ["auth", "current-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error("Session expirée.");
      return data.user;
    },
    staleTime: 60_000,
  });
  const canReadReport = roles.includes("admin") || roles.includes("secretaire")
    || (roles.includes("technicien") && intervention.assigned_technician_id === user?.id);
  const reportQuery = useQuery({
    queryKey: ["business", "interventions", intervention.id, "report"],
    enabled: canReadReport,
    queryFn: async () => {
      const { data, error } = await supabase.from("intervention_reports").select("*").eq("intervention_id", intervention.id).maybeSingle();
      if (error) throw error;
      return data as Report | null;
    },
  });
  const report = reportQuery.data;
  const refrigerantMovementsQuery = useQuery({
    queryKey: ["business", "equipment", intervention.equipment_id, "refrigerant-movements"],
    enabled: !!intervention.equipment_id && canReadReport,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("equipment_refrigerant_movements")
        .select("id,refrigerant_code,added_kg,recovered_kg,occurred_on,created_at,report_id")
        .eq("equipment_id", intervention.equipment_id)
        .order("occurred_on", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as Array<{id:string;refrigerant_code:string;added_kg:number;recovered_kg:number;occurred_on:string;created_at:string;report_id:string}>;
    },
  });
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const checklistTemplateQuery = useQuery({
    queryKey: ["business", "intervention-checklist-template", equipmentCategory],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("intervention_checklist_templates")
        .select("id,equipment_category,title,items").eq("equipment_category", equipmentCategory).eq("active", true).maybeSingle();
      if (error) throw error;
      return data as { id: string; equipment_category: string; title: string; items: Array<{id:string;label:string;required?:boolean}> } | null;
    },
  });
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const [attachmentCategory, setAttachmentCategory] = useState("autre");
  const attachmentCategoryLabels: Record<string, string> = { avant: "Photo avant intervention", apres: "Photo après intervention", document: "Document technique", justificatif: "Justificatif", autre: "Autre fichier" };
  const attachmentsQuery = useQuery({
    queryKey: ["business", "interventions", intervention.id, "report-attachments", report?.id],
    queryFn: async () => {
      if (!report) return [];
      const { data, error } = await supabase.storage.from("intervention-attachments").list(report.id, {
        limit: 100,
        sortBy: { column: "created_at", order: "asc" },
      });
      if (error) throw error;
      return Promise.all(data.filter((item) => item.name && !item.name.startsWith(".")).map(async (item) => {
        const { data: signed, error: signedError } = await supabase.storage.from("intervention-attachments").createSignedUrl(`${report.id}/${item.name}`, 300);
        return { ...item, signedUrl: signedError ? null : signed?.signedUrl ?? null };
      }));
    },
    enabled: !!report,
  });
  const uploadAttachment = useMutation({
    mutationFn: async (file: File) => {
      if (!report || !canEditDraft) throw new Error("Seul le technicien affecté peut joindre un fichier au brouillon.");
      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!allowedTypes.includes(file.type)) throw new Error("Format accepté : JPG, PNG, WebP ou PDF.");
      if (file.size > 8 * 1024 * 1024) throw new Error("Chaque fichier doit peser 8 Mo maximum.");
      const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "pdf";
      const path = `${report.id}/${attachmentCategory}__${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("intervention-attachments").upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions", intervention.id, "report-attachments", report?.id] });
      toast.success("Pièce jointe ajoutée au rapport.");
      if (attachmentInputRef.current) attachmentInputRef.current.value = "";
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Téléversement impossible."),
  });
  const deleteAttachment = useMutation({
    mutationFn: async (name: string) => {
      if (!report || !canEditDraft) throw new Error("La suppression est réservée au technicien affecté tant que le rapport est en brouillon.");
      const { error } = await supabase.storage.from("intervention-attachments").remove([`${report.id}/${name}`]);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions", intervention.id, "report-attachments", report?.id] });
      toast.success("Pièce jointe supprimée.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Suppression impossible."),
  });
  const openAttachment = async (name: string) => {
    if (!report) return;
    const { data, error } = await supabase.storage.from("intervention-attachments").createSignedUrl(`${report.id}/${name}`, 60);
    if (error) {
      toast.error("Impossible d'ouvrir cette pièce jointe.");
      return;
    }
    window.location.assign(data.signedUrl);
  };

  const exportMergedPdf = async () => {
    if (!report || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) throw new Error("Session expirée. Reconnectez-vous.");
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-intervention-report`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ report_id: report.id }),
      });
      if (!response.ok) {
        let message = "La génération du dossier PDF a échoué.";
        try {
          const payload = await response.json() as { error?: string };
          if (payload.error) message = payload.error;
        } catch { /* réponse d'erreur non JSON */ }
        throw new Error(message);
      }
      const blob = await response.blob();
      if (blob.type !== "application/pdf" || blob.size === 0) throw new Error("Le fichier PDF généré est invalide.");
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `RAPPORT-${(report.reference || intervention.reference).replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success("Dossier PDF complet téléchargé.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export PDF impossible.");
    } finally {
      setIsExportingPdf(false);
    }
  };
  useEffect(() => {
    if (!report || initialized || checklistTemplateQuery.isPending) return;
    const m = report.measurements && typeof report.measurements === "object" && !Array.isArray(report.measurements)
      ? report.measurements as Record<string, Json> : {};
    setForm({
      visit_date: report.visit_date,
      arrival_time: report.arrival_time?.slice(0, 5) ?? "",
      departure_time: report.departure_time?.slice(0, 5) ?? "",
      break_minutes: String(report.break_minutes ?? 0),
      overtime_minutes: String(report.overtime_minutes ?? 0),
      billable_minutes: report.billable_minutes == null ? "" : String(report.billable_minutes),
      technician_name: report.technician_name ?? "",
      findings: report.findings, work_done: report.work_done,
      measurements: Object.fromEntries(Object.keys(emptyMeasurements).map((key) => [key, typeof m[key] === "string" ? m[key] as string : ""])),
      parts_used: report.parts_used,
      refrigerant_added_kg: String(report.refrigerant_added_kg),
      refrigerant_recovered_kg: String(report.refrigerant_recovered_kg),
      follow_up: report.follow_up ?? "Aucune",
      recommendations: report.recommendations ?? "",
      client_contact_name: report.client_contact_name ?? "",
      client_comment: report.client_comment ?? "",
    });
    const savedChecklist = Array.isArray((report as any).checklist) ? (report as any).checklist as ChecklistItem[] : [];
    const defaults = (checklistTemplateQuery.data?.items ?? []).map((item) => ({ ...item, required: item.required !== false, checked: false }));
    setChecklist(savedChecklist.length ? savedChecklist : defaults);
    setInitialized(true);
  }, [report, initialized, checklistTemplateQuery.data, checklistTemplateQuery.isPending]);

  useEffect(() => {
    if (reportQuery.isPending || report || initialized || !checklistTemplateQuery.data) return;
    setChecklist(checklistTemplateQuery.data.items.map((item) => ({ ...item, required: item.required !== false, checked: false })));
    setInitialized(true);
  }, [reportQuery.isPending, report, initialized, checklistTemplateQuery.data]);
  const isReviewer = roles.includes("admin") || roles.includes("secretaire");
  const isAssignedTechnician = roles.includes("technicien") && intervention.assigned_technician_id === user?.id;
  const canEditDraft = isAssignedTechnician && (!report || ["brouillon", "a_corriger"].includes(report.status));
  const canSubmit = canEditDraft && ["en_route", "en_cours", "en_attente", "terminee"].includes(intervention.status);
  const canReview = isReviewer && report?.status === "soumis";
  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));
  const payload = useMemo(() => ({
    visit_date: form.visit_date,
    arrival_time: form.arrival_time || null,
    departure_time: form.departure_time || null,
    break_minutes: Math.max(0, Math.trunc(Number(form.break_minutes) || 0)),
    overtime_minutes: Math.max(0, Math.trunc(Number(form.overtime_minutes) || 0)),
    billable_minutes: form.billable_minutes.trim() === "" ? null : Math.max(0, Math.trunc(Number(form.billable_minutes))),
    technician_name: form.technician_name.trim() || null,
    findings: form.findings.trim(),
    work_done: form.work_done.trim(),
    measurements: form.measurements as unknown as Json,
    checklist: checklist as unknown as Json,
    parts_used: form.parts_used.trim(),
    refrigerant_added_kg: Number(form.refrigerant_added_kg),
    refrigerant_recovered_kg: Number(form.refrigerant_recovered_kg),
    follow_up: form.follow_up || null,
    recommendations: form.recommendations.trim() || null,
    client_contact_name: form.client_contact_name.trim() || null,
    client_comment: form.client_comment.trim() || null,
  }), [form, checklist]);
  const save = useMutation({
    mutationFn: async (submit: boolean) => {
      if (!user?.id) throw new Error("Session utilisateur indisponible.");
      if (!canEditDraft) throw new Error("Seul le technicien affecté peut modifier ce brouillon.");
      if (!form.visit_date || !Number.isFinite(payload.refrigerant_added_kg) || payload.refrigerant_added_kg < 0 ||
        !Number.isFinite(payload.refrigerant_recovered_kg) || payload.refrigerant_recovered_kg < 0) {
        throw new Error("Vérifiez la date et les quantités de fluide.");
      }
      if (submit && checklist.some((item) => item.required && !item.checked)) throw new Error("Cochez tous les contrôles obligatoires de la checklist avant de soumettre.");
      if (submit) { const toMinutes = (value: string) => { const [h,m] = value.split(":").map(Number) as [number, number, number]; return h * 60 + m; }; const gross = toMinutes(form.departure_time) - toMinutes(form.arrival_time); const breaks = Number(form.break_minutes || 0); const overtime = Number(form.overtime_minutes || 0); const billable = form.billable_minutes.trim() === "" ? gross - breaks : Number(form.billable_minutes); if (![breaks,overtime,billable].every(Number.isInteger) || breaks < 0 || overtime < 0 || billable < 0 || breaks > gross || overtime > gross - breaks || billable > gross - breaks) throw new Error("Vérifiez les pauses, heures supplémentaires et heures facturables : elles doivent rester cohérentes avec la durée de présence."); }
      if (submit && (!form.arrival_time || !form.departure_time || form.departure_time <= form.arrival_time ||
        form.technician_name.trim().length < 2 || form.findings.trim().length < 10 || form.work_done.trim().length < 10)) {
        throw new Error("Pour soumettre : renseignez les heures, le nom du technicien, un constat et les travaux (10 caractères minimum).");
      }
      if (report) {
        const { error } = await supabase.from("intervention_reports").update({ ...payload, status: submit ? "soumis" : report.status === "a_corriger" ? "a_corriger" : "brouillon" } as any).eq("id", report.id);
        if (error) throw error;
      } else {
        const { data: created, error: insertError } = await supabase.from("intervention_reports").insert({
          ...payload, intervention_id: intervention.id, status: "brouillon",
        } as any).select("id").single();
        if (insertError) throw insertError;
        if (submit) {
          const { error: submitError } = await supabase.from("intervention_reports")
            .update({ status: "soumis" }).eq("id", created.id);
          if (submitError) throw submitError;
        }
      }
    },
    onSuccess: async (_, submitted) => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions", intervention.id, "report"] });
      toast.success(submitted ? "Rapport soumis pour validation." : "Brouillon enregistré dans la base partagée.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Enregistrement impossible."),
  });
  const review = useMutation({
    mutationFn: async () => {
      if (!report || !canReview || !user?.id) throw new Error("Vous ne pouvez pas valider ce rapport.");
      const { error } = await supabase.from("intervention_reports").update({ status: "valide", reviewed_by: user.id, review_note: null }).eq("id", report.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions", intervention.id, "report"] });
      toast.success("Rapport validé.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Validation impossible."),
  });
  const requestCorrection = useMutation({
    mutationFn: async () => {
      if (!report || !canReview || !user?.id) throw new Error("Vous ne pouvez pas demander une correction.");
      if (reviewNote.trim().length < 5) throw new Error("Précisez les corrections attendues (5 caractères minimum).");
      const { error } = await supabase.from("intervention_reports").update({ status: "a_corriger", reviewed_by: user.id, review_note: reviewNote.trim() }).eq("id", report.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions", intervention.id, "report"] });
      setReviewNote("");
      toast.success("Rapport retourné au technicien pour correction.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Demande de correction impossible."),
  });

  if (reportQuery.isPending) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Chargement du rapport terrain…</CardContent></Card>;
  if (reportQuery.isError) return <Card><CardContent className="p-5 text-sm text-destructive">Impossible de charger le rapport terrain : {reportQuery.error.message}</CardContent></Card>;

  const readOnly = !canEditDraft;
  const input = (label: string, key: keyof typeof form, type = "text") => (
    <label className="block space-y-1 text-sm"><span className="font-medium">{label}</span>
      <input className={fieldClass} type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.001" : undefined} inputMode={type === "number" ? "decimal" : undefined} value={form[key] as string} readOnly={readOnly} onChange={(e) => updateField(key, e.target.value as never)} />
    </label>
  );
  return <Card>
    <CardContent className="space-y-4 p-5">
      <div className="hidden border-b-2 border-navy pb-3 print:block">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-navy">{companyProfile["company_name"] || company.name}</h1>
            {(companyProfile["registered_address"] || companyProfile["city"]) && <p className="text-xs text-muted-foreground">{[companyProfile["registered_address"], companyProfile["postal_code"], companyProfile["city"], companyProfile["country"]].filter(Boolean).join(", ")}</p>}
            <p className="text-xs text-muted-foreground">SIREN : {companyProfile["siren"] || company.siren} · SIRET : {companyProfile["siret"] || company.siret}</p>
            <p className="text-xs text-muted-foreground">TVA : {companyProfile["vat_number"] || company.vatNumber} · NAF : {companyProfile["activity_code"] || company.activityCode}</p>
            {(companyProfile["contact_phone"] || companyProfile["contact_email"]) && <p className="text-xs text-muted-foreground">{[companyProfile["contact_phone"], companyProfile["contact_email"]].filter(Boolean).join(" · ")}</p>}
            {(companyProfile["legal_form"] || companyProfile["share_capital"]) && <p className="text-xs text-muted-foreground">{[companyProfile["legal_form"], companyProfile["share_capital"]].filter(Boolean).join(" · ")}</p>}
          </div>
          <div className="text-right"><h2 className="font-bold">BON D’INTERVENTION</h2><p className="text-sm">{intervention.reference}</p><p className="text-xs text-muted-foreground">Édité le {new Date().toLocaleDateString("fr-FR", { timeZone: getBusinessTimeZone() })}</p></div>
        </div>
        <p className="mt-3 text-sm font-semibold">{intervention.title}</p>
        <p className="text-xs text-muted-foreground">Créneau prévu : {new Date(intervention.planned_start).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })} – {new Date(intervention.planned_end).toLocaleTimeString("fr-FR", { timeZone: getBusinessTimeZone(), hour: "2-digit", minute: "2-digit" })}</p>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs"><p><strong>Client :</strong> {clientName || "Non renseigné"}</p><p><strong>Site :</strong> {siteName || "Non renseigné"}</p><p><strong>Adresse :</strong> {siteAddress || "Non renseignée"}</p><p><strong>Équipement :</strong> {equipmentName || "Non précisé"}</p><p><strong>Technicien :</strong> {technicianName || "Non affecté"}</p><p><strong>Type :</strong> {intervention.intervention_type}</p></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /><h2 className="font-semibold text-navy">Rapport terrain / bon d’intervention</h2></div>
        <div className="flex flex-wrap items-center gap-2">
          {report && <Badge variant={report.status === "valide" ? "default" : report.status === "soumis" ? "secondary" : report.status === "a_corriger" ? "destructive" : "outline"}>{report.status === "valide" ? "Validé" : report.status === "soumis" ? "Soumis" : report.status === "a_corriger" ? "À corriger" : "Brouillon"}</Badge>}
          {report?.reference && <Badge variant="outline">{report.reference}</Badge>}
        </div>
      </div>
      {!report && !isAssignedTechnician && <p className="text-sm text-muted-foreground">Aucun rapport n’a encore été créé par le technicien affecté.</p>}
      {report && <p className="text-xs text-muted-foreground">Créé le {new Date(report.created_at).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })}{report.submitted_at ? " · Soumis le " + new Date(report.submitted_at).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() }) : ""}{report.reviewed_at ? " · Validé le " + new Date(report.reviewed_at).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() }) : ""}</p>}
      {(canEditDraft || report) && <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {input("Date de visite", "visit_date", "date")}
          {input("Heure d’arrivée réelle", "arrival_time", "time")}
          {input("Heure de départ réelle", "departure_time", "time")}
          {input("Temps de pause (minutes)", "break_minutes", "number")}
          {input("Heures supplémentaires (minutes)", "overtime_minutes", "number")}
          {input("Temps facturable (minutes, vide = automatique)", "billable_minutes", "number")}
          {input("Nom du technicien", "technician_name")}
          {input("Nom du représentant client", "client_contact_name")}
          {input("Fluide ajouté (kg)", "refrigerant_added_kg", "number")}
          {input("Fluide récupéré (kg)", "refrigerant_recovered_kg", "number")}
        </div>
        <section className="space-y-3 rounded-lg border p-4">
          <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">La durée travaillée nette est calculée à partir des heures réelles moins les pauses. Les heures supplémentaires sont suivies séparément et incluses dans le temps travaillé. Si le temps facturable reste vide, il est égal au temps travaillé net.</div>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Checklist technique — {checklistTemplateQuery.data?.title ?? equipmentCategory}</h3><p className="text-xs text-muted-foreground">Contrôles adaptés à la catégorie de l’équipement. Les contrôles obligatoires doivent être cochés avant soumission.</p></div><span className="text-xs font-medium">{checklist.filter((item) => item.checked).length}/{checklist.length} contrôles</span></div>
          {checklistTemplateQuery.isPending ? <p className="text-xs text-muted-foreground">Chargement de la checklist…</p> : checklistTemplateQuery.isError ? <p className="text-xs text-destructive">Impossible de charger la checklist technique.</p> : checklist.length === 0 ? <p className="text-xs text-muted-foreground">Aucun contrôle configuré pour cette catégorie.</p> : <div className="space-y-2">{checklist.map((item,index) => <label key={item.id} className="flex items-start gap-2 rounded-md bg-muted/30 p-2 text-sm"><input type="checkbox" className="mt-1" checked={item.checked} disabled={readOnly} onChange={(event) => setChecklist((current) => current.map((entry,i) => i === index ? { ...entry, checked: event.target.checked } : entry))} /><span className="flex-1">{item.label}{item.required && <span className="ml-1 text-xs text-destructive">Obligatoire</span>}</span><span className="text-xs text-muted-foreground">{item.checked ? "Effectué" : "À faire"}</span></label>)}</div>}
        </section>
        <label className="block space-y-1 text-sm"><span className="font-medium">Constat et diagnostic</span><textarea className={fieldClass} rows={3} readOnly={readOnly} value={form.findings} onChange={(e) => updateField("findings", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Travaux réalisés</span><textarea className={fieldClass} rows={3} readOnly={readOnly} value={form.work_done} onChange={(e) => updateField("work_done", e.target.value)} /></label>
        <div className="space-y-2"><p className="text-sm font-semibold">Mesures techniques</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(measurementLabels).map(([key, label]) => <label key={key} className="block space-y-1 text-sm"><span>{label}</span><input className={fieldClass} value={form.measurements[key] ?? ""} readOnly={readOnly} onChange={(e) => updateField("measurements", { ...form.measurements, [key]: e.target.value })} /></label>)}</div></div>
        {intervention.equipment_id && <section className="space-y-2 rounded-lg border p-4">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Historique des fluides — équipement</h3><Badge variant="outline">GMAO</Badge></div>
          {refrigerantMovementsQuery.isPending ? <p className="text-xs text-muted-foreground">Chargement de l’historique des fluides…</p>
            : refrigerantMovementsQuery.isError ? <p className="text-xs text-destructive">Impossible de charger l’historique des fluides.</p>
            : refrigerantMovementsQuery.data?.length ? <div className="space-y-2">{refrigerantMovementsQuery.data.map((movement) => <div key={movement.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-sm">
              <div><p className="font-medium">{movement.refrigerant_code} · {new Date(movement.occurred_on + "T12:00:00").toLocaleDateString("fr-FR", { timeZone: getBusinessTimeZone() })}</p><p className="text-xs text-muted-foreground">Rapport validé · {movement.report_id.slice(0, 8)}</p></div>
              <div className="text-right text-xs tabular-nums"><p>Ajouté : {Number(movement.added_kg).toLocaleString("fr-FR")} kg</p><p>Récupéré : {Number(movement.recovered_kg).toLocaleString("fr-FR")} kg</p></div>
            </div>)}</div>
            : <p className="text-xs text-muted-foreground">Aucun mouvement de fluide validé n’est encore enregistré pour cet équipement.</p>}
          <p className="text-xs text-muted-foreground">Seuls les mouvements issus d’un rapport validé apparaissent ici. Cet historique ne remplace pas le relevé de charge installée.</p>
        </section>}
        <label className="block space-y-1 text-sm"><span className="font-medium">Pièces utilisées et quantités</span><textarea className={fieldClass} rows={2} readOnly={readOnly} value={form.parts_used} onChange={(e) => updateField("parts_used", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Suite à donner</span><select className={fieldClass} value={form.follow_up} disabled={readOnly} onChange={(e) => updateField("follow_up", e.target.value)}>{["Aucune","Devis à établir","Nouvelle intervention","Surveillance","Pièce à commander","Intervention sous garantie"].map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Recommandations</span><textarea className={fieldClass} rows={2} readOnly={readOnly} value={form.recommendations} onChange={(e) => updateField("recommendations", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Observations / réserves du client</span><textarea className={fieldClass} rows={2} readOnly={readOnly} value={form.client_comment} onChange={(e) => updateField("client_comment", e.target.value)} /></label>
        <section className="space-y-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Paperclip className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Photos et documents du rapport</h3></div>
            {canEditDraft && report && <div className="flex flex-wrap items-center gap-2"><select aria-label="Catégorie du fichier" className={fieldClass + " w-auto"} value={attachmentCategory} onChange={(event) => setAttachmentCategory(event.target.value)}>{Object.entries(attachmentCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><Button type="button" variant="outline" size="sm" disabled={uploadAttachment.isPending} onClick={() => attachmentInputRef.current?.click()}><Upload className="mr-2 h-4 w-4" />Ajouter un fichier</Button></div>}
            <input ref={attachmentInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) uploadAttachment.mutate(file); }} />
          </div>
          {!report && canEditDraft && <p className="text-xs text-muted-foreground">Enregistrez d’abord le brouillon pour pouvoir y joindre des photos ou documents.</p>}
          {attachmentsQuery.isPending && <p className="text-xs text-muted-foreground">Chargement des pièces jointes…</p>}
          {attachmentsQuery.isError && <p className="text-xs text-destructive">Impossible de charger les pièces jointes.</p>}
          {attachmentsQuery.data?.length === 0 && <p className="text-xs text-muted-foreground">Aucun fichier joint pour le moment.</p>}
          {attachmentsQuery.data?.map((file) => (
            <div key={file.id ?? file.name} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2">
              <div className="flex min-w-0 items-center gap-3">{file.metadata?.mimetype?.startsWith("image/") && file.signedUrl && <img src={file.signedUrl} alt="Aperçu de la pièce jointe" loading="lazy" className="h-14 w-14 rounded-md border object-cover" />}<div className="min-w-0"><p className="truncate text-sm font-medium">{attachmentCategoryLabels[file.name.split("__")[0]] ?? "Fichier joint"} · {file.name.includes("__") ? file.name.split("__").slice(1).join("__") : file.name}</p><p className="text-xs text-muted-foreground">{typeof file.metadata?.size === "number" ? `${(file.metadata.size / 1024 / 1024).toFixed(2)} Mo` : "Fichier privé"}{file.metadata?.mimetype === "application/pdf" ? " · PDF" : ""}</p></div></div>
              <div className="flex items-center gap-1 print:hidden">
                <Button type="button" size="sm" variant="outline" onClick={() => void openAttachment(file.name)}><Download className="mr-1 h-3.5 w-3.5" />Ouvrir</Button>
                {canEditDraft && <Button type="button" size="icon" variant="ghost" aria-label={`Supprimer ${file.name}`} disabled={deleteAttachment.isPending} onClick={() => deleteAttachment.mutate(file.name)}><Trash2 className="h-4 w-4" /></Button>}
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground print:hidden">Formats acceptés : JPG, PNG, WebP et PDF · 8 Mo maximum par fichier. Stockage privé ; accès réservé aux profils autorisés. Les fichiers ne sont plus modifiables après soumission.</p>
          {attachmentsQuery.data && attachmentsQuery.data.some((file) => file.metadata?.mimetype?.startsWith("image/") && file.signedUrl) && <div className="hidden print:block print:break-inside-avoid"><h3 className="mb-2 text-sm font-semibold">Photographies de l’intervention</h3><div className="grid grid-cols-2 gap-3">{attachmentsQuery.data.filter((file) => file.metadata?.mimetype?.startsWith("image/") && file.signedUrl).map((file) => <figure key={file.name} className="break-inside-avoid"><img src={file.signedUrl!} alt={attachmentCategoryLabels[file.name.split("__")[0]] ?? "Photo de l’intervention"} className="max-h-64 w-full rounded border object-contain" /><figcaption className="mt-1 text-xs">{attachmentCategoryLabels[file.name.split("__")[0]] ?? "Photo"}</figcaption></figure>)}</div></div>}
          {attachmentsQuery.data && attachmentsQuery.data.some((file) => file.metadata?.mimetype === "application/pdf") && <div className="hidden print:block"><h3 className="mb-1 text-sm font-semibold">Documents annexés</h3><ul className="list-disc pl-5 text-xs">{attachmentsQuery.data.filter((file) => file.metadata?.mimetype === "application/pdf").map((file) => <li key={file.name}>{attachmentCategoryLabels[file.name.split("__")[0]] ?? "Document"} · {file.name.split("__").slice(1).join("__") || "Document PDF"} (PDF joint séparément)</li>)}</ul></div>}
        </section>
        <div className="flex flex-wrap gap-2 print:hidden">
          {canEditDraft && <><Button type="button" variant="outline" disabled={save.isPending} onClick={() => save.mutate(false)}><Save className="mr-2 h-4 w-4" />Enregistrer brouillon</Button><Button type="button" disabled={save.isPending || !canSubmit} onClick={() => save.mutate(true)}><CheckCircle2 className="mr-2 h-4 w-4" />Soumettre le rapport</Button></>}
          {canReview && <div className="w-full space-y-2 rounded-md border p-3">
            <label className="block space-y-1 text-sm"><span className="font-medium">Motif de correction (si nécessaire)</span><textarea className={fieldClass} rows={2} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Décrivez précisément les éléments à compléter ou corriger…" /></label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={review.isPending || requestCorrection.isPending} onClick={() => review.mutate()}><CheckCircle2 className="mr-2 h-4 w-4" />Valider le rapport</Button>
              <Button type="button" variant="outline" disabled={review.isPending || requestCorrection.isPending || reviewNote.trim().length < 5} onClick={() => requestCorrection.mutate()}>Demander une correction</Button>
            </div>
          </div>}
          {report && <><Button type="button" variant="default" disabled={isExportingPdf} onClick={() => void exportMergedPdf()}><Download className="mr-2 h-4 w-4" />{isExportingPdf ? "Préparation du PDF…" : "Télécharger le dossier PDF complet"}</Button><Button type="button" variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Imprimer le rapport</Button></>}
        </div>
      </div>}
      {!isAssignedTechnician && !report && <p className="text-xs text-muted-foreground">La création du rapport est réservée au technicien affecté à cette intervention.</p>}
      {report && report.status === "soumis" && <p className="text-xs text-muted-foreground">Rapport en attente de traitement. Seuls l’administrateur ou le secrétariat peuvent le valider ou demander une correction.</p>}
      {report && report.status === "valide" && <p className="text-xs text-muted-foreground">Rapport validé et verrouillé définitivement.</p>}
      <p className="text-xs text-muted-foreground print:hidden">Les pièces jointes sont conservées dans un espace privé et verrouillées après soumission. Le nom du représentant client et ses observations restent des champs textuels, sans valeur de signature électronique.</p>
      <div className="hidden print:grid print:grid-cols-2 print:gap-8 print:border-t print:pt-5">
        <div><p className="text-xs font-semibold">Technicien intervenant</p><p className="mt-10 border-t pt-1 text-xs">{form.technician_name || technicianName || "Nom et signature"}</p></div>
        <div><p className="text-xs font-semibold">Représentant du client</p><p className="mt-10 border-t pt-1 text-xs">{form.client_contact_name || "Nom et signature"}</p></div>
      </div>
      <p className="hidden border-t pt-3 text-[10px] text-muted-foreground print:block">Document généré depuis l’espace de gestion de l’entreprise. Les noms saisis ne constituent pas une signature électronique. Les PDF annexes sont référencés ci-dessus et doivent être joints séparément à l’envoi.</p>
    </CardContent>
  </Card>;
}
