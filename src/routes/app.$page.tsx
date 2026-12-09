import { createFileRoute, notFound } from "@tanstack/react-router";
import { pages } from "@/lib/menus";
import { useRole } from "@/lib/role-context";
import { ClientPortalLivePage } from "@/components/client-portal-live";
import { PublicIntakeInbox } from "@/components/public-intake-inbox";
import { AdminUsersPage } from "@/components/admin-users-page";
import { AdminChecklistsPage } from "@/components/admin-checklists-page";
import { SparePartsManagementPage } from "@/components/spare-parts-tracking";
import { PurchasesManagementPage } from "@/components/purchases-management";
import { RealProfitabilityPage } from "@/components/real-profitability-page";
import { ServiceCatalogAdminPage } from "@/components/service-catalog-admin";
import { AdminSettingsPage } from "@/components/admin-settings-page";
import { OutgoingCommunicationsPage } from "@/components/outgoing-communications-page";
import { TechnicianProfilePage } from "@/components/technician-profile-page";
import { PublicSitePagesAdmin } from "@/components/public-site-pages-admin";

export const Route = createFileRoute("/app/$page")({
  loader: ({ params }) => {
    const p = pages[params.page];
    if (!p) throw notFound();
    return { title: p.title };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} — Wanda Froid` : "Wanda Froid" }],
  }),
  component: PageView,
  notFoundComponent: () => <p className="text-muted-foreground">Page introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette page n'a pas pu s'afficher.</p>,
});

function PageView() {
  const { title } = Route.useLoaderData();
  const { role } = useRole();
  const page = Route.useParams().page;
  const clientPages = ["mon-tableau-de-bord", "mes-appareils", "suivi-travaux", "mes-devis", "mes-factures", "mes-contrats", "nos-offres", "mes-demandes", "mon-profil"];
  if (role === "client" && clientPages.includes(page)) return <ClientPortalLivePage page={page} />;
  if (page === "demandes" && role !== "admin" && role !== "secretaire") {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <h1 className="text-xl font-bold text-navy">Accès réservé</h1>
        <p className="mt-2 text-muted-foreground">La consultation des demandes du site public est réservée aux profils Administrateur et Secrétaire actifs.</p>
      </div>
    );
  }
  if (page === "demandes") return <PublicIntakeInbox />;
  if (page === "utilisateurs") return <AdminUsersPage />;
  if (page === "checklists") return <AdminChecklistsPage />;
  if (page === "pieces") return <SparePartsManagementPage />;
  if (page === "achats") return <PurchasesManagementPage />;
  if (page === "catalogue-prestations" && (role === "admin" || role === "secretaire")) return <ServiceCatalogAdminPage />;
  if (page === "rentabilite" && role === "admin") return <RealProfitabilityPage />;
  if (page === "parametres" && role === "admin") return <AdminSettingsPage />;
  if (page === "site-vitrine" && role === "admin") return <PublicSitePagesAdmin />;
  if (page === "envois" && role === "secretaire") return <OutgoingCommunicationsPage />;
  if (page === "mon-profil" && role === "technicien") return <TechnicianProfilePage />;
  if (clientPages.includes(page)) return <div className="rounded-xl border bg-card p-8 text-center"><h1 className="text-xl font-bold text-navy">Espace réservé aux clients</h1><p className="mt-2 text-muted-foreground">Cette rubrique est réservée aux comptes clients associés à un dossier client actif.</p></div>;
  return (
    <div>
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
      <div className="mt-6 rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
        Cette rubrique est en cours de développement et n’est pas encore disponible.
      </div>
    </div>
  );
}
