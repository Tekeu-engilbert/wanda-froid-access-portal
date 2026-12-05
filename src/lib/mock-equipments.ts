// Équipements d'exemple (maquette, aucune base de données).
export type Equipment = {
  id: string; label: string; category: string; brand: string; model: string; serial: string;
  clientId: string; clientName: string; site: string; fluid: string; chargeKg: number;
  leakDetection: boolean; installDate: string; power: string; nextCheck: string;
  history: { date: string; type: string; tech: string; note: string }[];
};

export const equipments: Equipment[] = [
  { id: "EQ-0001", label: "Chambre froide négative", category: "Froid commercial", brand: "Tecumseh", model: "CAJ4519Z", serial: "TC-19-88412", clientId: "restaurant-la-table", clientName: "Restaurant La Table de Léon", site: "Restaurant", fluid: "R-449A", chargeKg: 4.5, leakDetection: false, installDate: "14/03/2019", power: "3,2 kW", nextCheck: "03/10/2027",
    history: [{ date: "03/10/2026", type: "Contrôle d'étanchéité", tech: "Karim Benali", note: "Aucune fuite détectée." }, { date: "12/02/2026", type: "Dépannage", tech: "Thomas Girard", note: "Remplacement du pressostat HP." }] },
  { id: "EQ-0002", label: "Chambre froide positive 8 m³", category: "Froid commercial", brand: "Danfoss", model: "Optyma OP-LSQM048", serial: "DF-21-55120", clientId: "boulangerie-dupain", clientName: "Boulangerie Au Bon Pain Doré", site: "Boutique", fluid: "R-452A", chargeKg: 3.2, leakDetection: false, installDate: "02/06/2021", power: "2,4 kW", nextCheck: "12/09/2027",
    history: [{ date: "12/09/2026", type: "Visite préventive", tech: "Karim Benali", note: "Nettoyage condenseur." }] },
  { id: "EQ-0003", label: "Vitrine réfrigérée pâtisserie", category: "Froid commercial", brand: "Orion", model: "Venezia 120", serial: "OR-22-0931", clientId: "boulangerie-dupain", clientName: "Boulangerie Au Bon Pain Doré", site: "Boutique", fluid: "R-290", chargeKg: 0.15, leakDetection: false, installDate: "10/01/2022", power: "0,6 kW", nextCheck: "—",
    history: [{ date: "12/09/2026", type: "Visite préventive", tech: "Karim Benali", note: "RAS." }] },
  { id: "EQ-0004", label: "Climatisation salle (gainable)", category: "Climatisation", brand: "Daikin", model: "FDXM50F9", serial: "DK-20-77310", clientId: "restaurant-la-table", clientName: "Restaurant La Table de Léon", site: "Restaurant", fluid: "R-32", chargeKg: 1.4, leakDetection: false, installDate: "20/04/2020", power: "5 kW", nextCheck: "—",
    history: [{ date: "15/05/2026", type: "Entretien", tech: "Inès Morel", note: "Filtres changés." }] },
  { id: "EQ-0005", label: "PAC collective", category: "Pompe à chaleur", brand: "Mitsubishi", model: "Ecodan CAHV-P500", serial: "ME-17-11002", clientId: "syndic-foncia-bellecour", clientName: "Syndic Régie Bellecour", site: "Résidence Les Tilleuls", fluid: "R-410A", chargeKg: 26, leakDetection: true, installDate: "05/11/2017", power: "45 kW", nextCheck: "20/03/2027",
    history: [{ date: "20/03/2026", type: "Contrôle d'étanchéité", tech: "Thomas Girard", note: "Détecteur de fuite testé, conforme." }] },
  { id: "EQ-0006", label: "Cellule de refroidissement rapide", category: "Froid commercial", brand: "Friginox", model: "MX 20-AT", serial: "FX-23-4410", clientId: "cantine-jules-ferry", clientName: "Cantine scolaire Jules Ferry", site: "Cuisine centrale", fluid: "R-452A", chargeKg: 5.8, leakDetection: false, installDate: "28/08/2023", power: "4,1 kW", nextCheck: "25/08/2027",
    history: [{ date: "25/08/2026", type: "Contrôle d'étanchéité", tech: "Inès Morel", note: "Conforme." }] },
  { id: "EQ-0007", label: "Vitrine boucherie", category: "Froid commercial", brand: "Costan", model: "Tango 250", serial: "CS-16-3021", clientId: "boucherie-renard", clientName: "Boucherie Renard", site: "Boutique", fluid: "R-404A", chargeKg: 2.1, leakDetection: false, installDate: "11/02/2016", power: "1,2 kW", nextCheck: "10/02/2027",
    history: [{ date: "10/02/2026", type: "Contrôle d'étanchéité", tech: "Karim Benali", note: "Fluide à remplacer à terme (R-404A)." }] },
  { id: "EQ-0008", label: "Groupe d'eau glacée", category: "Climatisation", brand: "Carrier", model: "AquaSnap 30RB", serial: "CR-18-90233", clientId: "ehpad-les-glycines", clientName: "EHPAD Les Glycines", site: "Bâtiment A", fluid: "R-134a", chargeKg: 38, leakDetection: false, installDate: "01/07/2018", power: "60 kW", nextCheck: "01/01/2027",
    history: [{ date: "01/07/2026", type: "Contrôle d'étanchéité", tech: "Thomas Girard", note: "Conforme." }] },
];
