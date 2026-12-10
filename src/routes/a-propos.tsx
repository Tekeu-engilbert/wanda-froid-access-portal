import { createFileRoute } from "@tanstack/react-router";
import { ManagedPublicPage } from "@/components/managed-public-page";
import { PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/a-propos")({
  head: () => ({
    meta: [
      { title: "À propos | Notre entreprise" },
      { name: "description", content: "Découvrez l’entreprise, son approche et les informations qu’elle souhaite présenter." },
      { property: "og:title", content: "À propos | Notre entreprise" },
      { property: "og:description", content: "Présentation et approche de l’entreprise." },
    ],
  }),
  component: () => <PublicLayout><ManagedPublicPage slug="a-propos" /></PublicLayout>,
});
