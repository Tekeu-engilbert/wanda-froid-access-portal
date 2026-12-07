import { createFileRoute } from "@tanstack/react-router";
import { ProfessionalsPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/professionnels")({ head: () => ({meta:[{title:"Professionnels | WANDA FROID"},{name:"description",content:"Solutions de froid commercial, chambres froides, climatisation et maintenance pour les entreprises."}]}), component: () => <PublicLayout><ProfessionalsPage /></PublicLayout> });
