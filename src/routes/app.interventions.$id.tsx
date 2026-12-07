import { createFileRoute, Link } from "@tanstack/react-router";
import { useRole } from "@/lib/role-context";
import { RealInterventionDetail } from "@/components/real-intervention-detail";
import { useEffect, useState } from "react";
import { ArrowLeft, Camera, Printer, Save, CheckCircle2, X } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { interventions as seedInterventions, urgencyLabels, type Intervention } from "@/lib/mock-interventions";
import { useDemoCollection } from "@/lib/demo-store";
import { statusClasses, statusLabels, type Status } from "@/lib/mock-planning";
import { createEmptyReport, type InterventionReport } from "@/lib/mock-intervention-reports";

export const Route = createFileRoute("/app/interventions/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche intervention — Wanda Froid" }] }),
  component: InterventionPage,
  notFoundComponent: () => <p className="text-muted-foreground">Intervention introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

const inputClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const labelClass = "mb-1.5 block text-sm font-medium";
function Field({ label, value, onChange, placeholder = "", type = "text", readOnly = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; readOnly?: boolean }) {
  return <label className="block"><span className={labelClass}>{label}</span><input className={inputClass} type={type} value={value} placeholder={placeholder} readOnly={readOnly} onChange={(event) => onChange(event.target.value)} /></label>;
}
function TextField({ label, value, onChange, placeholder = "", rows = 3 }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; rows?: number }) {
  return <label className="block"><span className={labelClass}>{label}</span><textarea className={inputClass} rows={rows} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}

function InterventionPage() {
  const { id } = Route.useLoaderData();
  const { isDemo } = useRole();
  return isDemo ? <DemoInterventionPage id={id} /> : <RealInterventionDetail id={id} />;
}

