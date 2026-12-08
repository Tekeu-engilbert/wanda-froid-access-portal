import { createFileRoute } from "@tanstack/react-router";
import { RealEquipmentsList } from "@/components/real-equipments-list";

export const Route = createFileRoute("/app/equipements/")({
  head: () => ({ meta: [{ title: "Équipements — Wanda Froid" }] }),
  component: RealEquipmentsList,
});
