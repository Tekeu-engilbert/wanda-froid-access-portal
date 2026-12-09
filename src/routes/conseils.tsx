import { createFileRoute } from "@tanstack/react-router";
import { ManagedAdvicePage } from "@/components/managed-advice-page";
import { PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/conseils")({
  head: () => ({
    meta: [
      { title: "Conseils et ressources" },
      { name: "description", content: "Conseils et ressources pratiques sur le froid, la climatisation et l’entretien des équipements." },
      { property: "og:title", content: "Conseils et ressources" },
      { property: "og:description", content: "Conseils et ressources pratiques sur le froid et la climatisation." },
    ],
  }),
  component: () => <PublicLayout><ManagedAdvicePage /></PublicLayout>,
});
