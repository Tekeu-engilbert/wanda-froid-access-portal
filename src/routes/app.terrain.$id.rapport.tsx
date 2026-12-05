import { createFileRoute, Navigate, notFound } from "@tanstack/react-router";
import { myDay } from "@/lib/mock-technician";

export const Route = createFileRoute("/app/terrain/$id/rapport")({
  loader: ({ params }) => {
    const job = myDay.find((item) => item.id === params.id);
    if (!job) throw notFound();
    return { id: job.id };
  },
  head: () => ({ meta: [{ title: "Bon d'intervention — Wanda Froid" }] }),
  component: LegacyReportRedirect,
  notFoundComponent: () => <p className="text-muted-foreground">Intervention introuvable.</p>,
});

function LegacyReportRedirect() {
  const { id } = Route.useLoaderData();
  return <Navigate to="/app/interventions/$id" params={{ id }} />;
}
