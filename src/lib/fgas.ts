// Calculs CO2e et contrôles d'étanchéité selon le règlement (UE) 2024/573.
// Les fluides naturels R-290 et R-744 ont un PRP pour le calcul CO2e,
// mais ne relèvent pas des seuils F-Gas des gaz fluorés de l'annexe I.
export const gwp: Record<string, number> = {
  "R-449A": 1397, "R-452A": 2140, "R-404A": 3922, "R-410A": 2088,
  "R-134a": 1430, "R-32": 675, "R-290": 3, "R-744": 1,
};

/** Équivalent CO2 en tonnes, arrondi à 0,01 t. Retourne null si le fluide est inconnu. */
export function co2Tonnes(fluid: string, chargeKg: number): number | null {
  const g = gwp[fluid];
  if (g === undefined || !Number.isFinite(chargeKg) || chargeKg < 0) return null;
  return Math.round(((chargeKg * g) / 1000) * 100) / 100;
}

/**
 * Périodicité en mois pour les gaz fluorés concernés par les seuils CO2e de l'annexe I.
 * Ne pas appeler pour les fluides naturels ou les gaz hors de ce champ réglementaire.
 */
export function leakCheckMonths(tCo2: number, hasLeakDetection = false, fluid?: string): number | null {
  if (fluid && (fluid === "R-290" || fluid === "R-744")) return null;
  if (!Number.isFinite(tCo2) || tCo2 < 0) return null;
  let months: number | null = null;
  if (tCo2 >= 500) months = 3;
  else if (tCo2 >= 50) months = 6;
  else if (tCo2 >= 5) months = 12;
  if (months !== null && hasLeakDetection) months *= 2;
  return months;
}
