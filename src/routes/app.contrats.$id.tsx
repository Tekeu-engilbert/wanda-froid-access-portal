import { createFileRoute } from "@tanstack/react-router";
import { RealContractDetail } from "@/components/real-contracts-page";

export const Route = createFileRoute("/app/contrats/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche contrat — Wanda Froid" }] }),
  component: ContractPage,
  notFoundComponent: () => <p className="text-muted-foreground">Contrat introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

function ContractPage() {
  const { id } = Route.useLoaderData();
  return <RealContractDetail contractId={id} />;
}
