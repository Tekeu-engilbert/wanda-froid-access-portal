import { createFileRoute } from "@tanstack/react-router";
import { RealInterventionDetail } from "@/components/real-intervention-detail";

export const Route = createFileRoute("/app/interventions/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche intervention — Wanda Froid" }] }),
  component: InterventionPage,
});

function InterventionPage() {
  const { id } = Route.useLoaderData();
  return <RealInterventionDetail id={id} />;
}
