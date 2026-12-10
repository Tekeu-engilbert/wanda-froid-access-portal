import { createFileRoute } from "@tanstack/react-router";
import { ManagedAdvicePage } from "@/components/managed-advice-page";
import { PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/conseils")({
  loader: () => loadPublicPageSeo("conseils"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Conseils et ressources";
    const description = loaderData?.description || "Conseils et ressources pratiques sur le froid, la climatisation et l’entretien des équipements.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><ManagedAdvicePage /></PublicLayout>,
});
