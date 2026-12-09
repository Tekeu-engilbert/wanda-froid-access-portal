import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage, PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({ meta: [
    { title: "Politique de confidentialité | Entreprise" },
    { name: "description", content: "Informations sur les données collectées lors des demandes de contact." },
    { property: "og:title", content: "Politique de confidentialité | Entreprise" },
    { property: "og:description", content: "Informations sur les données du formulaire, leur utilisation, leur conservation et les droits des personnes." },
  ]}),
  component: () => <PublicLayout><PrivacyPage /></PublicLayout>,
});
