import { createFileRoute } from "@tanstack/react-router";
import { IndividualsPage, PublicLayout } from "@/components/public-site";
import { ManagedPageSections } from "@/components/managed-page-sections";

export const Route = createFileRoute("/particuliers")({
  head: () => ({ meta: [
    { title: "Solutions pour les particuliers | Climatisation" },
    { name: "description", content: "Installation, entretien et dépannage de climatisation résidentielle et solutions de froid domestique." },
    { property: "og:title", content: "Solutions pour les particuliers | Climatisation" },
    { property: "og:description", content: "Prestations de climatisation et de froid domestique pour les particuliers." },
  ]}),
  component: () => <PublicLayout><><IndividualsPage /><ManagedPageSections slug="particuliers" /></></PublicLayout>,
});
