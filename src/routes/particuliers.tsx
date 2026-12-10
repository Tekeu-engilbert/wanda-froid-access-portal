import { createFileRoute } from "@tanstack/react-router";
import { IndividualsPage, PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/particuliers")({
  loader: () => loadPublicPageSeo("particuliers"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Solutions pour les particuliers | Climatisation";
    const description = loaderData?.description || "Installation, entretien et dépannage de climatisation résidentielle et solutions de froid domestique.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><IndividualsPage /></PublicLayout>,
});
