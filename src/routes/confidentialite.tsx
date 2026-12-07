import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage, PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({ meta: [
    { title: "Politique de confidentialité | WANDA FROID" },
    { name: "description", content: "Informations sur les données collectées lors des demandes de contact adressées à WANDA FROID." },
    { property: "og:title", content: "Politique de confidentialité | WANDA FROID" },
  ]}),
  component: () => <PublicLayout><PrivacyPage /></PublicLayout>,
});
