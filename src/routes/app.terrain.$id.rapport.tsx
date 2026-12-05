import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowLeft, Camera, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SignaturePad } from "@/components/signature-pad";
import { myDay } from "@/lib/mock-technician";
import { canSubmitVisa, type VisaMode } from "@/lib/visa";

export const Route = createFileRoute("/app/terrain/$id/rapport")({
  loader: ({ params }) => {
    const job = myDay.find((j) => j.id === params.id);
    if (!job) throw notFound();
    return { job };
  },
  head: () => ({ meta: [{ title: "Rapport d'intervention — Wanda Froid" }] }),
  component: Report,
  notFoundComponent: () => <p className="text-lg">Intervention introuvable.</p>,
  errorComponent: () => <p className="text-lg text-destructive">Ce rapport n'a pas pu s'afficher.</p>,
});

const steps = ["Constat", "Travaux réalisés", "Mesures", "Pièces utilisées", "Fluide", "Photos", "Recommandations", "Visa"];
const checklist = ["Nettoyage du condenseur", "Nettoyage de l'évaporateur", "Contrôle d'étanchéité", "Vérification des sécurités (pressostats)", "Contrôle des connexions électriques", "Dégivrage manuel", "Contrôle de la régulation"];
const input = "h-14 w-full rounded-xl border-2 border-navy/40 bg-card px-4 text-xl text-foreground focus:border-primary focus:outline-hidden";
const area = "min-h-40 w-full rounded-xl border-2 border-navy/40 bg-card p-4 text-xl text-foreground focus:border-primary focus:outline-hidden";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1"><span className="text-lg font-bold text-navy">{label}</span>{children}</label>;
}
function Num({ label, unit }: { label: string; unit: string }) {
  return <Field label={`${label} (${unit})`}><input type="number" inputMode="decimal" step="0.1" className={input} /></Field>;
}

