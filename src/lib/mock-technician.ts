// Journée d'exemple du technicien (maquette) — Karim Benali, lundi 7 décembre 2026.
import type { Urgency } from "./mock-interventions";

export type FieldJob = {
  id: string; time: string; client: string; contact: string; phone: string; address: string;
  reason: string; urgency: Urgency; equipment: { id: string; label: string; brand: string; fluid: string; chargeKg: number; site: string };
  history: { date: string; type: string; note: string }[];
};

export const myDay: FieldJob[] = [
  { id: "INT-2026-0412", time: "08:00", client: "Boulangerie Au Bon Pain Doré", contact: "Marie Dupain", phone: "0478123456", address: "12 rue de la République, 69002 Lyon", reason: "Température à 9 °C dans la chambre froide", urgency: "critique",
    equipment: { id: "EQ-0002", label: "Chambre froide positive 8 m³", brand: "Danfoss Optyma", fluid: "R-452A", chargeKg: 3.2, site: "Boutique" },
    history: [{ date: "12/09/2026", type: "Visite préventive", note: "Nettoyage condenseur." }, { date: "03/06/2026", type: "Visite préventive", note: "RAS." }, { date: "14/02/2026", type: "Dépannage", note: "Remplacement sonde de régulation." }] },
  { id: "INT-2026-0413", time: "10:30", client: "Boucherie Renard", contact: "Paul Renard", phone: "0478602233", address: "48 rue Paul Bert, 69003 Lyon", reason: "Ventilateur évaporateur bruyant", urgency: "urgente",
    equipment: { id: "EQ-0007", label: "Vitrine boucherie", brand: "Costan Tango 250", fluid: "R-404A", chargeKg: 2.1, site: "Boutique" },
    history: [{ date: "10/02/2026", type: "Contrôle d'étanchéité", note: "Conforme." }, { date: "15/09/2025", type: "Entretien", note: "RAS." }, { date: "02/03/2025", type: "Dépannage", note: "Joint de porte changé." }] },
  { id: "INT-2026-0417", time: "14:00", client: "Restaurant La Table de Léon", contact: "Léon Ferrand", phone: "0472987654", address: "5 quai Saint-Antoine, 69002 Lyon", reason: "Compresseur qui disjoncte", urgency: "urgente",
    equipment: { id: "EQ-0001", label: "Chambre froide négative", brand: "Tecumseh CAJ4519Z", fluid: "R-449A", chargeKg: 4.5, site: "Restaurant" },
    history: [{ date: "03/10/2026", type: "Contrôle d'étanchéité", note: "Aucune fuite." }, { date: "12/02/2026", type: "Dépannage", note: "Pressostat HP remplacé." }, { date: "05/10/2025", type: "Entretien annuel", note: "RAS." }] },
  { id: "INT-2026-0421", time: "16:30", client: "Jean Martin", contact: "Jean Martin", phone: "0612457890", address: "17 chemin des Vignes, 69130 Écully", reason: "Entretien annuel climatisation", urgency: "normale",
    equipment: { id: "", label: "Climatiseur mural", brand: "Daikin FTXM35", fluid: "R-32", chargeKg: 0.9, site: "Maison" },
    history: [{ date: "02/06/2026", type: "Entretien", note: "Filtres nettoyés." }, { date: "28/05/2025", type: "Entretien", note: "RAS." }, { date: "10/06/2024", type: "Installation", note: "Mise en service." }] },
];

export const mapsUrl = (address: string) => `https://maps.google.com/?q=${encodeURIComponent(address)}`;
export const telUrl = (phone: string) => `tel:${phone}`;
export const fmtPhone = (p: string) => p.replace(/(\d{2})(?=\d)/g, "$1 ");
