import { createFileRoute } from "@tanstack/react-router";
import { useRole } from "@/lib/role-context";
import { RealInvoicesPage } from "@/components/real-invoices-page";
import { CompanyHeader, DocShell, LegalFooter } from "@/components/documents/doc-shell";
import { ClientBlock, LinesTable } from "@/components/documents/lines-table";
import { invoiceLines } from "@/lib/mock-documents";
import { company } from "@/lib/company";

export const Route = createFileRoute("/app/documents/facture")({
  head: () => ({ meta: [{ title: "Factures — WANDA FROID" }] }),
  component: InvoicePage,
});

function InvoicePage() {
  const { isDemo } = useRole();
  if (!isDemo) return <RealInvoicesPage />;
  return (
    <DocShell title="Aperçu — Facture de démonstration">
      <CompanyHeader docTitle="Projet de facture" number="PROJET-2027-0001" lines={[["Date", "08/01/2027"], ["Échéance", "07/02/2027"]]} />
      <p className="mb-3 rounded border border-amber-500 bg-amber-50 p-2 font-semibold text-amber-900">APERÇU DE DÉMONSTRATION — Document non fiscal. Ne pas émettre ni transmettre comme facture définitive.</p>
      <ClientBlock lines={["Client de démonstration", "Coordonnées fictives"]} />
      <p className="mt-4"><strong>Objet :</strong> entretien annuel d’un équipement frigorifique.</p>
      <LinesTable lines={invoiceLines} />
      <p className="mt-4 text-[9.5px]">Conditions fiscales et mentions légales à compléter après validation du régime applicable. Aucun taux de taxe ni pénalité de retard n’est présumé dans cette maquette.</p>
      <LegalFooter />
    </DocShell>
  );
}
