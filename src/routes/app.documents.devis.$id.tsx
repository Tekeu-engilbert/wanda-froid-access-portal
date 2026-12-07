import { createFileRoute } from "@tanstack/react-router";
import { RealQuoteDetail } from "@/components/real-quote-detail";

export const Route = createFileRoute("/app/documents/devis/$id")({
  head: () => ({ meta: [{ title: "Détail du devis — WANDA FROID" }] }),
  component: QuoteDetailPage,
});

function QuoteDetailPage() {
  const { id } = Route.useParams();
  return <RealQuoteDetail id={id} />;
}
