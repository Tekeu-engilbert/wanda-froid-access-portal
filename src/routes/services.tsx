import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Services de froid et climatisation | Votre entreprise" },
      { name: "description", content: "Découvrez les prestations de froid commercial, chambres froides, climatisation, maintenance et dépannage." },
      { property: "og:title", content: "Services de froid et climatisation" },
      { property: "og:description", content: "Installation, maintenance et dépannage frigorifique et climatisation." },
    ],
  }),
  component: () => <PublicLayout><ServicesPage /></PublicLayout>,
});
