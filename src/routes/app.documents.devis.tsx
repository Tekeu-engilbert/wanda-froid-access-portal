import { createFileRoute } from "@tanstack/react-router";
import { RealQuotesList } from "@/components/real-quotes-list";

export const Route = createFileRoute("/app/documents/devis")({
  head: () => ({ meta: [{ title: "Devis — WANDA FROID" }] }),
  component: RealQuotesList,
});
