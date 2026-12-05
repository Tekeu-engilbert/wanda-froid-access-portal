// Règle du visa client à la fin du rapport d'intervention.
export type VisaMode = "signe" | "absent" | "sans";

/** Le rapport peut être envoyé si : signature présente, client absent, ou « sans visa » avec un motif. */
export function canSubmitVisa(mode: VisaMode | null, hasSignature: boolean, reason: string): boolean {
  if (mode === "signe") return hasSignature;
  if (mode === "absent") return true;
  if (mode === "sans") return reason.trim().length > 0;
  return false;
}