function DemoInterventionPage({ id }: { id: string }) {
  const [records, setRecords] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [reports, setReports, reportsReady] = useDemoCollection<InterventionReport>("wanda-froid:intervention-reports", []);
  const [report, setReport] = useState<InterventionReport | null>(null);
  const it = records.find((record) => record.id === id);

  useEffect(() => {
    if (!reportsReady || !it) return;
    setReport(reports.find((item) => item.interventionId === id) ?? createEmptyReport(id, it.tech));
  }, [id, it, reports, reportsReady]);

  if (!it) return <p className="text-muted-foreground">Intervention introuvable. Retournez à la liste et vérifiez que cette intervention existe sur cet appareil.</p>;
  const urgencyClass = it.urgency === "critique" ? "border-destructive bg-destructive text-destructive-foreground" : it.urgency === "urgente" ? "border-status-progress" : "";
  const update = (patch: Partial<InterventionReport>) => setReport((current) => current ? { ...current, ...patch } : current);
  const save = (status: "brouillon" | "valide") => {
    if (!report) return;
    if (status === "valide" && (!report.findings.trim() || !report.workDone.trim() || !report.arrivalTime || !report.departureTime || !report.technicianName.trim())) {
      toast.error("Pour valider, renseignez les heures, le constat, les travaux réalisés et le nom du technicien.");
      return;
    }
    if (status === "valide" && report.departureTime <= report.arrivalTime) {
      toast.error("L'heure de départ doit être postérieure à l'heure d'arrivée.");
      return;
    }
    const fluidAmounts = [report.refrigerantAdded, report.refrigerantRecovered];
    if (fluidAmounts.some((value) => value.trim() !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0))) {
      toast.error("Les quantités de fluide doivent être des nombres positifs ou nuls.");
      return;
    }
    const saved = { ...report, status, updatedAt: new Date().toISOString() };
    setReports((previous) => [saved, ...previous.filter((item) => item.interventionId !== id)]);
    if (status === "valide") setRecords((previous) => previous.map((item) => item.id === id ? { ...item, status: "terminee" as Status, done: new Date().toLocaleDateString("fr-FR") } : item));
    setReport(saved);
    toast.success(status === "valide" ? "Bon d'intervention validé et enregistré." : "Brouillon du bon enregistré.");
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files || !report) return;
    const selected = Array.from(files);
    const oversized = selected.filter((file) => file.size > 500 * 1024);
    if (oversized.length) toast.error("Chaque photo doit faire 500 Ko maximum pour le stockage de démonstration.");
    const accepted = selected.filter((file) => file.size <= 500 * 1024 && file.type.startsWith("image/"));
    const encoded = await Promise.all(accepted.map((file) => new Promise<{ name: string; dataUrl: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result) });
      reader.onerror = () => reject(new Error("Lecture photo impossible"));
      reader.readAsDataURL(file);
    })));
    update({ photos: [...report.photos, ...encoded] });
  };

  if (!reportsReady || !report) return <p className="text-muted-foreground">Chargement du bon d'intervention…</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/app/interventions" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux interventions</Link>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" /> Imprimer / PDF</Button>
          <Button type="button" variant="outline" onClick={() => save("brouillon")}><Save className="mr-2 h-4 w-4" /> Enregistrer le brouillon</Button>
          <Button type="button" onClick={() => save("valide")}><CheckCircle2 className="mr-2 h-4 w-4" /> Valider le bon</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-2xl font-bold text-navy sm:text-3xl">Bon d'intervention</h1>
        <Badge variant="secondary">{report.reportNumber}</Badge>
        <Badge variant={report.status === "valide" ? "default" : "outline"}>{report.status === "valide" ? "Validé" : "Brouillon"}</Badge>
        <Badge variant="outline">{it.id}</Badge>
        {report.status === "valide" && report.followUp === "Devis à établir" && <Button asChild size="sm" variant="outline"><Link to="/app/$page" params={{ page: "devis" }}>Préparer le devis</Link></Button>}
      </div>

      <Card className="print:rounded-none print:border-0 print:shadow-none">
        <CardContent className="space-y-5 p-4 sm:p-6">
          <div className="border-b pb-4">
            <p className="text-lg font-bold text-navy">WANDA FROID</p>
            <p className="text-xs text-muted-foreground">L'excellence au service de vos équipements</p>
            <h2 className="mt-3 text-xl font-bold">Compte rendu d'intervention</h2>
            <p className="text-sm text-muted-foreground">Document lié à l'intervention {it.id} · Créneau prévu : {it.planned}</p>
          </div>

          <section className="space-y-3">
            <h3 className="font-semibold text-navy">1. Informations de l'intervention</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Client" value={it.client} readOnly onChange={() => undefined} />
              <Field label="Site" value={it.site} readOnly onChange={() => undefined} />
              <Field label="Équipement" value={it.equipment} readOnly onChange={() => undefined} />
              <Field label="Technicien affecté" value={it.tech} readOnly onChange={() => undefined} />
              <label className="block"><span className={labelClass}>Type d'intervention</span><select className={inputClass} value={report.visitType} onChange={(e) => update({ visitType: e.target.value })}>{["Dépannage", "Diagnostic", "Entretien préventif", "Installation", "Contrôle d'étanchéité", "Mise en service", "Autre"].map((value) => <option key={value}>{value}</option>)}</select></label>
              <Field label="Date de visite" type="date" value={report.updatedAt.slice(0, 10)} onChange={(value) => update({ updatedAt: new Date(value + "T12:00:00").toISOString() })} />
              <Field label="Heure réelle d'arrivée *" type="time" value={report.arrivalTime} onChange={(value) => update({ arrivalTime: value })} />
              <Field label="Heure réelle de départ *" type="time" value={report.departureTime} onChange={(value) => update({ departureTime: value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Adresse / lieu d'intervention" value={it.site} readOnly onChange={() => undefined} /><Field label="Motif de la demande" value={it.reason} readOnly onChange={() => undefined} /></div>
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">2. Constat et diagnostic *</h3>
            <TextField label="Constat à l'arrivée, symptômes et diagnostic" value={report.findings} onChange={(value) => update({ findings: value })} placeholder="Décrire l'état de l'équipement, les symptômes observés et la cause identifiée…" rows={4} />
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">3. Travaux réalisés *</h3>
            <TextField label="Détail des opérations effectuées" value={report.workDone} onChange={(value) => update({ workDone: value })} placeholder="Décrire les réparations, réglages, nettoyages, contrôles et essais…" rows={4} />
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">4. Mesures techniques</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Haute pression (bar)" value={report.measurements.hp} onChange={(value) => update({ measurements: { ...report.measurements, hp: value } })} />
              <Field label="Basse pression (bar)" value={report.measurements.bp} onChange={(value) => update({ measurements: { ...report.measurements, bp: value } })} />
              <Field label="Température chambre (°C)" value={report.measurements.roomTemperature} onChange={(value) => update({ measurements: { ...report.measurements, roomTemperature: value } })} />
              <Field label="Température soufflage (°C)" value={report.measurements.supplyTemperature} onChange={(value) => update({ measurements: { ...report.measurements, supplyTemperature: value } })} />
              <Field label="Intensité compresseur (A)" value={report.measurements.compressorAmps} onChange={(value) => update({ measurements: { ...report.measurements, compressorAmps: value } })} />
              <Field label="Autres mesures" value={report.measurements.other} onChange={(value) => update({ measurements: { ...report.measurements, other: value } })} />
            </div>
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">5. Pièces et fluides frigorigènes</h3>
            <TextField label="Pièces utilisées (désignation, quantité)" value={report.partsUsed} onChange={(value) => update({ partsUsed: value })} placeholder="Ex. moteur ventilateur 230 V — quantité : 1" rows={3} />
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Fluide ajouté (kg)" type="number" value={report.refrigerantAdded} onChange={(value) => update({ refrigerantAdded: value })} /><Field label="Fluide récupéré (kg)" type="number" value={report.refrigerantRecovered} onChange={(value) => update({ refrigerantRecovered: value })} /></div>
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">6. Photos de l'intervention</h3>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-5 text-center text-sm hover:bg-muted/40 print:hidden"><Camera className="h-6 w-6 text-muted-foreground" /><span className="font-medium">Ajouter des photos avant / après</span><span className="text-xs text-muted-foreground">Images uniquement · 500 Ko maximum par photo</span><input className="sr-only" type="file" accept="image/*" multiple onChange={(event) => { void addPhotos(event.target.files); event.currentTarget.value = ""; }} /></label>
            {report.photos.length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{report.photos.map((photo, index) => <div key={photo.name + index} className="relative"><img src={photo.dataUrl} alt={photo.name} className="h-28 w-full rounded-md border object-cover" /><p className="truncate text-xs text-muted-foreground">{photo.name}</p><Button className="absolute right-1 top-1 h-7 w-7 print:hidden" size="icon" variant="destructive" aria-label="Supprimer la photo" onClick={() => update({ photos: report.photos.filter((_, i) => i !== index) })}><X className="h-3 w-3" /></Button></div>)}</div>}
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">7. Recommandations et suite à donner</h3>
            <label className="block"><span className={labelClass}>Suite à donner</span><select className={inputClass} value={report.followUp} onChange={(e) => update({ followUp: e.target.value })}>{["Aucune", "Devis à établir", "Nouvelle intervention", "Surveillance", "Pièce à commander", "Intervention sous garantie"].map((value) => <option key={value}>{value}</option>)}</select></label>
            <TextField label="Recommandations / observations complémentaires" value={report.recommendations} onChange={(value) => update({ recommendations: value })} placeholder="Conseils au client, pièces à prévoir, prochaine visite…" rows={3} />
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold text-navy">8. Validation et signatures</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nom du technicien *" value={report.technicianName} onChange={(value) => update({ technicianName: value })} />
              <Field label="Nom du représentant client" value={report.clientName} onChange={(value) => update({ clientName: value })} />
            </div>
            <TextField label="Réserves ou observations du client" value={report.clientComment} onChange={(value) => update({ clientComment: value })} placeholder="Observations éventuelles du client…" rows={2} />
            <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">La saisie du nom vaut visa textuel dans cette maquette. La signature manuscrite sur écran et la transmission au serveur ne sont pas encore disponibles.</p>
            <div className="grid gap-3 sm:grid-cols-2"><div className="min-h-24 rounded-md border p-3"><p className="text-sm font-semibold">Visa du technicien</p><p className="mt-4 text-sm">{report.technicianName || "Nom à renseigner"}</p></div><div className="min-h-24 rounded-md border p-3"><p className="text-sm font-semibold">Visa du client</p><p className="mt-4 text-sm">{report.clientName || "En attente du client"}</p></div></div>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground"><span>Dernière modification : {new Date(report.updatedAt).toLocaleString("fr-FR")}</span><span>Document : {report.reportNumber}</span></div>
          <div className="flex flex-wrap gap-2 print:hidden"><Button type="button" variant="outline" onClick={() => save("brouillon")}><Save className="mr-2 h-4 w-4" /> Enregistrer le brouillon</Button><Button type="button" onClick={() => save("valide")}><CheckCircle2 className="mr-2 h-4 w-4" /> Valider le bon</Button><Button type="button" variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" /> Imprimer / PDF</Button></div>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground print:hidden">Les bons sont conservés dans le stockage local de ce navigateur. Ils ne sont pas encore synchronisés entre plusieurs appareils ou utilisateurs.</p>
    </div>
  );
}
