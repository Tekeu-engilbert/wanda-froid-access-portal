import { createFileRoute } from "@tanstack/react-router";
import { HomePage, PublicLayout } from "@/components/public-site";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "WANDA FROID | Froid commercial, climatisation & maintenance" },
    { name: "description", content: "Installation, maintenance et dépannage frigorifique et climatisation pour les professionnels et les particuliers." },
    { property: "og:title", content: "WANDA FROID — Le froid maîtrisé, votre confort assuré" },
    { property: "og:description", content: "Des solutions de réfrigération et de climatisation pour les professionnels et les particuliers." },
    { property: "og:type", content: "website" },
  ]}),
  component: () => <PublicLayout><HomePage /></PublicLayout>,
});
