import { createFileRoute } from "@tanstack/react-router";
import { RealContractsList } from "@/components/real-contracts-page";

export const Route = createFileRoute("/app/contrats/")({
  head: () => ({ meta: [{ title: "Contrats — Wanda Froid" }] }),
  component: RealContractsList,
});
