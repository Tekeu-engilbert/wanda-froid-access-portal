/** Traduit les erreurs Supabase Auth en messages français simples. */
export function authErrorMessage(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "Identifiant ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Votre adresse e-mail n'a pas encore été confirmée.";
  if (m.includes("rate limit") || m.includes("too many")) return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
  if (m.includes("should be at least") || m.includes("password should")) return "Le mot de passe doit contenir au moins 6 caractères.";
  if (m.includes("same password") || m.includes("different from the old")) return "Choisissez un mot de passe différent de l'ancien.";
  if (m.includes("expired") || m.includes("invalid") && m.includes("token")) return "Ce lien a expiré. Demandez un nouvel e-mail de réinitialisation.";
  if (m.includes("fetch") || m.includes("network")) return "Connexion impossible. Vérifiez votre accès à Internet.";
  return "Une erreur est survenue. Réessayez.";
}

/** Prénom affiché : métadonnées du compte, sinon début de l'adresse e-mail. */
export function displayFirstName(user: { email?: string | undefined; user_metadata?: Record<string, unknown> } | null): string {
  if (!user) return "";
  const meta = user.user_metadata ?? {};
  const v = meta["first_name"] ?? meta["prenom"] ?? meta["full_name"];
  if (typeof v === "string" && v.trim()) return v.trim().split(" ")[0] ?? v.trim();
  const local = (user.email ?? "").split("@")[0] ?? "";
  const first = local.split(/[._-]/)[0] ?? "";
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "Utilisateur";
}
