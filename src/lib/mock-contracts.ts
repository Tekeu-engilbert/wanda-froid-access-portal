// Contrats d'entretien d'exemple (maquette). « Aujourd'hui » de la maquette : 05/12/2026.
import type { Frequency } from "./contracts";
export const mockToday = "2026-12-05";
export type Contract = {
  id: string; clientId: string; client: string; equipmentIds: string[]; frequency: Frequency;
  start: string; end: string; amount: number; done: string[];
};
export const contracts: Contract[] = [
  { id: "CTR-2026-001", clientId: "restaurant-la-table", client: "Restaurant La Table de Léon", equipmentIds: ["EQ-0001", "EQ-0004"], frequency: "trimestrielle", start: "2026-01-15", end: "2027-01-15", amount: 1680, done: ["2026-01-15", "2026-04-15", "2026-07-15", "2026-10-15"] },
  { id: "CTR-2026-002", clientId: "boulangerie-dupain", client: "Boulangerie Au Bon Pain Doré", equipmentIds: ["EQ-0002", "EQ-0003"], frequency: "trimestrielle", start: "2026-03-01", end: "2027-03-01", amount: 1240, done: ["2026-03-01", "2026-06-01", "2026-09-01"] },
  { id: "CTR-2026-003", clientId: "cantine-jules-ferry", client: "Cantine scolaire Jules Ferry", equipmentIds: ["EQ-0006"], frequency: "trimestrielle", start: "2026-02-10", end: "2027-02-10", amount: 1950, done: ["2026-02-10", "2026-05-10", "2026-08-10"] },
  { id: "CTR-2026-004", clientId: "syndic-foncia-bellecour", client: "Syndic Régie Bellecour", equipmentIds: ["EQ-0005"], frequency: "annuelle", start: "2026-03-20", end: "2027-03-20", amount: 2400, done: ["2026-03-20"] },
  { id: "CTR-2026-005", clientId: "ehpad-les-glycines", client: "EHPAD Les Glycines", equipmentIds: ["EQ-0008"], frequency: "trimestrielle", start: "2026-01-01", end: "2027-01-01", amount: 3600, done: ["2026-01-01", "2026-04-01", "2026-07-01"] },
  { id: "CTR-2025-012", clientId: "particulier-martin", client: "Jean Martin", equipmentIds: [], frequency: "annuelle", start: "2025-06-02", end: "2027-06-02", amount: 180, done: ["2025-06-02", "2026-06-02"] },
];
export const frDate = (iso: string) => iso.split("-").reverse().join("/");
