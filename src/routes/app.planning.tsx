import { createFileRoute } from "@tanstack/react-router";
import { RealPlanning } from "@/components/real-planning";

export const Route = createFileRoute("/app/planning")({
  head: () => ({ meta: [{ title: "Planning — Entreprise" }] }),
  component: RealPlanning,
});
