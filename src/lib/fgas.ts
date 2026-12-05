// Règles F-Gas (règlement UE 517/2014) : PRG des fluides et périodicité du contrôle d'étanchéité.
export const gwp: Record<string, number> = {
  "R-449A": 1397, "R-452A": 2140, "R-404A": 3922, "R-410A": 2088,
  "R-134a": 1430, "R-32": 675, "R-290": 3, "R-744": 1,
};

/** Équivalent CO2 en tonnes, arrondi à 0,01 t. */
export function co2Tonnes(fluid: string, chargeKg: number): number {
  const g = gwp[fluid] ?? 0;
  return Math.round(((chargeKg * g) / 1000) * 100) / 100;
}

/** Périodicité en mois du contrôle d'étanchéité, ou null si non soumis (< 5 t éq. CO2). */
export function leakCheckMonths(tCo2: number, hasLeakDetection = false): number | null {
  let m: number | null = null;
  if (tCo2 >= 500) m = 3;
  else if (tCo2 >= 50) m = 6;
  else if (tCo2 >= 5) m = 12;
  if (m !== null && hasLeakDetection) m *= 2;
  return m;
}
