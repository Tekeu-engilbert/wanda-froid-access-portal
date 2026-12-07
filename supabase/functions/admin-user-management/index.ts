import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

function reply(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders });
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

const allowedRoles = new Set(["admin", "technicien", "secretaire", "employe", "client"]);

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return reply(405, { error: "Méthode non autorisée." });

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return reply(401, { error: "Connexion administrateur requise." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Admin user management is missing server configuration.");
    return reply(503, { error: "Le service d'invitation n'est pas configuré." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await admin.auth.getUser(token);
  const caller = authData.user;
  if (authError || !caller) return reply(401, { error: "Session invalide. Reconnectez-vous." });

  const [{ data: profile, error: profileError }, { data: callerRoles, error: rolesError }] = await Promise.all([
    admin.from("profiles").select("actif").eq("id", caller.id).maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", caller.id),
  ]);
  if (profileError || rolesError) {
    console.error("Unable to verify administrator permissions.");
    return reply(503, { error: "Impossible de vérifier les autorisations." });
  }
  if (profile?.actif !== true || !callerRoles?.some((item) => item.role === "admin")) {
    return reply(403, { error: "Cette action est réservée à un administrateur actif." });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 8192) return reply(413, { error: "Demande trop volumineuse." });
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return reply(400, { error: "Formulaire invalide." });
  }

  const email = clean(body.email, 254).toLowerCase();
  const prenom = clean(body.prenom, 80);
  const nom = clean(body.nom, 100);
  const telephone = clean(body.telephone, 40);
  const role = clean(body.role, 24);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !prenom || !nom || !allowedRoles.has(role)) {
    return reply(400, { error: "Renseignez un e-mail valide, le prénom, le nom et un rôle autorisé." });
  }

  const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { prenom, nom, telephone: telephone || "" },
  });
  if (inviteError || !invitation.user) {
    console.error("User invitation failed:", inviteError?.message ?? "No user returned");
    const alreadyExists = /already|registered|exists/i.test(inviteError?.message ?? "");
    return reply(alreadyExists ? 409 : 400, {
      error: alreadyExists ? "Cette adresse e-mail possède déjà un compte." : "L'invitation n'a pas pu être envoyée. Vérifiez la configuration e-mail de Supabase.",
    });
  }

  const { error: roleError } = await admin.from("user_roles").insert({
    user_id: invitation.user.id,
    role,
  });

  if (roleError) {
    console.error("Role assignment failed after invitation:", roleError.message);
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError) console.error("Invitation cleanup failed:", cleanupError.message);
    return reply(500, { error: "Le compte n'a pas pu recevoir son rôle. L'opération a été annulée ; vérifiez les comptes avant de réessayer." });
  }

  return reply(201, {
    ok: true,
    message: "Invitation envoyée. Le collaborateur doit utiliser le lien reçu par e-mail pour activer son compte.",
    user: { id: invitation.user.id, email: invitation.user.email, role },
  });
});
