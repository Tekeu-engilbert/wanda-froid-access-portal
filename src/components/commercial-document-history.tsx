import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, History } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

type Props = { kind: "quote" | "invoice"; documentId: string; archivedAt: string | null; canManage: boolean };
const db = supabase as any;
const dateLabel = (value: string) => new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: getBusinessTimeZone() });

export function CommercialDocumentHistory({ kind, documentId, archivedAt, canManage }: Props) {
  useCompanyTimezone();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const versions = useQuery({
    queryKey: ["business", "commercial-document-versions", kind, documentId],
    queryFn: async () => {
      const { data, error } = await db.from("commercial_document_versions").select("id,version_number,snapshot,created_at").eq("document_type", kind).eq("document_id", documentId).order("version_number", { ascending: false }).limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });
  const toggleArchive = async () => {
    if (!canManage || busy) return;
    setBusy(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Session expirée. Reconnectez-vous.");
      const action = archivedAt ? "restaurer" : "archiver";
      if (!window.confirm(`Confirmez-vous vouloir ${action} ce ${kind === "quote" ? "devis" : "projet de facture"} ? L’opération sera horodatée et conservée dans l’historique des versions.`)) return;
      const nextArchivedAt = archivedAt ? null : new Date().toISOString();
      const table = kind === "quote" ? "quotes" : "invoices";
      const { error } = await db.from(table).update({ archived_at: nextArchivedAt, archived_by: nextArchivedAt ? auth.user.id : null }).eq("id", documentId);
      if (error) throw error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["business", "quotes"] }),
        qc.invalidateQueries({ queryKey: ["business", "invoices"] }),
        qc.invalidateQueries({ queryKey: ["business", kind === "quote" ? "quotes" : "invoices", documentId] }),
      ]);
      toast.success(nextArchivedAt ? "Document archivé. Il reste consultable dans les archives." : "Document restauré depuis les archives.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Archivage impossible.");
    } finally {
      setBusy(false);
    }
  };
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">Archivage et versions</p>
        <p className="text-xs text-muted-foreground">{archivedAt ? "Document archivé le " + dateLabel(archivedAt) : "Document actif · conservation non destructive"}</p>
      </div>
      {canManage && <Button size="sm" variant="outline" disabled={busy} onClick={toggleArchive}>
        {archivedAt ? <ArchiveRestore className="mr-2 h-4 w-4"/> : <Archive className="mr-2 h-4 w-4"/>}
        {busy ? "Enregistrement…" : archivedAt ? "Restaurer" : "Archiver"}
      </Button>}
    </div>
    <Card><CardContent className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2"><History className="h-4 w-4 text-muted-foreground"/><p className="text-sm font-semibold">Historique des versions</p><span className="text-xs text-muted-foreground">{versions.data?.length ?? 0} récente(s)</span></div>
        <Button size="sm" variant="ghost" onClick={() => setExpanded(value => !value)}>{expanded ? "Masquer" : "Consulter"}</Button>
      </div>
      {expanded && (versions.isPending ? <p className="text-sm text-muted-foreground">Chargement de l’historique…</p> : versions.isError ? <p className="text-sm text-destructive">Historique indisponible : {versions.error.message}</p> : (versions.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Aucune version enregistrée.</p> :
        <ol className="space-y-2">{(versions.data ?? []).map((version: any) => {
          const doc = version.snapshot?.document ?? {};
          const lines = Array.isArray(version.snapshot?.items) ? version.snapshot.items.length : 0;
          return <li key={version.id} className="flex flex-wrap items-start justify-between gap-2 border-t pt-2 text-sm">
            <div><p className="font-medium">Version {version.version_number} · {doc.subject ?? "Document commercial"}</p><p className="text-xs text-muted-foreground">{lines} ligne(s) · {doc.status ?? "brouillon"} · {dateLabel(version.created_at)}</p></div>
            <span className="text-xs text-muted-foreground">Copie conservée</span>
          </li>;
        })}</ol>
      )}
    </CardContent></Card>
  </div>;
}
