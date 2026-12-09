import { createFileRoute } from "@tanstack/react-router";
import { LegalNoticePage, PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/mentions-legales")({
  head: () => ({ meta: [
    { title: "Mentions légales | WANDA FROID" },
    { name: "description", content: "Informations légales relatives au site WANDA FROID." },
    { property: "og:title", content: "Mentions légales | WANDA FROID" },
    { property: "og:description", content: "Informations sur l’éditeur, l’hébergement et les conditions de publication du site WANDA FROID." },
  ]}),
  component: () => <PublicLayout><LegalNoticePage /></PublicLayout>,
});
