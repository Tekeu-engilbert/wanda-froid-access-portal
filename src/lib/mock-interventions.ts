// Interventions d'exemple (maquette).
import type { Status } from "./mock-planning";
export type Urgency = "normale" | "urgente" | "critique";
export const urgencyLabels: Record<Urgency, string> = { normale: "Normale", urgente: "Urgente", critique: "Critique" };

export type Intervention = {
  id: string; clientId: string; client: string; site: string; equipmentId: string; equipment: string; end?: string;
  reason: string; urgency: Urgency; tech: string; created: string; planned: string; done?: string; status: Status;
};

export const interventions: Intervention[] = [
  { id: "INT-2026-0412", clientId: "boulangerie-dupain", client: "Boulangerie Au Bon Pain Doré", site: "Boutique", equipmentId: "EQ-0002", equipment: "Chambre froide positive 8 m³", reason: "Température à 9 °C, produits menacés", urgency: "critique", tech: "Karim Benali", created: "04/12/2026", planned: "07/12/2026 08:00", done: "07/12/2026 09:40", status: "terminee" },
  { id: "INT-2026-0413", clientId: "boucherie-renard", client: "Boucherie Renard", site: "Boutique", equipmentId: "EQ-0007", equipment: "Vitrine boucherie", reason: "Ventilateur évaporateur bruyant", urgency: "urgente", tech: "Karim Benali", created: "19/11/2026", planned: "07/12/2026 10:30", status: "en-cours" },
  { id: "INT-2026-0414", clientId: "ehpad-les-glycines", client: "EHPAD Les Glycines", site: "Bâtiment A", equipmentId: "EQ-0008", equipment: "Groupe d'eau glacée", reason: "Contrôle d'étanchéité semestriel", urgency: "normale", tech: "Thomas Girard", created: "01/11/2026", planned: "07/12/2026 09:00", status: "en-route" },
  { id: "INT-2026-0415", clientId: "mairie-caluire", client: "Mairie de Caluire-et-Cuire", site: "Hôtel de ville", equipmentId: "", equipment: "Climatisation VRV salle du conseil", reason: "Entretien semestriel", urgency: "normale", tech: "Inès Morel", created: "15/11/2026", planned: "07/12/2026 14:00", status: "planifie" },
  { id: "INT-2026-0416", clientId: "cantine-jules-ferry", client: "Cantine scolaire Jules Ferry", site: "Cuisine centrale", equipmentId: "EQ-0006", equipment: "Cellule de refroidissement rapide", reason: "Visite préventive (contrat)", urgency: "normale", tech: "Thomas Girard", created: "20/11/2026", planned: "08/12/2026 08:30", status: "planifie" },
  { id: "INT-2026-0417", clientId: "restaurant-la-table", client: "Restaurant La Table de Léon", site: "Restaurant", equipmentId: "EQ-0001", equipment: "Chambre froide négative", reason: "Compresseur qui disjoncte", urgency: "urgente", tech: "Karim Benali", created: "30/11/2026", planned: "08/12/2026 14:00", status: "planifie" },
  { id: "INT-2026-0418", clientId: "particulier-martin", client: "Jean Martin", site: "Maison", equipmentId: "", equipment: "Climatiseur mural Daikin", reason: "Entretien annuel", urgency: "normale", tech: "Inès Morel", created: "25/11/2026", planned: "09/12/2026 09:00", status: "planifie" },
  { id: "INT-2026-0419", clientId: "ehpad-les-glycines", client: "EHPAD Les Glycines", site: "Bâtiment A", equipmentId: "EQ-0008", equipment: "Groupe d'eau glacée", reason: "Visite préventive (contrat)", urgency: "normale", tech: "Karim Benali", created: "28/11/2026", planned: "À définir", status: "a-planifier" },
  { id: "INT-2026-0420", clientId: "syndic-foncia-bellecour", client: "Syndic Régie Bellecour", site: "Résidence Les Tilleuls", equipmentId: "EQ-0005", equipment: "PAC collective", reason: "Plus d'eau chaude au 3e étage", urgency: "critique", tech: "Thomas Girard", created: "05/12/2026", planned: "À définir", status: "a-planifier" },
];