function Report() {
  const { job } = Route.useLoaderData();
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [parts, setParts] = useState<{ name: string; qty: string }[]>([{ name: "", qty: "1" }]);
  const [photos, setPhotos] = useState<{ avant: string[]; apres: string[] }>({ avant: [], apres: [] });
  const [mode, setMode] = useState<VisaMode | null>(null);
  const [signed, setSigned] = useState(false);
  const [reason, setReason] = useState("");
  const last = i === steps.length - 1;
  const ok = canSubmitVisa(mode, signed, reason);
  const big = "flex h-16 flex-1 items-center justify-center rounded-xl text-xl font-bold";

  const addPhotos = (kind: "avant" | "apres", files: FileList | null) => {
    if (!files) return;
    const urls = Array.from(files).map((f) => URL.createObjectURL(f));
    setPhotos((p) => ({ ...p, [kind]: [...p[kind], ...urls] }));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-4">
      <Link to="/app/terrain/$id" params={{ id: job.id }} className="inline-flex h-12 items-center gap-2 text-lg font-semibold text-primary"><ArrowLeft className="h-6 w-6" /> Fiche d'intervention</Link>
      <div>
        <p className="text-lg font-medium">{job.client}</p>
        <h1 className="text-3xl font-bold text-navy">Rapport</h1>
      </div>
      <div className="space-y-2">
        <p className="text-xl font-bold text-navy">Étape {i + 1} sur {steps.length} · {steps[i]}</p>
        <div role="progressbar" aria-label="Progression du rapport" aria-valuenow={i + 1} aria-valuemin={1} aria-valuemax={steps.length} className="h-4 w-full overflow-hidden rounded-full bg-navy/15">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((i + 1) / steps.length) * 100}%` }} />
        </div>
        <div className="grid grid-cols-8 gap-1">
          {steps.map((s, k) => (
            <button key={s} type="button" onClick={() => setI(k)} aria-label={`Aller à l'étape ${k + 1} : ${s}`} className={cn("h-10 rounded-lg text-base font-bold", k === i ? "bg-navy text-primary-foreground" : k < i ? "bg-primary/25 text-navy" : "bg-card text-navy border-2 border-navy/20")}>{k + 1}</button>
          ))}
        </div>
      </div>

      <section className="space-y-4 rounded-2xl border-2 border-navy/20 bg-card p-4">
        {i === 0 && <Field label="Constat à l'arrivée"><textarea className={area} placeholder="Ce que vous avez constaté…" defaultValue="" /></Field>}
        {i === 1 && (
          <ul className="space-y-2">
            {checklist.map((c) => {
              const on = done.includes(c);
              return (
                <li key={c}>
                  <label className={cn("flex min-h-16 items-center gap-4 rounded-xl border-2 p-3 text-xl font-semibold", on ? "border-primary bg-primary/15 text-navy" : "border-navy/30")}>
                    <input type="checkbox" checked={on} onChange={() => setDone((d) => (on ? d.filter((x) => x !== c) : [...d, c]))} className="h-8 w-8 shrink-0 accent-[var(--primary)]" />
                    {c}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {i === 2 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Num label="Haute pression" unit="bar" />
            <Num label="Basse pression" unit="bar" />
            <Num label="Température chambre" unit="°C" />
            <Num label="Température soufflage" unit="°C" />
            <Num label="Température reprise" unit="°C" />
            <Num label="Intensité compresseur" unit="A" />
          </div>
        )}
        {i === 3 && (
          <div className="space-y-3">
            {parts.map((p, k) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-end gap-2">
                <Field label="Pièce"><input className={input} value={p.name} onChange={(e) => setParts((ps) => ps.map((x, n) => (n === k ? { ...x, name: e.target.value } : x)))} placeholder="Ex. ventilateur 230 V" /></Field>
                <Field label="Qté"><input type="number" inputMode="numeric" className={input} value={p.qty} onChange={(e) => setParts((ps) => ps.map((x, n) => (n === k ? { ...x, qty: e.target.value } : x)))} /></Field>
                <button type="button" aria-label="Retirer la pièce" onClick={() => setParts((ps) => ps.filter((_, n) => n !== k))} className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-destructive text-destructive"><Trash2 className="h-6 w-6" /></button>
              </div>
            ))}
            <button type="button" onClick={() => setParts((ps) => [...ps, { name: "", qty: "1" }])} className="flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-navy text-xl font-bold text-navy"><Plus className="h-6 w-6" />Ajouter une pièce</button>
          </div>
        )}
        {i === 4 && (
          <div className="space-y-4">
            <p className="text-lg">Fluide de l'équipement : <strong>{job.equipment.fluid}</strong> ({job.equipment.chargeKg.toLocaleString("fr-FR")} kg)</p>
            <Num label="Fluide chargé" unit="kg" />
            <Num label="Fluide récupéré" unit="kg" />
          </div>
        )}
        {i === 5 && (
          <div className="space-y-5">
            {(["avant", "apres"] as const).map((k) => (
              <div key={k} className="space-y-2">
                <p className="text-lg font-bold text-navy">Photos {k === "avant" ? "avant" : "après"}</p>
                <label className="flex h-16 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-primary text-xl font-bold text-primary-foreground">
                  <Camera className="h-6 w-6" />Prendre une photo {k === "avant" ? "avant" : "après"}
                  <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => addPhotos(k, e.target.files)} />
                </label>
                {photos[k].length > 0 && (
                  <div className="grid grid-cols-3 gap-2">{photos[k].map((u) => <img key={u} src={u} alt={`Photo ${k}`} className="aspect-square w-full rounded-lg object-cover" />)}</div>
                )}
              </div>
            ))}
          </div>
        )}
        {i === 6 && <Field label="Recommandations pour le client"><textarea className={area} placeholder="Ex. prévoir le remplacement du R-404A…" /></Field>}
        {i === 7 && (
          <div className="space-y-3">
            <p className="text-lg font-bold text-navy">Visa du client</p>
            {([["signe", "Le client signe"], ["absent", "Le client est absent (visa en attente)"], ["sans", "Sans visa"]] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setMode(v)} aria-pressed={mode === v} className={cn("flex min-h-16 w-full items-center rounded-xl border-2 px-4 text-left text-xl font-bold", mode === v ? "border-navy bg-navy text-primary-foreground" : "border-navy/40 text-navy")}>{l}</button>
            ))}
            {mode === "signe" && <SignaturePad onChange={setSigned} />}
            {mode === "absent" && <p className="rounded-xl bg-accent/30 p-3 text-lg">Le rapport sera envoyé au client, qui pourra le viser plus tard.</p>}
            {mode === "sans" && (
              <Field label="Motif (obligatoire)">
                <textarea className={area} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. le client refuse de signer" />
              </Field>
            )}
          </div>
        )}
      </section>

      <div className="flex gap-3">
        <button type="button" onClick={() => setI((n) => n - 1)} disabled={i === 0} className={cn(big, "border-2 border-navy text-navy disabled:opacity-30")}>Précédent</button>
        {last ? (
          <button type="button" disabled={!ok} onClick={() => { const report={id:job.id,client:job.client,completedChecklist:done,parts:parts.filter(p=>p.name.trim()).map(p=>({...p,qty:Number(p.qty)||1})),visa:{mode,signed,reason},savedAt:new Date().toISOString()};try{const key="wanda-froid-reports";const current=JSON.parse(localStorage.getItem(key)||"[]") as typeof report[];localStorage.setItem(key,JSON.stringify([report,...current.filter(r=>r.id!==report.id)]));toast.success("Rapport enregistré sur cet appareil.");}catch{toast.error("Impossible d'enregistrer le rapport sur cet appareil.");return;}void navigate({ to: "/app/ma-journee" }); }} className={cn(big, "bg-status-done text-navy disabled:opacity-30")}>Valider le rapport</button>
        ) : (
          <button type="button" onClick={() => setI((n) => n + 1)} className={cn(big, "bg-navy text-primary-foreground")}>Suivant</button>
        )}
      </div>
    </div>
  );
}
