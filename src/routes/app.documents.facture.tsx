import { createFileRoute } from "@tanstack/react-router";
import { CompanyHeader, DocShell, LegalFooter } from "@/components/documents/doc-shell";
import { ClientBlock, LinesTable } from "@/components/documents/lines-table";
import { invoiceLines } from "@/lib/mock-documents";
import { company } from "@/lib/company";

export const Route = createFileRoute("/app/documents/facture")({
  head: () => ({ meta: [{ title: "Aperçu facture FA-2027-0001 — Wanda Froid" }] }),
  component: () => (
    <DocShell title="Aperçu — Facture">
      <CompanyHeader docTitle="Facture" number="FA-2027-0001" lines={[["Date", "08/01/2027"], ["Échéance", "07/02/2027"], ["Intervention", "INT-2026-0421"]]} />
      <ClientBlock lines={["M. Jean Martin", "17 chemin des Vignes", "69130 Écully"]} />
      <p className="mt-4"><strong>Objet :</strong> entretien annuel de la climatisation et remplacement du thermostat.</p>
      <LinesTable lines={invoiceLines} />
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded border border-neutral-400 p-2.5">
          <p className="font-bold text-navy">Règlement</p>
          <p>Échéance : <strong>07/02/2027</strong> (30 jours date de facture)</p>
          <p>Par virement ou chèque à l'ordre de {company.name}.</p>
        </div>
        <div className="rounded border border-neutral-400 p-2.5">
          <p className="font-bold text-navy">Coordonnées bancaires</p>
          <p>{company.bank}</p>
          <p>IBAN : <strong>{company.iban}</strong></p>
          <p>BIC : <strong>{company.bic}</strong></p>
        </div>
      </div>
      <div className="mt-4 space-y-1 text-[9.5px]">
        <p className="font-bold">Retard de paiement</p>
        <p>En cas de retard de paiement, des pénalités sont exigibles au taux de trois fois le taux d'intérêt légal en vigueur, sans qu'un rappel soit nécessaire.</p>
        <p>Pour les clients professionnels, une indemnité forfaitaire pour frais de recouvrement de 40 € est également due (art. L441-10 et D441-5 du Code de commerce).</p>
        <p>Pas d'escompte pour paiement anticipé.</p>
        <p>TVA à taux réduit appliquée sur attestation du client (logement de plus de deux ans).</p>
      </div>
      <LegalFooter />
    </DocShell>
  ),
});
