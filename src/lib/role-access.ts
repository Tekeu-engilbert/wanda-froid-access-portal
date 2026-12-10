import { menus, type Role } from "@/lib/menus";

/** Les écritures du référentiel sont réservées aux rôles autorisés par les politiques RLS. */
export function canManageBusinessRecords(roles: Role[]): boolean {
  return roles.some((role) => role === "admin" || role === "secretaire" || role === "technicien");
}

/** Customer and equipment master data are managed only by admin/secretary. */
export function canManageCustomerRecords(roles: Role[]): boolean {
  return roles.some((role) => role === "admin" || role === "secretaire");
}

/** Convertit toute URL privée connue en permission métier canonique. */
export function appPageFromPath(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "") || "/app";
  if (path === "/app") return null;
  const tail = path.slice("/app/".length);
  if (tail === "tableau-de-bord") return "tableau-de-bord";
  if (tail === "ma-journee") return "ma-journee";
  if (tail === "checklists") return "checklists";
  if (tail.startsWith("clients")) return "clients";
  if (tail.startsWith("equipements")) return "equipements";
  if (tail.startsWith("interventions")) return "interventions";
  if (tail.startsWith("terrain/")) return "interventions";
  if (tail === "planning") return "planning";
  if (tail.startsWith("contrats")) return "contrats";
  if (tail === "documents" || tail === "documents/") return "documents";
  if (tail.startsWith("documents/devis")) return "devis";
  if (tail.startsWith("documents/facture")) return "factures";
  if (tail.startsWith("documents/bon")) return "interventions";
  return tail.split("/")[0] || null;
}

export function canAccessAppPage(page: string | null, roles: Role[]): boolean {
  if (!page) return true;
  if (page === "documents") return roles.some((role) => role === "admin" || role === "secretaire");
  return roles.some((role) => menus[role].includes(page));
}

export function defaultRoleFor(roles: Role[]): Role {
  const priority: Role[] = ["admin", "secretaire", "technicien", "employe", "client"];
  return priority.find((role) => roles.includes(role)) ?? "employe";
}

export function landingPathFor(role: Role): string {
  const first = menus[role][0] ?? "tableau-de-bord";
  const staticPaths: Record<string, string> = {
    "tableau-de-bord": "/app/tableau-de-bord",
    "ma-journee": "/app/ma-journee",
    clients: "/app/clients",
    equipements: "/app/equipements",
    planning: "/app/planning",
    interventions: "/app/interventions",
    contrats: "/app/contrats",
  };
  return staticPaths[first] ?? `/app/${first}`;
}

/** Flux réellement connectés au backend métier partagé. */
export function isRealWorkflowEnabled(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/app/parametres"
    || path === "/app/envois"
    || path === "/app/utilisateurs"
    || path === "/app/tableau-de-bord"
    || path === "/app/ma-journee"
    || path === "/app/checklists"
    || path === "/app/pieces"
    || path === "/app/achats"
    || path === "/app/catalogue-prestations"
    || path === "/app/site-vitrine"
    || path === "/app/rentabilite"
    || path === "/app/demandes"
    || path === "/app/clients" || path.startsWith("/app/clients/")
    || path === "/app/equipements" || path.startsWith("/app/equipements/")
    || path === "/app/interventions" || path.startsWith("/app/interventions/")
    || path === "/app/planning"
    || path === "/app/contrats" || path.startsWith("/app/contrats/")
    || path === "/app/documents" || path === "/app/documents/bon"
    || path.startsWith("/app/terrain/")
    || path === "/app/documents/devis" || path.startsWith("/app/documents/devis/")
    || path === "/app/documents/facture"
    || path.startsWith("/app/mon-tableau-de-bord")
    || path.startsWith("/app/mes-appareils")
    || path.startsWith("/app/suivi-travaux")
    || path.startsWith("/app/mes-devis")
    || path.startsWith("/app/mes-factures")
    || path.startsWith("/app/mes-contrats")
    || path.startsWith("/app/nos-offres")
    || path.startsWith("/app/mes-demandes")
    || path.startsWith("/app/mon-profil");
}
