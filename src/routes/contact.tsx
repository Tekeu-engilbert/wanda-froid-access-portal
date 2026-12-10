import { createFileRoute } from "@tanstack/react-router";
import { PublicContactPage } from "@/components/public-contact-page";
import { ManagedPublicPage } from "@/components/managed-public-page";
import { PublicLayout } from "@/components/public-site";
import { loadPublicPageSeo } from "@/lib/public-page-seo";

export const Route = createFileRoute("/contact")({
  loader: () => loadPublicPageSeo("contact"),
  head: ({ loaderData }) => {
    const title = loaderData?.title || "Contact, devis et dépannage";
    const description = loaderData?.description || "Contactez votre entreprise pour une demande de devis, une installation, un contrat de maintenance ou un dépannage.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ] };
  },
  component: () => <PublicLayout><ManagedPublicPage slug="contact"><PublicContactPage /></ManagedPublicPage></PublicLayout>,
});
