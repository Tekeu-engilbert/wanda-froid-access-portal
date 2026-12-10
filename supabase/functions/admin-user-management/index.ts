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
    return reply(503, { error: "Le service de gestion des comptes n'est pas configuré." });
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
  if (profileError || rolesError) return reply(503, { error: "Impossible de vérifier les autorisations." });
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

  const action = clean(body.action, 32);
  if (action === "set-active") {
    const userId = clean(body.user_id, 64);
    const nextActive = body.active;
    if (!/^[0-9a-f-]{36}$/i.test(userId) || typeof nextActive !== "boolean") {
      return reply(400, { error: "Identifiant du compte ou statut invalide." });
    }
    if (userId === caller.id) {
      return reply(400, { error: "Vous ne pouvez pas modifier le statut de votre propre compte." });
    }
    const [{ data: target, error: targetError }, { data: targetRoles, error: targetRolesError }] = await Promise.all([
      admin.from("profiles").select("id,actif").eq("id", userId).maybeSingle(),
      admin.from("user_roles").select("role").eq("user_id", userId),
    ]);
    if (targetError || targetRolesError) return reply(503, { error: "Impossible de vérifier le compte à modifier." });
    if (!target) return reply(404, { error: "Ce compte est introuvable." });
    if (!nextActive && target.actif && targetRoles?.some((item) => item.role === "admin")) {
      const { data: activeAdminRoles, error: activeAdminRolesError } = await admin
        .from("user_roles").select("user_id").eq("role", "admin");
      if (activeAdminRolesError) return reply(503, { error: "Impossible de vérifier les administrateurs actifs." });
      const adminIds = [...new Set((activeAdminRoles ?? []).map((item) => item.user_id))];
      const { count, error: activeProfilesError } = await admin
        .from("profiles").select("id", { count: "exact", head: true }).eq("actif", true).in("id", adminIds);
      if (activeProfilesError) return reply(503, { error: "Impossible de vérifier les administrateurs actifs." });
      if ((count ?? 0) <= 1) return reply(409, { error: "Impossible de désactiver le dernier administrateur actif." });
    }
    const { error: updateError } = await admin.from("profiles").update({ actif: nextActive }).eq("id", userId);
    if (updateError) {
      console.error("Profile activation update failed:", updateError.message);
      return reply(409, { error: "Le statut du compte n'a pas pu être modifié. Vérifiez qu'un administrateur actif sera conservé." });
    }
    return reply(200, { ok: true, message: nextActive ? "Compte activé." : "Compte désactivé." });
  }
  if (action === "list-users") {
    const authUsers = [];
    for (let page = 1; page <= 20; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
      if (error) {
        console.error("Unable to list Auth users:", error.message);
        return reply(503, { error: "Impossible de charger les adresses e-mail des comptes." });
      }
      authUsers.push(...data.users);
      if (data.users.length < 100) break;
    }
    const [{ data: profiles, error: profilesError }, { data: roles, error: rolesError }] = await Promise.all([
      admin.from("profiles").select("id,prenom,nom,telephone,actif,created_at"),
      admin.from("user_roles").select("user_id,role"),
    ]);
    if (profilesError || rolesError) return reply(503, { error: "Impossible de charger les profils et les rôles." });
    const profileById = new Map((profiles ?? []).map((item) => [item.id, item]));
    const rolesById = new Map<string, string[]>();
    for (const item of roles ?? []) rolesById.set(item.user_id, [...(rolesById.get(item.user_id) ?? []), item.role]);
    const users = authUsers.flatMap((authUser) => {
      const p = profileById.get(authUser.id);
      if (!p) return [];
      return [{
        id: authUser.id,
        email: authUser.email ?? "",
        email_confirmed_at: authUser.email_confirmed_at ?? null,
        invited_at: authUser.invited_at ?? null,
        last_sign_in_at: authUser.last_sign_in_at ?? null,
        prenom: p.prenom,
        nom: p.nom,
        telephone: p.telephone,
        actif: p.actif,
        created_at: p.created_at,
        roles: rolesById.get(authUser.id) ?? [],
      }];
    });
    return reply(200, { users });
  }

  if (action === "update-profile") {
    const userId = clean(body.user_id, 64);
    const prenom = clean(body.prenom, 80);
    const nom = clean(body.nom, 100);
    const telephone = clean(body.telephone, 40);
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !prenom || !nom) {
      return reply(400, { error: "Identifiant, prénom et nom sont obligatoires." });
    }
    const { data: target, error: targetError } = await admin.from("profiles").select("id").eq("id", userId).maybeSingle();
    if (targetError || !target) return reply(404, { error: "Ce profil est introuvable." });
    const { error: updateError } = await admin.from("profiles").update({
      prenom, nom, telephone: telephone || null,
    }).eq("id", userId);
    if (updateError) {
      console.error("Profile update failed:", updateError.message);
      return reply(500, { error: "Les informations du collaborateur n'ont pas pu être enregistrées." });
    }
    return reply(200, { ok: true, message: "Informations du collaborateur mises à jour." });
  }

  const email = clean(body.email, 254).toLowerCase();
  const prenom = clean(body.prenom, 80);
  const nom = clean(body.nom, 100);
  const telephone = clean(body.telephone, 40);
  const role = clean(body.role, 24);
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || !prenom || !nom || !allowedRoles.has(role)) {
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
  const { error: roleError } = await admin.from("user_roles").insert({ user_id: invitation.user.id, role });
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
