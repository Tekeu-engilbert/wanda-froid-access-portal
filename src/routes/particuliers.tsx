import { createFileRoute } from "@tanstack/react-router";
import { IndividualsPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/particuliers")({ head: () => ({meta:[{title:"Particuliers | WANDA FROID"},{name:"description",content:"Installation, entretien et dépannage de climatisation et solutions de froid domestique."}]}), component: () => <PublicLayout><IndividualsPage /></PublicLayout> });
