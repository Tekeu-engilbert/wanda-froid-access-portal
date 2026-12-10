import { createFileRoute } from "@tanstack/react-router";
import { ProfessionalsPage, PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/professionnels")({
  loader: () => loadPublicPageSeo("professionnels"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Solutions pour les professionnels | Froid commercial";
    const description = loaderData?.description || "Froid commercial, chambres froides, vitrines réfrigérées, climatisation et maintenance pour les établissements professionnels.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><ProfessionalsPage /></PublicLayout>,
});
