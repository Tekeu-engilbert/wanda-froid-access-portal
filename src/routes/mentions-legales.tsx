import { createFileRoute } from "@tanstack/react-router";
import { LegalNoticePage, PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/mentions-legales")({
  loader: () => loadPublicPageSeo("mentions-legales"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Mentions légales | Entreprise";
    const description = loaderData?.description || "Informations légales relatives à l’éditeur du site.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><LegalNoticePage /></PublicLayout>,
});
