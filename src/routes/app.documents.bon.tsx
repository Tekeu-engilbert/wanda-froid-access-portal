import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/documents/bon")({
  beforeLoad: () => {
    throw redirect({ to: "/app/interventions" });
  },
});
