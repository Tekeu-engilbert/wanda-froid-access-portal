// Calendrier des visites d'un contrat d'entretien.
export type Frequency = "mensuelle" | "trimestrielle" | "semestrielle" | "annuelle";
export type VisitState = "planifiee" | "realisee" | "en-retard";
export const visitStateLabels: Record<VisitState, string> = { planifiee: "Planifiée", realisee: "Réalisée", "en-retard": "En retard" };

/** Dates ISO (AAAA-MM-JJ) des visites entre début (inclus) et fin (exclue). */
export function visitDates(startIso: string, endIso: string, freq: Frequency): string[] {
  const step: Record<Frequency, number> = { mensuelle: 1, trimestrielle: 3, semestrielle: 6, annuelle: 12 };
  const monthStep = step[freq];
  const [y, m, d] = startIso.split("-").map(Number) as [number, number, number];
  const out: string[] = [];
  for (let i = 0; ; i += monthStep) {
    const dt = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1 + i, d ?? 1));
    const iso = dt.toISOString().slice(0, 10);
    if (iso >= endIso) break;
    out.push(iso);
  }
  return out;
}

/** Réalisée si faite ; sinon en retard si la date est passée ; sinon planifiée. */
export function visitState(dateIso: string, doneDates: string[], todayIso: string): VisitState {
  if (doneDates.includes(dateIso)) return "realisee";
  return dateIso < todayIso ? "en-retard" : "planifiee";
}
