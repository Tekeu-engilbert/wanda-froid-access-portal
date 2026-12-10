import { createFileRoute } from "@tanstack/react-router";
import { ManagedPublicPage } from "@/components/managed-public-page";
import { PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/realisations")({
  loader: () => loadPublicPageSeo("realisations"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Réalisations | Froid et climatisation";
    const description = loaderData?.description || "Découvrez les projets et environnements techniques présentés par votre entreprise.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><ManagedPublicPage slug="realisations" /></PublicLayout>,
});
