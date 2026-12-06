/**
 * Browser-only demonstration session for mock UI pages.
 * It is not a Supabase identity and grants no database/API permissions.
 */
export const DEMO_EMAIL = "demo@wandafroid.fr";
const DEMO_PASSWORD_SHA256 = "bb79caa5006ade5a8f68a55fb150b0059bf76e62336adec30360567e61929e1f";
const SESSION_KEY = "wanda-froid:demo-session";

export const demoUser = {
  email: DEMO_EMAIL,
  user_metadata: { first_name: "Wanda", full_name: "Wanda Froid — Démonstration" },
};

export function startDemoSession(): void {
  if (typeof window !== "undefined") window.sessionStorage.setItem(SESSION_KEY, "active");
}

export function hasDemoSession(): boolean {
  return typeof window !== "undefined" && window.sessionStorage.getItem(SESSION_KEY) === "active";
}

export function endDemoSession(): void {
  if (typeof window !== "undefined") window.sessionStorage.removeItem(SESSION_KEY);
}

export async function isDemoCredentials(email: string, password: string): Promise<boolean> {
  if (email.trim().toLowerCase() !== DEMO_EMAIL || !globalThis.crypto?.subtle) return false;
  const bytes = new TextEncoder().encode(password);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return hash === DEMO_PASSWORD_SHA256;
}
