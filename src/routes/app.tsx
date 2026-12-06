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
import { menus, roleLabels, type Role } from "@/lib/menus";
import { RoleContext } from "@/lib/role-context";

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
  beforeLoad: async () => {
    // Demo sessions are local UI state only. They never become Supabase identities.
    if (hasDemoSession()) return { user: demoUser, isDemo: true as const };
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/connexion" });
    return {
      user: { email: data.user.email, user_metadata: data.user.user_metadata },
      isDemo: false as const,
    };
  },
  component: AppLayout,
});

function AppLayout() {
  const [role, setRoleState] = useState<Role>("admin");
  const [searchText, setSearchText] = useState("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isDemo } = Route.useRouteContext();
  const firstName = displayFirstName(user);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    if (isDemo) endDemoSession();
    else await supabase.auth.signOut();
    await navigate({ to: "/connexion", replace: true });
  }

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const clientPath = pathname === "/app/suivi-travaux" || pathname === "/app/nos-offres" || pathname.startsWith("/app/mon-") || pathname.startsWith("/app/mes-");

  useEffect(() => {
    if (role === "client" && !clientPath) void navigate({ to: "/app/$page", params: { page: "mon-tableau-de-bord" } });
  }, [role, clientPath, navigate]);

  const setRole = (r: Role) => {
    setRoleState(r);
    const first = menus[r][0];
    if (first) void navigate({ to: "/app/$page", params: { page: first } });
  };

  return (
    <RoleContext.Provider value={{ role, setRole }}>
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background font-sans">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            {isDemo && (
              <div role="status" className="flex flex-wrap items-center justify-center gap-2 bg-amber-100 px-3 py-2 text-center text-xs font-semibold text-amber-950 sm:text-sm">
                <FlaskConical className="h-4 w-4" />
                MODE DÉMONSTRATION — DONNÉES FICTIVES — Aucune action n'est transmise à Supabase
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
                <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                  <SelectTrigger aria-label="Voir en tant que" className="h-9 w-auto gap-1 border-dashed border-accent">
                    <Eye className="h-4 w-4 text-primary" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(roleLabels) as Role[]).map((r) => (
                      <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
              {role === "client" && !clientPath ? <div className="m-6 rounded-xl border bg-card p-8 text-center"><h1 className="text-xl font-bold text-navy">Accès réservé</h1><p className="mt-2 text-muted-foreground">Cette page ne fait pas partie de votre espace client.</p></div> : <Outlet />}
            </main>
          </div>
        </div>
      </SidebarProvider>
    </RoleContext.Provider>
  );
}
