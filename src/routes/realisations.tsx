import { createFileRoute } from "@tanstack/react-router";
import { ManagedPublicPage } from "@/components/managed-public-page";
import { PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/realisations")({
  head: () => ({
    meta: [
      { title: "Réalisations | Froid et climatisation" },
      { name: "description", content: "Découvrez les projets et environnements techniques présentés par votre entreprise." },
      { property: "og:title", content: "Réalisations | Froid et climatisation" },
      { property: "og:description", content: "Projets et environnements techniques en froid et climatisation." },
    ],
  }),
  component: () => <PublicLayout><ManagedPublicPage slug="realisations" /></PublicLayout>,
});
