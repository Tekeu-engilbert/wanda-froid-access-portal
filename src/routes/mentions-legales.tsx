import { createFileRoute } from "@tanstack/react-router";
import { LegalNoticePage, PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/mentions-legales")({
  head: () => ({ meta: [
    { title: "Mentions légales | Entreprise" },
    { name: "description", content: "Informations légales relatives à l’éditeur du site." },
    { property: "og:title", content: "Mentions légales | Entreprise" },
    { property: "og:description", content: "Informations sur l’éditeur, l’hébergement et les conditions de publication du site." },
  ]}),
  component: () => <PublicLayout><LegalNoticePage /></PublicLayout>,
});
