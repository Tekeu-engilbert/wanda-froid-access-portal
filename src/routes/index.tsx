import { createFileRoute } from "@tanstack/react-router";
import { HomePage, PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/")({
  loader: () => loadPublicPageSeo("accueil"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Entreprise | Froid commercial, climatisation & maintenance";
    const description = loaderData?.description || "Présentation des prestations de froid commercial, climatisation, maintenance et dépannage pour les professionnels et les particuliers.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><HomePage /></PublicLayout>,
});
