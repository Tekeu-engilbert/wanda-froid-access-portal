import { createFileRoute } from "@tanstack/react-router";
import { AdvicePage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/conseils")({ head: () => ({meta:[{title:"Conseils | WANDA FROID"},{name:"description",content:"Conseils d'entretien et bonnes pratiques pour vos équipements frigorifiques et climatisation."}]}), component: () => <PublicLayout><AdvicePage /></PublicLayout> });
