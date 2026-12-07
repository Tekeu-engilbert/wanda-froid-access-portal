import { createFileRoute } from "@tanstack/react-router";
import { ContactPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/contact")({ head: () => ({meta:[{title:"Contact | WANDA FROID"},{name:"description",content:"Contactez WANDA FROID pour un projet, une demande de devis ou un dépannage."}]}), component: () => <PublicLayout><ContactPage /></PublicLayout> });
