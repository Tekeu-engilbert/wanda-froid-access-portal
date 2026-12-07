import { createFileRoute } from "@tanstack/react-router";
import { AboutPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/a-propos")({ head: () => ({meta:[{title:"À propos | WANDA FROID"},{name:"description",content:"Découvrez l'approche et les engagements de WANDA FROID."}]}), component: () => <PublicLayout><AboutPage /></PublicLayout> });
