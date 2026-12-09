import { supabase } from "@/integrations/supabase/client";

export async function downloadCommercialPdf(kind: "quote" | "invoice", documentId: string) {
  const { data, error } = await supabase.functions.invoke<Blob>("export-commercial-document", {
    body: { kind, document_id: documentId },
  });

  if (error) {
    let message = "Génération du PDF impossible.";
    const context = error.context;
    if (context instanceof Response) {
      try {
        const payload = await context.clone().json();
        if (typeof payload.error === "string") message = payload.error;
      } catch {
        // La réponse d'erreur peut ne pas être au format JSON.
      }
    }
    throw new Error(message);
  }
  if (!(data instanceof Blob)) throw new Error("Le service PDF a renvoyé une réponse invalide.");

  const filename = kind === "quote" ? "devis.pdf" : "projet-facture.pdf";
  const objectUrl = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
