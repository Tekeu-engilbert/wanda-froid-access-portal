import { createFileRoute } from "@tanstack/react-router";
import { ProfessionalsPage, PublicLayout } from "@/components/public-site";
import { ManagedPageSections } from "@/components/managed-page-sections";

export const Route = createFileRoute("/professionnels")({
  head: () => ({ meta: [
    { title: "Solutions pour les professionnels | Froid commercial" },
    { name: "description", content: "Froid commercial, chambres froides, vitrines réfrigérées, climatisation et maintenance pour les établissements professionnels." },
    { property: "og:title", content: "Solutions pour les professionnels | Froid commercial" },
    { property: "og:description", content: "Prestations de froid et climatisation pour les professionnels." },
  ]}),
  component: () => <PublicLayout><><ProfessionalsPage /><ManagedPageSections slug="professionnels" /></></PublicLayout>,
});
