import { createFileRoute } from "@tanstack/react-router";
import { RealClientDetail } from "@/components/real-client-detail";

export const Route = createFileRoute("/app/clients/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche client — Wanda Froid" }] }),
  component: ClientPage,
  notFoundComponent: () => <p className="text-muted-foreground">Client introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

function ClientPage() {
  const { id } = Route.useLoaderData();
  return <RealClientDetail id={id} />;
}
