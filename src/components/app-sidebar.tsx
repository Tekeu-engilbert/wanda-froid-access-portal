import { Link, useRouterState } from "@tanstack/react-router";

import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { menus, pages, roleLabels } from "@/lib/menus";
import { useRole } from "@/lib/role-context";

export function AppSidebar() {
  const { role } = useRole();
  const { setOpenMobile } = useSidebar();
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-1 py-1.5">
          <img src="/logo-wanda-froid.svg" alt="Wanda Froid — L'excellence au service de vos équipements" className="h-auto w-36 max-w-full object-contain" />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{roleLabels[role]}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menus[role].map((slug) => {
                const p = pages[slug];
                if (!p) return null;
                const Icon = p.icon;
                const staticRoute: Record<string, string> = {
                  "tableau-de-bord": "/app/tableau-de-bord",
                  "ma-journee": "/app/ma-journee",
                  planning: "/app/planning",
                  clients: "/app/clients",
                  equipements: "/app/equipements",
                  interventions: "/app/interventions",
                  devis: "/app/documents/devis",
                  factures: "/app/documents/facture",
                  contrats: "/app/contrats",
                };
                const target = staticRoute[slug];
                const active = path === `/app/${slug}` || path === `/app/${slug}/`
                  || (slug === "devis" && path.startsWith("/app/documents/devis"))
                  || (slug === "factures" && path === "/app/documents/facture");
                return (
                  <SidebarMenuItem key={slug}>
                    <SidebarMenuButton asChild isActive={active} tooltip={p.title}>
                      {target ? (
                        <Link to={target as never} onClick={() => setOpenMobile(false)}>
                          <Icon />
                          <span>{p.title}</span>
                        </Link>
                      ) : (
                        <Link to="/app/$page" params={{ page: slug }} onClick={() => setOpenMobile(false)}>
                          <Icon />
                          <span>{p.title}</span>
                        </Link>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
