import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage, PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/confidentialite")({
  loader: () => loadPublicPageSeo("confidentialite"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Politique de confidentialité | Entreprise";
    const description = loaderData?.description || "Informations sur les données collectées lors des demandes de contact.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><PrivacyPage /></PublicLayout>,
});
