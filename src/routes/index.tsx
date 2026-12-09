import { createFileRoute } from "@tanstack/react-router";
import { HomePage, PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "WANDA FROID | Froid commercial, climatisation & maintenance" },
    { name: "description", content: "Présentation des prestations de froid commercial, climatisation, maintenance et dépannage pour les professionnels et les particuliers." },
    { property: "og:title", content: "WANDA FROID — Froid, climatisation et maintenance" },
    { property: "og:description", content: "Froid et climatisation : découvrez les prestations présentées par WANDA FROID et préparez votre demande." },
    { property: "og:type", content: "website" },
  ]}),
  component: () => <PublicLayout><HomePage /></PublicLayout>,
});
