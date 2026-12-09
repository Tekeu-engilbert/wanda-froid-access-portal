import { createClient } from "npm:@supabase/supabase-js@2";

const jsonHeaders = { "Content-Type": "application/json; charset=utf-8", "Vary": "Origin" };
const allowedClientTypes = new Set(["professionnel", "particulier"]);
const allowedRequestTypes = new Set(["devis", "depannage", "installation", "maintenance", "autre"]);
const allowedUrgencies = new Set(["normale", "urgente", "activite_bloquee"]);

function getAllowedOrigins(): Set<string> {
  return new Set(
    (Deno.env.get("PUBLIC_SITE_ORIGINS") ?? "")
      .split(",")
      .map((origin) => origin.trim().replace(/\/$/, ""))
      .filter(Boolean),
  );
}

function response(status: number, payload: Record<string, unknown>, origin?: string) {
  const headers = new Headers(jsonHeaders);
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
    headers.set("Access-Control-Max-Age", "600");
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

function clean(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin")?.replace(/\/$/, "") ?? "";
  const allowedOrigins = getAllowedOrigins();

  if (!origin || !allowedOrigins.has(origin)) {
    return response(403, { error: "Origine non autorisée." });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...jsonHeaders,
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
        "Access-Control-Max-Age": "600",
      },
    });
  }

  if (request.method !== "POST") {
    return response(405, { error: "Méthode non autorisée." }, origin);
  }


  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const rateLimitSalt = Deno.env.get("PUBLIC_INTAKE_RATE_LIMIT_SALT");
  if (!supabaseUrl || !serviceRoleKey || !rateLimitSalt || allowedOrigins.size === 0) {
    console.error("Public intake is not configured.");
    return response(503, { error: "Le formulaire n'est pas encore disponible." }, origin);
  }

  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = request.headers.get("cf-connecting-ip") ?? forwardedFor ?? request.headers.get("x-real-ip");
  if (!clientIp) {
    return response(503, { error: "Le service est momentanément indisponible." }, origin);
  }
  const ipHash = await sha256(`${rateLimitSalt}:${clientIp}`);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: allowed, error: rateLimitError } = await supabase.rpc(
    "consume_public_intake_rate_limit",
    { _ip_hash: ipHash },
  );

  if (rateLimitError) {
    console.error("Public intake rate limit check failed:", rateLimitError.message);
    return response(503, { error: "Le service est momentanément indisponible." }, origin);
  }
  if (allowed !== true) {
    return response(429, { error: "Trop de demandes. Réessayez ultérieurement." }, origin);
  }

  let body: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16_384) {
      return response(413, { error: "Demande trop volumineuse." }, origin);
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return response(400, { error: "Format de demande invalide." }, origin);
  }

  // Honeypot : réponse neutre pour les robots, sans enregistrer de demande.
  if (clean(body.website, 200)) {
    return response(200, { ok: true }, origin);
  }

  const clientType = clean(body.clientType, 24);
  const contactName = clean(body.contactName, 120);
  const email = clean(body.email, 254).toLowerCase();
  const phone = clean(body.phone, 40);
  const phoneDigitCount = phone.replace(/\D/g, "").length;
  const validPhoneFormat = /^[0-9+().\s-]{6,40}$/.test(phone);
  const company = clean(body.company, 160);
  const city = clean(body.city, 120);
  const equipment = clean(body.equipment, 160);
  const installationAddress = clean(body.installationAddress, 240);
  const equipmentBrand = clean(body.equipmentBrand, 120);
  const equipmentModel = clean(body.equipmentModel, 120);
  const symptoms = clean(body.symptoms, 1000);
  const preferredTiming = clean(body.preferredTiming, 160);
  const requestType = clean(body.requestType, 24);
  const urgency = clean(body.urgency, 24) || "normale";
  const message = clean(body.message, 4000);
  const consent = body.consent === true;

  if (
    !allowedClientTypes.has(clientType) ||
    !contactName ||
    !validPhoneFormat ||
    phoneDigitCount < 6 ||
    phoneDigitCount > 18 ||
    !allowedRequestTypes.has(requestType) ||
    !allowedUrgencies.has(urgency) ||
    message.length < 10 ||
    !consent
  ) {
    return response(400, { error: "Veuillez vérifier les champs obligatoires et votre consentement." }, origin);
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response(400, { error: "Adresse e-mail invalide." }, origin);
  }

  const { error: insertError } = await supabase.from("public_intake_requests").insert({
    client_type: clientType,
    contact_name: contactName,
    email: email || null,
    phone,
    company: company || null,
    city: city || null,
    equipment: equipment || null,
    installation_address: installationAddress || null,
    equipment_brand: equipmentBrand || null,
    equipment_model: equipmentModel || null,
    symptoms: symptoms || null,
    preferred_timing: preferredTiming || null,
    request_type: requestType,
    urgency,
    message,
    consent_at: new Date().toISOString(),
  });

  if (insertError) {
    console.error("Public intake insert failed:", insertError.message);
    return response(503, { error: "Impossible d'enregistrer votre demande pour le moment." }, origin);
  }

  return response(201, { ok: true, message: "Votre demande a bien été reçue." }, origin);
});
