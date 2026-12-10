import { describe, expect, it } from "vitest";
import { menus, type Role } from "@/lib/menus";
import { appPageFromPath, canAccessAppPage, canManageBusinessRecords, canManageCustomerRecords, defaultRoleFor, isRealWorkflowEnabled, landingPathFor } from "@/lib/role-access";

describe("role-based application access", () => {
  it("maps nested operational routes to their canonical permission", () => {
    expect(appPageFromPath("/app/clients/123")).toBe("clients");
    expect(appPageFromPath("/app/terrain/456/rapport")).toBe("interventions");
    expect(appPageFromPath("/app/documents/facture")).toBe("factures");
    expect(appPageFromPath("/app/documents/bon")).toBe("interventions");
    expect(appPageFromPath("/app/documents")).toBe("documents");
    expect(appPageFromPath("/app/documents/devis/123")).toBe("devis");
    expect(appPageFromPath("/app/demandes")).toBe("demandes");
    expect(appPageFromPath("/app/checklists")).toBe("checklists");
    expect(appPageFromPath("/app/pieces")).toBe("pieces");
  });

  it("matches shared-record write permissions with the database roles", () => {
    expect(canManageBusinessRecords(["employe"])).toBe(false);
    expect(canManageBusinessRecords(["admin"])).toBe(true);
    expect(canManageBusinessRecords(["technicien"])).toBe(true);
    expect(canManageBusinessRecords(["employe", "secretaire"])).toBe(true);
    expect(canManageBusinessRecords([])).toBe(false);
  });

  it("restricts customer and equipment master-data management to admin and secretary", () => {
    expect(canManageCustomerRecords(["admin"])).toBe(true);
    expect(canManageCustomerRecords(["secretaire"])).toBe(true);
    expect(canManageCustomerRecords(["technicien"])).toBe(false);
    expect(canManageCustomerRecords(["employe"])).toBe(false);
    expect(canManageCustomerRecords(["client"])).toBe(false);
  });

  it("allows only pages assigned to at least one real role", () => {
    expect(canAccessAppPage("demandes", ["secretaire"])).toBe(true);
    expect(canAccessAppPage("demandes", ["technicien"])).toBe(false);
    expect(canAccessAppPage("factures", ["technicien"])).toBe(false);
    expect(canAccessAppPage("devis", ["secretaire"])).toBe(true);
    expect(canAccessAppPage("devis", ["technicien"])).toBe(false);
    expect(canAccessAppPage("documents", ["admin"])).toBe(true);
    expect(canAccessAppPage("documents", ["secretaire"])).toBe(true);
    expect(canAccessAppPage("documents", ["technicien"])).toBe(false);
    expect(canAccessAppPage("mes-factures", ["client"])).toBe(true);
    expect(canAccessAppPage("clients", ["client"])).toBe(false);
    expect(canAccessAppPage("utilisateurs", ["admin"])).toBe(true);
    expect(canAccessAppPage("utilisateurs", ["secretaire"])).toBe(false);
    expect(canAccessAppPage("checklists", ["admin"])).toBe(true);
    expect(canAccessAppPage("checklists", ["secretaire"])).toBe(true);
    expect(canAccessAppPage("checklists", ["technicien"])).toBe(false);
    expect(canAccessAppPage("pieces", ["admin"])).toBe(true);
    expect(canAccessAppPage("pieces", ["secretaire"])).toBe(true);
    expect(canAccessAppPage("pieces", ["technicien"])).toBe(false);
    expect(canAccessAppPage("rentabilite", ["admin"])).toBe(true);
    expect(canAccessAppPage("rentabilite", ["secretaire"])).toBe(false);
    expect(canAccessAppPage("rentabilite", ["technicien"])).toBe(false);
  });

  it("supports multiple assigned roles without inventing privileges", () => {
    expect(canAccessAppPage("factures", ["technicien", "secretaire"])).toBe(true);
    expect(canAccessAppPage("rentabilite", ["technicien", "secretaire"])).toBe(false);
    expect(defaultRoleFor(["technicien", "secretaire"])).toBe("secretaire");
  });

  it("exposes only the genuinely connected workflow to real accounts", () => {
    expect(isRealWorkflowEnabled("/app/demandes")).toBe(true);
    expect(isRealWorkflowEnabled("/app/demandes/")).toBe(true);
    expect(isRealWorkflowEnabled("/app/clients")).toBe(true);
    expect(isRealWorkflowEnabled("/app/clients/123")).toBe(true);
    expect(isRealWorkflowEnabled("/app/equipements")).toBe(true);
    expect(isRealWorkflowEnabled("/app/equipements/123")).toBe(true);
    expect(isRealWorkflowEnabled("/app/interventions")).toBe(true);
    expect(isRealWorkflowEnabled("/app/interventions/123")).toBe(true);
    expect(isRealWorkflowEnabled("/app/planning")).toBe(true);
    expect(isRealWorkflowEnabled("/app/documents")).toBe(true);
    expect(isRealWorkflowEnabled("/app/documents/bon")).toBe(true);
    expect(isRealWorkflowEnabled("/app/terrain/456/rapport")).toBe(true);
    expect(isRealWorkflowEnabled("/app/documents/devis")).toBe(true);
    expect(isRealWorkflowEnabled("/app/documents/devis/123")).toBe(true);
    expect(isRealWorkflowEnabled("/app/documents/facture")).toBe(true);
    expect(isRealWorkflowEnabled("/app/tableau-de-bord")).toBe(true);
    expect(isRealWorkflowEnabled("/app/ma-journee")).toBe(true);
    expect(isRealWorkflowEnabled("/app/utilisateurs")).toBe(true);
    expect(isRealWorkflowEnabled("/app/site-vitrine")).toBe(true);
    expect(isRealWorkflowEnabled("/app/checklists")).toBe(true);
    expect(isRealWorkflowEnabled("/app/pieces")).toBe(true);
    expect(isRealWorkflowEnabled("/app/rentabilite")).toBe(true);
  });

  it("keeps every sidebar destination connected to a real route", () => {
    const staticPaths: Record<string, string> = {
      "tableau-de-bord": "/app/tableau-de-bord",
      "ma-journee": "/app/ma-journee",
      clients: "/app/clients",
      equipements: "/app/equipements",
      planning: "/app/planning",
      interventions: "/app/interventions",
      devis: "/app/documents/devis",
      factures: "/app/documents/facture",
      contrats: "/app/contrats",
    };

    for (const role of Object.keys(menus) as Role[]) {
      for (const slug of menus[role]) {
        const path = staticPaths[slug] ?? `/app/${slug}`;
        expect(isRealWorkflowEnabled(path), `${role} → ${path}`).toBe(true);
      }
    }
  });

  it("sends each role to its own first permitted workspace", () => {
    expect(landingPathFor("technicien")).toBe("/app/ma-journee");
    expect(landingPathFor("client")).toBe("/app/mon-tableau-de-bord");
    expect(landingPathFor("admin")).toBe("/app/tableau-de-bord");
  });
});
