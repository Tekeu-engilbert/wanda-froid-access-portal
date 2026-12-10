import { Link, useRouterState } from "@tanstack/react-router";
import { Snowflake } from "lucide-react";

import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { menus, pages, roleLabels } from "@/lib/menus";
import { useRole } from "@/lib/role-context";
import { usePublicCompanyIdentity } from "@/lib/use-public-company-identity";

export function AppSidebar() {
  const { role } = useRole();
  const { setOpenMobile } = useSidebar();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const company = usePublicCompanyIdentity();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex min-w-0 items-center gap-2 px-1 py-1.5">
          {company.logoUrl ? <img src={company.logoUrl} alt={company.name} className="h-9 max-w-24 shrink-0 object-contain" /> : <Snowflake className="h-7 w-7 shrink-0 text-primary" aria-hidden="true" />}
          <span className="truncate text-sm font-semibold text-foreground">{company.name}</span>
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
