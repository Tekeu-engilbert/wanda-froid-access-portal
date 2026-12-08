import { createFileRoute } from "@tanstack/react-router";
import { RealEquipmentDetail } from "@/components/real-equipment-detail";

export const Route = createFileRoute("/app/equipements/$id")({
  loader: ({ params }) => ({ id: params.id }),
  head: () => ({ meta: [{ title: "Fiche équipement — Wanda Froid" }] }),
  component: EquipmentPage,
  notFoundComponent: () => <p className="text-muted-foreground">Équipement introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette fiche n'a pas pu s'afficher.</p>,
});

function EquipmentPage() {
  const { id } = Route.useLoaderData();
  return <RealEquipmentDetail id={id} />;
}
