import { createFileRoute } from "@tanstack/react-router";
import { ManagedPublicPage } from "@/components/managed-public-page";
import { PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/a-propos")({
  loader: () => loadPublicPageSeo("a-propos"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "À propos | Notre entreprise";
    const description = loaderData?.description || "Découvrez l’entreprise, son approche et les informations qu’elle souhaite présenter.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><ManagedPublicPage slug="a-propos" /></PublicLayout>,
});
