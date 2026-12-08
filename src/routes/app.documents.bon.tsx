import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Camera } from "lucide-react";
import { CompanyHeader, DocShell, LegalFooter } from "@/components/documents/doc-shell";

export const Route = createFileRoute("/app/documents/bon")({
  head: () => ({ meta: [{ title: "Aperçu bon d'intervention — Wanda Froid" }] }),
  component: InterventionSheet,
});

function Block({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded border border-neutral-400 ${className}`}>
      <h2 className="bg-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{title}</h2>
      <div className="p-2">{children}</div>
    </section>
  );
}
function Box({ label, checked = false }: { label: string; checked?: boolean }) {
  return <span className="inline-flex items-center gap-1.5"><span className="flex h-3.5 w-3.5 items-center justify-center border border-black text-[10px] font-bold leading-none">{checked ? "✕" : ""}</span>{label}</span>;
}
function KV({ k, v }: { k: string; v: string }) {
  return <p><span className="text-neutral-600">{k} :</span> <strong>{v}</strong></p>;
}

function InterventionSheet() {
  return (
    <DocShell title="Aperçu — Bon d'intervention">
      <CompanyHeader docTitle="Bon d'intervention" number="BI-2026-0412" lines={[["Date", "07/12/2026"], ["Technicien", "Karim Benali"], ["Arrivée / départ", "08:05 – 09:40"]]} />
      <p className="mt-3 border-2 border-amber-500 bg-amber-50 p-2 text-center text-[10px] font-bold uppercase tracking-wide text-amber-900">Exemple fictif de mise en page — ne constitue pas un bon d’intervention réel</p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded border border-neutral-400 p-2 font-medium">
        <Box label="Dépannage" checked /><Box label="Diagnostic" checked /><Box label="Préventif" /><Box label="Installation" /><Box label="Contrôle d'étanchéité" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Block title="Client et site">
          <KV k="Client" v="Boulangerie Au Bon Pain Doré" /><KV k="Contact" v="Marie Dupain — 04 78 12 34 56" /><KV k="Site" v="Boutique, 12 rue de la République, 69002 Lyon" />
        </Block>
        <Block title="Équipement">
          <KV k="Équipement" v="Chambre froide positive 8 m³ (EQ-0002)" /><KV k="Marque / modèle" v="Danfoss Optyma OP-LSQM048" /><KV k="N° de série" v="DF-21-55120" /><KV k="Fluide / charge" v="R-452A — 3,2 kg (6,85 t éq. CO₂)" />
        </Block>
      </div>
      <Block title="Constat et travaux" className="mt-3">
        <p><strong>Constat :</strong> température intérieure à 9 °C, condenseur fortement encrassé, ventilateur condenseur à l'arrêt.</p>
        <p className="mt-1"><strong>Travaux :</strong> nettoyage du condenseur, remplacement du moteur de ventilateur, contrôle des sécurités, remise en température (3 °C atteints à 09:30).</p>
      </Block>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Block title="Mesures">
          <table className="w-full"><tbody>
            {[["Haute pression", "16,8 bar"], ["Basse pression", "3,1 bar"], ["Température chambre", "3 °C"], ["Température soufflage", "−2 °C"], ["Intensité compresseur", "6,4 A"]].map(([k, v]) => (
              <tr key={k} className="border-b border-neutral-200"><td className="py-0.5">{k}</td><td className="py-0.5 text-right font-bold">{v}</td></tr>
            ))}
          </tbody></table>
        </Block>
        <Block title="Pièces et fluides">
          <table className="w-full"><tbody>
            <tr className="border-b border-neutral-200"><td className="py-0.5">Moteur ventilateur 230 V</td><td className="py-0.5 text-right font-bold">× 1</td></tr>
            <tr className="border-b border-neutral-200"><td className="py-0.5">Fluide chargé (R-452A)</td><td className="py-0.5 text-right font-bold">0,0 kg</td></tr>
            <tr className="border-b border-neutral-200"><td className="py-0.5">Fluide récupéré</td><td className="py-0.5 text-right font-bold">0,0 kg</td></tr>
          </tbody></table>
        </Block>
      </div>
      <Block title="Photos" className="mt-3">
        <div className="grid grid-cols-4 gap-2">
          {["Avant", "Avant", "Après", "Après"].map((l, i) => (
            <div key={i} className="flex h-[24mm] flex-col items-center justify-center rounded border border-dashed border-neutral-400 text-neutral-500"><Camera className="h-5 w-5" />{l}</div>
          ))}
        </div>
      </Block>
      <Block title="Suite à donner" className="mt-3">
        <div className="flex flex-wrap gap-x-5"><Box label="Aucune" /><Box label="Devis à établir" checked /><Box label="Nouvelle intervention" /><Box label="Surveillance" /></div>
        <p className="mt-1">Prévoir un contrat d'entretien trimestriel (condenseur exposé aux farines).</p>
      </Block>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {["Visa du technicien", "Visa du client"].map((t) => (
          <div key={t} className="rounded border-2 border-navy p-2">
            <p className="font-bold text-navy">{t}</p>
            <p className="text-[9px] text-neutral-600">Nom, date et signature</p>
            <div className="h-[22mm]" />
          </div>
        ))}
      </div>
      <LegalFooter />
    </DocShell>
  );
}
