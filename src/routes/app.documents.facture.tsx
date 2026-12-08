import { createFileRoute } from "@tanstack/react-router";
import { RealInvoicesPage } from "@/components/real-invoices-page";

export const Route = createFileRoute("/app/documents/facture")({
  head: () => ({ meta: [{ title: "Factures — WANDA FROID" }] }),
  component: RealInvoicesPage,
});
