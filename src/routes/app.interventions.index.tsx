import { createFileRoute } from "@tanstack/react-router";
import { RealInterventionsList } from "@/components/real-interventions-list";

export const Route = createFileRoute("/app/interventions/")({
  head: () => ({ meta: [{ title: "Interventions — Entreprise" }] }),
  component: RealInterventionsList,
});
