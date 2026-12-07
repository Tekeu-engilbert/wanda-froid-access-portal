import { createFileRoute } from "@tanstack/react-router";
import { RealQuotesList } from "@/components/real-quotes-list";
import { useRole } from "@/lib/role-context";
import { CompanyHeader, DocShell, LegalFooter } from "@/components/documents/doc-shell";
import { ClientBlock, LinesTable } from "@/components/documents/lines-table";
import { quoteLines } from "@/lib/mock-documents";

export const Route = createFileRoute("/app/documents/devis")({
  head: () => ({ meta: [{ title: "Devis — WANDA FROID" }] }),
  component: QuotesPage,
});

function QuotesPage() {
  const { isDemo } = useRole();
  if (!isDemo) return <RealQuotesList />;
  return (
    <DocShell title="Aperçu — Devis de démonstration">
      <CompanyHeader docTitle="Devis" number="DV-2027-0001" lines={[["Date", "04/01/2027"], ["Validité", "30 jours (jusqu'au 03/02/2027)"]]} />
      <ClientBlock lines={["Restaurant La Table de Léon", "M. Léon Ferrand", "5 quai Saint-Antoine", "69002 Lyon"]} />
      <p className="mb-3 rounded border border-amber-500 bg-amber-50 p-2 font-semibold text-amber-900">APERÇU DE DÉMONSTRATION — Régime fiscal non configuré. Ne pas transmettre comme devis définitif.</p>
      <p className="mt-4"><strong>Objet :</strong> remplacement du compresseur de la chambre froide négative (EQ-0001).</p>
      <LinesTable lines={quoteLines} />
      <div className="mt-4 space-y-1">
        <p>Devis valable <strong>30 jours</strong> à compter de sa date d'émission. Délai d'intervention : 5 jours ouvrés après accord.</p>
        <p>Conditions de règlement : 30 % d'acompte à la commande, solde à réception de facture.</p>
      </div>
      <div className="mt-6 ml-auto w-[95mm] rounded border-2 border-navy p-3">
        <p className="font-bold text-navy">Bon pour accord</p>
        <p className="text-[9px] text-neutral-600">Date, nom et signature du client à recueillir sur le document imprimé.</p>
        <div className="mt-2 grid grid-cols-2 gap-2"><p>Date :</p><p>Nom :</p></div>
        <div className="mt-2 h-24" />
      </div>
      <LegalFooter />
    </DocShell>
  );
}
