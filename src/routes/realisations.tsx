import { createFileRoute } from "@tanstack/react-router";
import { ProjectsPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/realisations")({ head: () => ({meta:[{title:"Réalisations | WANDA FROID"},{name:"description",content:"Découvrez les réalisations et chantiers WANDA FROID."}]}), component: () => <PublicLayout><ProjectsPage /></PublicLayout> });
