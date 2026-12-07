import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage, PublicLayout } from "@/components/public-site";
export const Route = createFileRoute("/services")({ head: () => ({meta:[{title:"Nos services | WANDA FROID"},{name:"description",content:"Froid commercial, climatisation, chambres froides, dépannage et maintenance."}]}), component: () => <PublicLayout><ServicesPage /></PublicLayout> });
