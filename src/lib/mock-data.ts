// Données d'exemple de la maquette (aucune base de données).
export type ClientType = "professionnel" | "particulier" | "syndic" | "collectivite";
export type Channel = "courrier" | "email" | "whatsapp" | "portail";

export const clientTypeLabels: Record<ClientType, string> = {
  professionnel: "Professionnel",
  particulier: "Particulier",
  syndic: "Syndic",
  collectivite: "Collectivité",
};
export const channelLabels: Record<Channel, string> = {
  courrier: "Courrier",
  email: "E-mail",
  whatsapp: "WhatsApp",
  portail: "Portail",
};

export type Client = {
  id: string; name: string; type: ClientType; contact: string; phone: string; email: string;
  address: string; city: string; channel: Channel; hasAccount: boolean; siret?: string;
  sites: { name: string; address: string }[];
  equipments: { name: string; site: string; refrigerant: string; lastService: string }[];
  interventions: { date: string; label: string; status: string }[];
  quotes: { ref: string; date: string; amount: number; status: string }[];
  invoices: { ref: string; date: string; amount: number; status: string }[];
  exchanges: { date: string; channel: Channel; summary: string }[];
};

export const clients: Client[] = [
  {
    id: "boulangerie-dupain", name: "Boulangerie Au Bon Pain Doré", type: "professionnel",
    contact: "Marie Dupain", phone: "04 78 12 34 56", email: "contact@bonpaindore.fr",
    address: "12 rue de la République", city: "69002 Lyon", channel: "whatsapp", hasAccount: true, siret: "812 345 678 00012",
    sites: [{ name: "Boutique", address: "12 rue de la République, Lyon" }],
    equipments: [
      { name: "Chambre froide positive 8 m³", site: "Boutique", refrigerant: "R452A", lastService: "12/09/2026" },
      { name: "Vitrine réfrigérée pâtisserie", site: "Boutique", refrigerant: "R290", lastService: "12/09/2026" },
    ],
    interventions: [{ date: "05/12/2026", label: "Dépannage chambre froide", status: "Planifiée" }, { date: "12/09/2026", label: "Visite préventive", status: "Terminée" }],
    quotes: [{ ref: "DEV-2026-118", date: "28/11/2026", amount: 3480, status: "En attente" }],
    invoices: [{ ref: "FAC-2026-301", date: "15/09/2026", amount: 420, status: "Payée" }],
    exchanges: [{ date: "04/12/2026", channel: "whatsapp", summary: "Signale une température à 9 °C dans la chambre froide." }],
  },
  {
    id: "restaurant-la-table", name: "Restaurant La Table de Léon", type: "professionnel",
    contact: "Léon Ferrand", phone: "04 72 98 76 54", email: "leon@tabledeleon.fr",
    address: "5 quai Saint-Antoine", city: "69002 Lyon", channel: "email", hasAccount: true, siret: "798 456 123 00021",
    sites: [{ name: "Restaurant", address: "5 quai Saint-Antoine, Lyon" }],
    equipments: [
      { name: "Chambre froide négative", site: "Restaurant", refrigerant: "R449A", lastService: "03/10/2026" },
      { name: "Machine à glaçons", site: "Restaurant", refrigerant: "R290", lastService: "03/10/2026" },
      { name: "Climatisation salle (gainable)", site: "Restaurant", refrigerant: "R32", lastService: "15/05/2026" },
    ],
    interventions: [{ date: "03/10/2026", label: "Entretien annuel", status: "Terminée" }],
    quotes: [{ ref: "DEV-2026-121", date: "01/12/2026", amount: 6900, status: "En attente" }],
    invoices: [{ ref: "FAC-2026-298", date: "05/10/2026", amount: 890, status: "Impayée" }],
    exchanges: [{ date: "01/12/2026", channel: "email", summary: "Envoi du devis de remplacement du compresseur." }],
  },
  {
    id: "syndic-foncia-bellecour", name: "Syndic Régie Bellecour", type: "syndic",
    contact: "Nathalie Morel", phone: "04 78 37 00 11", email: "n.morel@regie-bellecour.fr",
    address: "20 place Bellecour", city: "69002 Lyon", channel: "courrier", hasAccount: false, siret: "403 222 111 00045",
    sites: [{ name: "Résidence Les Tilleuls", address: "8 rue Vendôme, Lyon" }, { name: "Résidence Le Parc", address: "44 cours Vitton, Lyon" }],
    equipments: [{ name: "PAC collective", site: "Résidence Les Tilleuls", refrigerant: "R410A", lastService: "20/03/2026" }],
    interventions: [{ date: "20/03/2026", label: "Contrôle d'étanchéité", status: "Terminée" }],
    quotes: [],
    invoices: [{ ref: "FAC-2026-210", date: "25/03/2026", amount: 1250, status: "Impayée" }],
    exchanges: [{ date: "10/11/2026", channel: "courrier", summary: "Relance pour le renouvellement du contrat." }],
  },
  {
    id: "particulier-martin", name: "Jean Martin", type: "particulier",
    contact: "Jean Martin", phone: "06 12 45 78 90", email: "jean.martin@gmail.com",
    address: "17 chemin des Vignes", city: "69130 Écully", channel: "portail", hasAccount: true,
    sites: [{ name: "Maison", address: "17 chemin des Vignes, Écully" }],
    equipments: [{ name: "Climatiseur mural Daikin", site: "Maison", refrigerant: "R32", lastService: "02/06/2026" }],
    interventions: [{ date: "02/06/2026", label: "Entretien climatisation", status: "Terminée" }],
    quotes: [], invoices: [{ ref: "FAC-2026-150", date: "02/06/2026", amount: 180, status: "Payée" }],
    exchanges: [{ date: "28/05/2026", channel: "portail", summary: "Demande d'entretien via le portail." }],
  },
  {
    id: "cantine-jules-ferry", name: "Cantine scolaire Jules Ferry", type: "collectivite",
    contact: "Service restauration — Mairie de Villeurbanne", phone: "04 72 65 80 00", email: "restauration@mairie-villeurbanne.fr",
    address: "3 rue Jules Ferry", city: "69100 Villeurbanne", channel: "email", hasAccount: false,
    sites: [{ name: "Cuisine centrale", address: "3 rue Jules Ferry, Villeurbanne" }],
    equipments: [
      { name: "Cellule de refroidissement rapide", site: "Cuisine centrale", refrigerant: "R452A", lastService: "25/08/2026" },
      { name: "Chambre froide positive", site: "Cuisine centrale", refrigerant: "R452A", lastService: "25/08/2026" },
    ],
    interventions: [{ date: "08/12/2026", label: "Visite préventive", status: "À planifier" }],
    quotes: [{ ref: "DEV-2026-110", date: "14/11/2026", amount: 12400, status: "En attente" }], invoices: [],
    exchanges: [{ date: "14/11/2026", channel: "email", summary: "Bon de commande en attente de validation." }],
  },
  {
    id: "boucherie-renard", name: "Boucherie Renard", type: "professionnel",
    contact: "Paul Renard", phone: "04 78 60 22 33", email: "boucherie.renard@orange.fr",
    address: "48 rue Paul Bert", city: "69003 Lyon", channel: "whatsapp", hasAccount: false,
    sites: [{ name: "Boutique", address: "48 rue Paul Bert, Lyon" }],
    equipments: [{ name: "Vitrine boucherie", site: "Boutique", refrigerant: "R404A", lastService: "10/02/2026" }],
    interventions: [{ date: "05/12/2026", label: "Remplacement ventilateur", status: "Planifiée" }],
    quotes: [], invoices: [{ ref: "FAC-2026-305", date: "20/11/2026", amount: 640, status: "Impayée" }],
    exchanges: [{ date: "19/11/2026", channel: "whatsapp", summary: "Photos de la vitrine en panne envoyées." }],
  },
  {
    id: "ehpad-les-glycines", name: "EHPAD Les Glycines", type: "professionnel",
    contact: "Claire Besson", phone: "04 74 11 22 33", email: "direction@ehpad-glycines.fr",
    address: "2 allée des Glycines", city: "69500 Bron", channel: "portail", hasAccount: true, siret: "521 987 654 00018",
    sites: [{ name: "Bâtiment A", address: "2 allée des Glycines, Bron" }],
    equipments: [{ name: "Groupe d'eau glacée", site: "Bâtiment A", refrigerant: "R134a", lastService: "01/07/2026" }],
    interventions: [{ date: "09/12/2026", label: "Visite préventive", status: "À planifier" }],
    quotes: [{ ref: "DEV-2026-119", date: "29/11/2026", amount: 2150, status: "En attente" }],
    invoices: [{ ref: "FAC-2026-270", date: "05/07/2026", amount: 1480, status: "Payée" }],
    exchanges: [{ date: "29/11/2026", channel: "portail", summary: "Question sur l'extension du contrat." }],
  },
  {
    id: "mairie-caluire", name: "Mairie de Caluire-et-Cuire", type: "collectivite",
    contact: "Services techniques", phone: "04 78 98 80 80", email: "st@ville-caluire.fr",
    address: "Place du Docteur Dugoujon", city: "69300 Caluire-et-Cuire", channel: "courrier", hasAccount: false,
    sites: [{ name: "Hôtel de ville", address: "Place du Docteur Dugoujon, Caluire" }, { name: "Médiathèque", address: "Rue Jean Moulin, Caluire" }],
    equipments: [{ name: "Climatisation VRV salle du conseil", site: "Hôtel de ville", refrigerant: "R410A", lastService: "18/04/2026" }],
    interventions: [{ date: "18/04/2026", label: "Entretien semestriel", status: "Terminée" }],
    quotes: [], invoices: [{ ref: "FAC-2026-190", date: "30/04/2026", amount: 2300, status: "Impayée" }],
    exchanges: [{ date: "02/05/2026", channel: "courrier", summary: "Mandat administratif reçu." }],
  },
];

export const dashboardStats = {
  interventionsToday: 6,
  preventiveToPlan: 4,
  pendingQuotes: { count: 4, amount: 24930 },
  unpaidInvoices: { count: 4, amount: 5080 },
};

export const revenue6Months = [
  { month: "Juil.", ca: 38200 },
  { month: "Août", ca: 41500 },
  { month: "Sept.", ca: 35800 },
  { month: "Oct.", ca: 33900 },
  { month: "Nov.", ca: 30400 },
  { month: "Déc.", ca: 12600 },
];

export const todoToday = [
  { time: "08:30", label: "Dépannage chambre froide — Boulangerie Au Bon Pain Doré", who: "Karim" },
  { time: "10:00", label: "Remplacement ventilateur — Boucherie Renard", who: "Karim" },
  { time: "11:00", label: "Relancer la facture FAC-2026-298 — La Table de Léon", who: "Sophie" },
  { time: "14:00", label: "Planifier les visites préventives de décembre", who: "Sophie" },
  { time: "16:30", label: "Valider le devis DEV-2026-121", who: "Wanda" },
];

export const euro = (n: number) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
