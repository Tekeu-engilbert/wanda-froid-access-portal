import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FileText, Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { useRole } from "@/lib/role-context";
import { company } from "@/lib/company";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Intervention = Tables<"interventions">;
type Report = Tables<"intervention_reports">;
type Measurements = Record<string, string>;
const emptyMeasurements: Measurements = {
  high_pressure: "", low_pressure: "", room_temperature: "",
  supply_temperature: "", compressor_amps: "", other: "",
};
const measurementLabels: Record<string, string> = {
  high_pressure: "Haute pression (bar)", low_pressure: "Basse pression (bar)",
  room_temperature: "Température chambre (°C)", supply_temperature: "Température soufflage (°C)",
  compressor_amps: "Intensité compresseur (A)", other: "Autres mesures",
};
const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export function RealInterventionReport({ intervention, clientName, siteName, siteAddress, equipmentName, technicianName }: { intervention: Intervention; clientName?: string; siteName?: string; siteAddress?: string; equipmentName?: string; technicianName?: string }) {
  const { roles } = useRole();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    visit_date: new Date().toISOString().slice(0, 10),
    arrival_time: "", departure_time: "", technician_name: "",
    findings: "", work_done: "", measurements: emptyMeasurements,
    parts_used: "", refrigerant_added_kg: "0", refrigerant_recovered_kg: "0",
    follow_up: "Aucune", recommendations: "", client_contact_name: "", client_comment: "",
  });
  const [initialized, setInitialized] = useState(false);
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
  const reportQuery = useQuery({
    queryKey: ["business", "interventions", intervention.id, "report"],
    queryFn: async () => {
      const { data, error } = await supabase.from("intervention_reports").select("*").eq("intervention_id", intervention.id).maybeSingle();
      if (error) throw error;
      return data as Report | null;
    },
  });
  const report = reportQuery.data;
  useEffect(() => {
    if (!report || initialized) return;
    const m = report.measurements && typeof report.measurements === "object" && !Array.isArray(report.measurements)
      ? report.measurements as Record<string, Json> : {};
    setForm({
      visit_date: report.visit_date,
      arrival_time: report.arrival_time?.slice(0, 5) ?? "",
      departure_time: report.departure_time?.slice(0, 5) ?? "",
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
    setInitialized(true);
  }, [report, initialized]);
  const isReviewer = roles.includes("admin") || roles.includes("secretaire");
  const isAssignedTechnician = roles.includes("technicien") && intervention.assigned_technician_id === user?.id;
  const canEditDraft = isAssignedTechnician && (!report || report.status === "brouillon");
  const canSubmit = canEditDraft && ["en_route", "en_cours", "en_attente", "terminee"].includes(intervention.status);
  const canReview = isReviewer && report?.status === "soumis";
  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));
  const payload = useMemo(() => ({
    visit_date: form.visit_date,
    arrival_time: form.arrival_time || null,
    departure_time: form.departure_time || null,
    technician_name: form.technician_name.trim() || null,
    findings: form.findings.trim(),
    work_done: form.work_done.trim(),
    measurements: form.measurements as unknown as Json,
    parts_used: form.parts_used.trim(),
    refrigerant_added_kg: Number(form.refrigerant_added_kg),
    refrigerant_recovered_kg: Number(form.refrigerant_recovered_kg),
    follow_up: form.follow_up || null,
    recommendations: form.recommendations.trim() || null,
    client_contact_name: form.client_contact_name.trim() || null,
    client_comment: form.client_comment.trim() || null,
  }), [form]);
  const save = useMutation({
    mutationFn: async (submit: boolean) => {
      if (!user?.id) throw new Error("Session utilisateur indisponible.");
      if (!canEditDraft) throw new Error("Seul le technicien affecté peut modifier ce brouillon.");
      if (!form.visit_date || !Number.isFinite(payload.refrigerant_added_kg) || payload.refrigerant_added_kg < 0 ||
        !Number.isFinite(payload.refrigerant_recovered_kg) || payload.refrigerant_recovered_kg < 0) {
        throw new Error("Vérifiez la date et les quantités de fluide.");
      }
      if (submit && (!form.arrival_time || !form.departure_time || form.departure_time <= form.arrival_time ||
        form.technician_name.trim().length < 2 || form.findings.trim().length < 10 || form.work_done.trim().length < 10)) {
        throw new Error("Pour soumettre : renseignez les heures, le nom du technicien, un constat et les travaux (10 caractères minimum).");
      }
      if (report) {
        const { error } = await supabase.from("intervention_reports").update({ ...payload, status: submit ? "soumis" : "brouillon" }).eq("id", report.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("intervention_reports").insert({
          ...payload, intervention_id: intervention.id, status: submit ? "soumis" : "brouillon",
        });
        if (error) throw error;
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
      const { error } = await supabase.from("intervention_reports").update({ status: "valide", reviewed_by: user.id }).eq("id", report.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["business", "interventions", intervention.id, "report"] });
      toast.success("Rapport validé.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Validation impossible."),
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
          <div><h1 className="text-xl font-bold text-navy">{company.name}</h1><p className="text-xs text-muted-foreground">SIREN : {company.siren} · SIRET : {company.siret}</p><p className="text-xs text-muted-foreground">TVA : {company.vatNumber} · NAF : {company.activityCode}</p></div>
          <div className="text-right"><h2 className="font-bold">BON D’INTERVENTION</h2><p className="text-sm">{intervention.reference}</p><p className="text-xs text-muted-foreground">Édité le {new Date().toLocaleDateString("fr-FR")}</p></div>
        </div>
        <p className="mt-3 text-sm font-semibold">{intervention.title}</p>
        <p className="text-xs text-muted-foreground">Créneau prévu : {new Date(intervention.planned_start).toLocaleString("fr-FR")} – {new Date(intervention.planned_end).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</p>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs"><p><strong>Client :</strong> {clientName || "Non renseigné"}</p><p><strong>Site :</strong> {siteName || "Non renseigné"}</p><p><strong>Adresse :</strong> {siteAddress || "Non renseignée"}</p><p><strong>Équipement :</strong> {equipmentName || "Non précisé"}</p><p><strong>Technicien :</strong> {technicianName || "Non affecté"}</p><p><strong>Type :</strong> {intervention.intervention_type}</p></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /><h2 className="font-semibold text-navy">Rapport terrain / bon d’intervention</h2></div>
        <div className="flex flex-wrap items-center gap-2">
          {report && <Badge variant={report.status === "valide" ? "default" : report.status === "soumis" ? "secondary" : "outline"}>{report.status === "valide" ? "Validé" : report.status === "soumis" ? "Soumis" : "Brouillon"}</Badge>}
          {report?.reference && <Badge variant="outline">{report.reference}</Badge>}
        </div>
      </div>
      {!report && !isAssignedTechnician && <p className="text-sm text-muted-foreground">Aucun rapport n’a encore été créé par le technicien affecté.</p>}
      {report && <p className="text-xs text-muted-foreground">Créé le {new Date(report.created_at).toLocaleString("fr-FR")}{report.submitted_at ? " · Soumis le " + new Date(report.submitted_at).toLocaleString("fr-FR") : ""}{report.reviewed_at ? " · Validé le " + new Date(report.reviewed_at).toLocaleString("fr-FR") : ""}</p>}
      {(canEditDraft || report) && <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {input("Date de visite", "visit_date", "date")}
          {input("Heure d’arrivée réelle", "arrival_time", "time")}
          {input("Heure de départ réelle", "departure_time", "time")}
          {input("Nom du technicien", "technician_name")}
          {input("Nom du représentant client", "client_contact_name")}
          {input("Fluide ajouté (kg)", "refrigerant_added_kg", "number")}
          {input("Fluide récupéré (kg)", "refrigerant_recovered_kg", "number")}
        </div>
        <label className="block space-y-1 text-sm"><span className="font-medium">Constat et diagnostic</span><textarea className={fieldClass} rows={3} readOnly={readOnly} value={form.findings} onChange={(e) => updateField("findings", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Travaux réalisés</span><textarea className={fieldClass} rows={3} readOnly={readOnly} value={form.work_done} onChange={(e) => updateField("work_done", e.target.value)} /></label>
        <div className="space-y-2"><p className="text-sm font-semibold">Mesures techniques</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(measurementLabels).map(([key, label]) => <label key={key} className="block space-y-1 text-sm"><span>{label}</span><input className={fieldClass} value={form.measurements[key] ?? ""} readOnly={readOnly} onChange={(e) => updateField("measurements", { ...form.measurements, [key]: e.target.value })} /></label>)}</div></div>
        <label className="block space-y-1 text-sm"><span className="font-medium">Pièces utilisées et quantités</span><textarea className={fieldClass} rows={2} readOnly={readOnly} value={form.parts_used} onChange={(e) => updateField("parts_used", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Suite à donner</span><select className={fieldClass} value={form.follow_up} disabled={readOnly} onChange={(e) => updateField("follow_up", e.target.value)}>{["Aucune","Devis à établir","Nouvelle intervention","Surveillance","Pièce à commander","Intervention sous garantie"].map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Recommandations</span><textarea className={fieldClass} rows={2} readOnly={readOnly} value={form.recommendations} onChange={(e) => updateField("recommendations", e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Observations / réserves du client</span><textarea className={fieldClass} rows={2} readOnly={readOnly} value={form.client_comment} onChange={(e) => updateField("client_comment", e.target.value)} /></label>
        <div className="flex flex-wrap gap-2 print:hidden">
          {canEditDraft && <><Button type="button" variant="outline" disabled={save.isPending} onClick={() => save.mutate(false)}><Save className="mr-2 h-4 w-4" />Enregistrer brouillon</Button><Button type="button" disabled={save.isPending || !canSubmit} onClick={() => save.mutate(true)}><CheckCircle2 className="mr-2 h-4 w-4" />Soumettre le rapport</Button></>}
          {canReview && <Button type="button" disabled={review.isPending} onClick={() => review.mutate()}><CheckCircle2 className="mr-2 h-4 w-4" />Valider le rapport</Button>}
          {report && <Button type="button" variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Imprimer</Button>}
        </div>
      </div>}
      {!isAssignedTechnician && !report && <p className="text-xs text-muted-foreground">La création du rapport est réservée au technicien affecté à cette intervention.</p>}
      {report && report.status !== "brouillon" && <p className="text-xs text-muted-foreground">Ce rapport est verrouillé après soumission. La validation est réservée à l’administrateur ou au secrétariat.</p>}
      <p className="text-xs text-muted-foreground print:hidden">Les signatures électroniques et les pièces jointes photo ne sont pas activées dans cette version. Le nom du représentant client et ses observations sont enregistrés comme texte, sans valeur de signature juridique.</p>
      <p className="hidden border-t pt-3 text-[10px] text-muted-foreground print:block">Compte rendu technique interne. Les noms saisis ne constituent pas une signature électronique. Les photos et signatures manuscrites ne sont pas jointes à ce document.</p>
    </CardContent>
  </Card>;
}
