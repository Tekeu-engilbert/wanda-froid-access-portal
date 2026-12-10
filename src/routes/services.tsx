import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage, PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/services")({
  loader: () => loadPublicPageSeo("services"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Services de froid et climatisation | Votre entreprise";
    const description = loaderData?.description || "Découvrez les prestations de froid commercial, chambres froides, climatisation, maintenance et dépannage.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><ServicesPage /></PublicLayout>,
});
