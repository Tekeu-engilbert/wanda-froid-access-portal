import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });

  const authorizationHeader = request.headers.get("Authorization") ?? "";
  const bearerMatch = authorizationHeader.match(/^Bearer\s+(\S+)$/i);
  const token = bearerMatch?.[1];
  if (!token) return json(401, { error: "Connexion requise." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");

  if (!url || !anonKey || !serviceKey) return json(503, { error: "Service de notifications non configuré." });
  if (!resendKey || !from) {
    return json(503, {
      error: "Envoi e-mail non configuré : ajoutez RESEND_API_KEY et EMAIL_FROM dans les secrets Supabase.",
      sent: 0,
    });
  }

  const userClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: "Session invalide." });

  const [{ data: profile, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
    userClient.from("profiles").select("actif").eq("id", authData.user.id).maybeSingle(),
    userClient.from("user_roles").select("role").eq("user_id", authData.user.id),
  ]);
  if (profileError || rolesError) return json(503, { error: "Vérification des autorisations impossible." });
  if (profile?.actif !== true || !(roles ?? []).some((role) => ["admin", "secretaire"].includes(role.role))) {
    return json(403, { error: "Accès réservé à l’administration et au secrétariat." });
  }

  const { data: batch, error: claimError } = await userClient.rpc("claim_notification_email_batch", { p_limit: 25 });
  if (claimError) return json(503, { error: "Impossible de réserver la file d’envoi." });

  let sent = 0;
  let failed = 0;
  for (const item of batch ?? []) {
    const subject = String(item.title ?? "Mise à jour de votre entreprise");
    const body = String(item.body ?? "Une mise à jour est disponible dans votre espace de gestion.");
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `company-notification-${item.outbox_id}`,
        },
        body: JSON.stringify({
          from,
          to: [item.recipient_email],
          subject,
          text: `${body}\n\nConsultez votre espace de gestion pour plus de détails.`,
          html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172b43"><h2>${escapeHtml(subject)}</h2><p>${escapeHtml(body)}</p><p>Consultez votre espace de gestion pour plus de détails.</p></div>`,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof result.message === "string" ? result.message : `Resend HTTP ${response.status}`);
      const { error: updateError } = await adminClient.from("notification_email_outbox")
        .update({
          status: "sent",
          provider_message_id: typeof result.id === "string" ? result.id : null,
          sent_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", item.outbox_id);
      if (updateError) throw updateError;
      sent++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur d’envoi inconnue.";
      await adminClient.from("notification_email_outbox")
        .update({
          status: "failed",
          last_error: message.slice(0, 500),
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.outbox_id);
      failed++;
    }
  }

  return json(200, { sent, failed, processed: (batch ?? []).length });
});
