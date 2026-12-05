// Planning d'exemple (maquette). Semaine du lundi 7 au vendredi 11 décembre 2026.
export type Status = "a-planifier" | "planifie" | "en-route" | "en-cours" | "terminee";
export const statusLabels: Record<Status, string> = {
  "a-planifier": "À planifier", planifie: "Planifié", "en-route": "En route", "en-cours": "En cours", terminee: "Terminée",
};
export const statusClasses: Record<Status, string> = {
  "a-planifier": "bg-status-todo/15 border-status-todo text-foreground",
  planifie: "bg-status-planned/15 border-status-planned text-foreground",
  "en-route": "bg-status-route/20 border-status-route text-foreground",
  "en-cours": "bg-status-progress/15 border-status-progress text-foreground",
  terminee: "bg-status-done/15 border-status-done text-foreground",
};
export const statusDot: Record<Status, string> = {
  "a-planifier": "bg-status-todo", planifie: "bg-status-planned", "en-route": "bg-status-route", "en-cours": "bg-status-progress", terminee: "bg-status-done",
};

export const technicians = ["Karim Benali", "Thomas Girard", "Inès Morel"];
export const weekDays = [
  { key: "2026-12-07", label: "Lun. 7" }, { key: "2026-12-08", label: "Mar. 8" }, { key: "2026-12-09", label: "Mer. 9" },
  { key: "2026-12-10", label: "Jeu. 10" }, { key: "2026-12-11", label: "Ven. 11" },
];

export type Job = { id: string; day: string; start: string; end: string; tech: string; client: string; label: string; status: Status };

export const jobs: Job[] = [
  { id: "I1", day: "2026-12-07", start: "08:00", end: "10:00", tech: "Karim Benali", client: "Boulangerie Au Bon Pain Doré", label: "Dépannage chambre froide", status: "terminee" },
  { id: "I2", day: "2026-12-07", start: "10:30", end: "12:00", tech: "Karim Benali", client: "Boucherie Renard", label: "Remplacement ventilateur", status: "en-cours" },
  { id: "I3", day: "2026-12-07", start: "09:00", end: "11:00", tech: "Thomas Girard", client: "EHPAD Les Glycines", label: "Contrôle d'étanchéité", status: "en-route" },
  { id: "I4", day: "2026-12-07", start: "14:00", end: "17:00", tech: "Inès Morel", client: "Mairie de Caluire-et-Cuire", label: "Entretien VRV", status: "planifie" },
  { id: "I5", day: "2026-12-08", start: "08:30", end: "12:00", tech: "Thomas Girard", client: "Cantine scolaire Jules Ferry", label: "Visite préventive", status: "planifie" },
  { id: "I6", day: "2026-12-08", start: "14:00", end: "16:00", tech: "Karim Benali", client: "Restaurant La Table de Léon", label: "Diagnostic compresseur", status: "planifie" },
  { id: "I7", day: "2026-12-09", start: "09:00", end: "10:30", tech: "Inès Morel", client: "Jean Martin", label: "Entretien climatisation", status: "planifie" },
  { id: "I8", day: "2026-12-09", start: "13:30", end: "17:00", tech: "Thomas Girard", client: "Syndic Régie Bellecour", label: "Révision PAC collective", status: "planifie" },
  { id: "I9", day: "2026-12-10", start: "08:00", end: "12:00", tech: "Karim Benali", client: "EHPAD Les Glycines", label: "Visite préventive", status: "a-planifier" },
  { id: "I10", day: "2026-12-10", start: "14:00", end: "15:30", tech: "Inès Morel", client: "Boulangerie Au Bon Pain Doré", label: "Contrôle vitrine", status: "a-planifier" },
  { id: "I11", day: "2026-12-11", start: "09:00", end: "11:00", tech: "Thomas Girard", client: "Boucherie Renard", label: "Contrôle d'étanchéité", status: "planifie" },
  { id: "I12", day: "2026-12-11", start: "10:00", end: "12:00", tech: "Inès Morel", client: "Cantine scolaire Jules Ferry", label: "Visite préventive", status: "a-planifier" },
];
