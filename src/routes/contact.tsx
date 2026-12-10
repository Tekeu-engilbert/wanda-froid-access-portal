import { createFileRoute } from "@tanstack/react-router";
import { PublicContactPage } from "@/components/public-contact-page";
import { ManagedPublicPage } from "@/components/managed-public-page";
import { PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact, devis et dépannage" },
      { name: "description", content: "Contactez votre entreprise pour une demande de devis, une installation, un contrat de maintenance ou un dépannage." },
      { property: "og:title", content: "Contact, devis et dépannage" },
      { property: "og:description", content: "Décrivez votre projet ou votre demande à votre entreprise." },
    ],
  }),
  component: () => <PublicLayout><ManagedPublicPage slug="contact"><PublicContactPage /></ManagedPublicPage></PublicLayout>,
});
