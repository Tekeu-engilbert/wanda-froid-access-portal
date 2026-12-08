import { supabase } from "@/integrations/supabase/client";

export async function downloadCommercialPdf(kind: "quote" | "invoice", documentId: string) {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Votre session a expiré. Reconnectez-vous.");

  const response = await fetch("https://gfvsdjtnbupckfuxrozy.supabase.co/functions/v1/export-commercial-document", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: "sb_publishable_KDQixOEte8qiz52PrrIjrg_TpTPKLpz",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ kind, document_id: documentId }),
  });
  if (!response.ok) {
    let message = "Génération du PDF impossible.";
    try { const payload = await response.json(); if (typeof payload.error === "string") message = payload.error; } catch { /* réponse non JSON */ }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] ?? (kind === "quote" ? "devis.pdf" : "projet-facture.pdf");
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
