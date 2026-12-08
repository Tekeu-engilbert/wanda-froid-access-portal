import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/terrain/$id/rapport")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/app/interventions/$id", params: { id: params.id } });
  },
});
