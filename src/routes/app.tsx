import { createFileRoute, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { displayFirstName } from "@/lib/auth-messages";
import { demoUser, endDemoSession, hasDemoSession } from "@/lib/demo-auth";
import { useEffect, useState } from "react";
import { LogOut, Search, ChevronDown, Eye, FlaskConical } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { roleLabels } from "@/lib/menus";
import { RoleContext } from "@/lib/role-context";
import { appPageFromPath, canAccessAppPage, defaultRoleFor, isRealWorkflowEnabled, landingPathFor } from "@/lib/role-access";
import type { Role } from "@/lib/menus";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Wanda Froid — Espace de gestion" },
      { name: "description", content: "Espace de gestion Wanda Froid." },
      { property: "og:title", content: "Wanda Froid — Espace de gestion" },
      { property: "og:description", content: "Espace de gestion Wanda Froid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  ssr: false,
  beforeLoad: async ({ location }) => {
    // Le mode démo est isolé : il ne représente jamais un compte Supabase.
    if (hasDemoSession()) {
      return { user: demoUser, isDemo: true as const, roles: Object.keys(roleLabels) as Role[] };
    }

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/connexion" });

    // Contrôle serveur de l'état du profil avant toute lecture des rôles.
    // La fonction SECURITY DEFINER permet aussi de détecter un profil désactivé,
    // dont les politiques RLS masquent volontairement les lignes.
    const { data: active, error: profileError } = await supabase.rpc("is_profile_active", {
      _user_id: data.user.id,
    });
    if (profileError || active !== true) throw redirect({ to: "/connexion" });

    const { data: assignedRows, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    if (rolesError || !assignedRows?.length) throw redirect({ to: "/connexion" });

    const roles = [...new Set(assignedRows.map((row) => row.role))] as Role[];
    const requestedPage = appPageFromPath(location.pathname);
    if (!canAccessAppPage(requestedPage, roles)) {
      throw redirect({ to: landingPathFor(defaultRoleFor(roles)) as never });
    }

    return {
      user: { email: data.user.email, user_metadata: data.user.user_metadata },
      isDemo: false as const,
      roles,
    };
  },
  component: AppLayout,
});

function AppLayout() {
  const [searchText, setSearchText] = useState("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isDemo, roles } = Route.useRouteContext();
  const [role, setRoleState] = useState<Role>(() => defaultRoleFor(roles));
  const firstName = displayFirstName(user);

  useEffect(() => {
    if (!roles.includes(role)) setRoleState(defaultRoleFor(roles));
  }, [role, roles]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    if (isDemo) endDemoSession();
    else await supabase.auth.signOut();
    await navigate({ to: "/connexion", replace: true });
  }

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const clientPath = pathname === "/app/suivi-travaux" || pathname === "/app/nos-offres" || pathname.startsWith("/app/mon-") || pathname.startsWith("/app/mes-");
  // Contrôle réactif à chaque navigation, même lorsque la route parent reste montée.
  const routeAllowed = isDemo || canAccessAppPage(appPageFromPath(pathname), roles);
  // En compte réel, seule la boîte de réception des demandes publiques est
  // actuellement reliée à Supabase. Les autres écrans métier restent des maquettes.
  const realFeatureUnavailable = !isDemo && !isRealWorkflowEnabled(pathname);

  useEffect(() => {
    if (role === "client" && !clientPath) void navigate({ to: "/app/$page", params: { page: "mon-tableau-de-bord" } });
  }, [role, clientPath, navigate]);

  const setRole = (r: Role) => {
    // Le rôle d'affichage ne peut jamais dépasser les rôles attribués par la base.
    if (!roles.includes(r)) return;
    setRoleState(r);
    void navigate({ to: landingPathFor(r) as never });
  };

  return (
    <RoleContext.Provider value={{ role, roles, setRole, isDemo }}>
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background font-sans">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            {isDemo ? (
              <div role="status" className="flex flex-wrap items-center justify-center gap-2 bg-amber-100 px-3 py-2 text-center text-xs font-semibold text-amber-950 sm:text-sm">
                <FlaskConical className="h-4 w-4" />
                MODE DÉMONSTRATION — DONNÉES FICTIVES — Aucune action n'est transmise à Supabase
              </div>
            ) : (
              <div role="status" className="flex flex-wrap items-center justify-center gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-950 sm:text-sm">
                <FlaskConical className="h-4 w-4" />
                VERSION EN CONSTRUCTION — Les interventions, rapports terrain, planning, devis, factures et contrats ne sont pas encore enregistrés dans une base métier partagée. Les référentiels Clients et Équipements sont désormais synchronisés.
              </div>
            )}
            <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-card px-3 sm:gap-3 sm:px-4">
              <SidebarTrigger aria-label="Ouvrir ou fermer le menu" />
              <img src="/logo-wanda-froid.svg" alt="Wanda Froid" className="hidden h-11 w-auto shrink-0 object-contain md:block" />
              <div className="relative min-w-24 flex-1 md:max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={searchText}
                  onChange={e => setSearchText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key !== "Enter" || !searchText.trim()) return;
                    const q = searchText.trim().toLowerCase();
                    const target = q.includes("factur") ? "/app/documents/facture" : q.includes("devis") ? "/app/documents/devis" : q.includes("contrat") ? "/app/contrats" : q.includes("équip") || q.includes("equip") ? "/app/equipements" : q.includes("client") ? "/app/clients" : q.includes("planning") || q.includes("intervention") ? "/app/planning" : q.includes("demande") ? "/app/demandes" : "/app/tableau-de-bord";
                    void navigate({ to: target as never });
                  }}
                  placeholder="Rechercher : clients, équipements, contrats…"
                  aria-label="Rechercher dans Wanda Froid"
                  className="pl-8"
                />
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {(isDemo || roles.length > 1) ? (
                  <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                    <SelectTrigger aria-label="Changer de rôle attribué" className="h-9 w-auto gap-1 border-dashed border-accent">
                      <Eye className="h-4 w-4 text-primary" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(isDemo ? Object.keys(roleLabels) as Role[] : roles).map((r) => (
                        <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="hidden rounded-md border px-3 py-2 text-xs font-medium text-muted-foreground sm:inline">{roleLabels[role]}</span>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-9 gap-1 px-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                        {firstName.charAt(0)}
                      </span>
                      <span className="hidden sm:inline">{firstName}</span>
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>{firstName}{isDemo ? " · Démo" : ""}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => void signOut()}>
                      <LogOut className="h-4 w-4" /> Se déconnecter
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>
            <main className="flex-1 p-4 sm:p-6">
              {!routeAllowed ? (
                <div role="alert" className="m-6 rounded-xl border bg-card p-8 text-center">
                  <h1 className="text-xl font-bold text-navy">Accès non autorisé</h1>
                  <p className="mt-2 text-muted-foreground">Votre compte ne possède pas le rôle nécessaire pour consulter cette rubrique.</p>
                  <Button className="mt-4" onClick={() => void navigate({ to: landingPathFor(defaultRoleFor(roles)) as never })}>Revenir à mon espace</Button>
                </div>
              ) : realFeatureUnavailable ? (
                <div role="status" className="m-6 rounded-xl border border-amber-300 bg-amber-50 p-8 text-center text-amber-950">
                  <h1 className="text-xl font-bold">Fonctionnalité non connectée</h1>
                  <p className="mx-auto mt-2 max-w-2xl text-sm">Cet écran contient encore des données et des actions de démonstration. Pour éviter toute fausse saisie, ses interactions restent désactivées sur les comptes réels jusqu’à leur connexion à la base métier partagée.</p>
                  {(roles.includes("admin") || roles.includes("secretaire")) && <Button className="mt-4" onClick={() => void navigate({ to: "/app/$page", params: { page: "demandes" } })}>Ouvrir les demandes réellement reçues</Button>}
                </div>
              ) : role === "client" && !clientPath ? (
                <div className="m-6 rounded-xl border bg-card p-8 text-center"><h1 className="text-xl font-bold text-navy">Accès réservé</h1><p className="mt-2 text-muted-foreground">Cette page ne fait pas partie de votre espace client.</p></div>
              ) : <Outlet />}
            </main>
          </div>
        </div>
      </SidebarProvider>
    </RoleContext.Provider>
  );
}
