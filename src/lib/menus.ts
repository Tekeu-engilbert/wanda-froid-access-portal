import {
  LayoutDashboard, Users, Wrench, CalendarDays, ClipboardList, FileSignature, FileText,
  Receipt, TrendingUp, UserCog, Settings, Sun, UserCircle, Inbox, Send, Cpu, Activity,
  Tag, MessageSquare, ClipboardCheck, Package, type LucideIcon,
} from "lucide-react";

export type Role = "admin" | "technicien" | "secretaire" | "employe" | "client";

export const roleLabels: Record<Role, string> = {
  admin: "Administrateur",
  technicien: "Technicien",
  secretaire: "Secrétaire",
  employe: "Employé",
  client: "Client",
};

// Prénom fictif affiché dans le menu utilisateur (maquette).
export const demoFirstNames: Record<Role, string> = {
  admin: "Wanda",
  technicien: "Karim",
  secretaire: "Sophie",
  employe: "Lucas",
  client: "M. Martin",
};

export type PageDef = { title: string; icon: LucideIcon };

export const pages: Record<string, PageDef> = {
  "tableau-de-bord": { title: "Tableau de bord", icon: LayoutDashboard },
  clients: { title: "Clients", icon: Users },
  equipements: { title: "Équipements", icon: Wrench },
  planning: { title: "Planning", icon: CalendarDays },
  interventions: { title: "Interventions", icon: ClipboardList },
  contrats: { title: "Contrats", icon: FileSignature },
  devis: { title: "Devis", icon: FileText },
  factures: { title: "Factures", icon: Receipt },
  rentabilite: { title: "Rentabilité", icon: TrendingUp },
  utilisateurs: { title: "Utilisateurs", icon: UserCog },
  checklists: { title: "Checklists techniques", icon: ClipboardCheck },
  pieces: { title: "Pièces détachées", icon: Package },
  parametres: { title: "Paramètres", icon: Settings },
  "ma-journee": { title: "Ma journée", icon: Sun },
  "mon-profil": { title: "Mon profil", icon: UserCircle },
  demandes: { title: "Demandes", icon: Inbox },
  envois: { title: "Envois", icon: Send },
  "mon-tableau-de-bord": { title: "Mon tableau de bord", icon: LayoutDashboard },
  "mes-appareils": { title: "Mes appareils", icon: Cpu },
  "suivi-travaux": { title: "Suivi de mes travaux", icon: Activity },
  "mes-devis": { title: "Mes devis", icon: FileText },
  "mes-factures": { title: "Mes factures", icon: Receipt },
  "mes-contrats": { title: "Mes contrats", icon: FileSignature },
  "nos-offres": { title: "Nos offres", icon: Tag },
  "catalogue-prestations": { title: "Catalogue des prestations", icon: Tag },
  "mes-demandes": { title: "Mes demandes", icon: MessageSquare },
};

export const menus: Record<Role, string[]> = {
  admin: ["tableau-de-bord", "clients", "equipements", "planning", "interventions", "contrats", "devis", "factures", "demandes", "rentabilite", "utilisateurs", "checklists", "pieces", "catalogue-prestations", "parametres"],
  technicien: ["ma-journee", "interventions", "equipements", "mon-profil"],
  secretaire: ["tableau-de-bord", "clients", "equipements", "planning", "contrats", "demandes", "devis", "factures", "envois", "checklists", "pieces", "catalogue-prestations"],
  employe: ["clients", "equipements", "planning"],
  client: ["mon-tableau-de-bord", "mes-appareils", "suivi-travaux", "mes-devis", "mes-factures", "mes-contrats", "nos-offres", "mes-demandes", "mon-profil"],
};
