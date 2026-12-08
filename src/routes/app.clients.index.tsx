import { createFileRoute } from "@tanstack/react-router";
import { RealClientsList } from "@/components/real-clients-list";

export const Route = createFileRoute("/app/clients/")({
  head: () => ({ meta: [{ title: "Clients — Wanda Froid" }] }),
  component: RealClientsList,
});
