import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Mail, MessageSquareText, Phone, Users, NotebookText, Search, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

type EventType = "email" | "appel" | "sms" | "reunion" | "relance" | "note";
type Direction = "sortant" | "entrant" | "interne";
type EventStatus = "prepare" | "envoye" | "recu" | "effectue";
type Communication = {
  id: string;
  quote_id: string;
  event_type: EventType;
  direction: Direction;
  status: EventStatus;
  subject: string | null;
  details: string;
  occurred_at: string;
  created_at: string;
};
type QuoteInfo = { id: string; reference: string; subject: string; client_id: string };
type ClientInfo = { id: string; display_name: string };
type EnrichedCommunication = Communication & { quote?: QuoteInfo; clientName: string };

const typeLabels: Record<EventType, string> = {
  email: "E-mail", appel: "Appel téléphonique", sms: "SMS",
  reunion: "Rendez-vous", relance: "Relance", note: "Note interne",
};
const directionLabels: Record<Direction, string> = { sortant: "Sortant", entrant: "Entrant", interne: "Interne" };
const statusLabels: Record<EventStatus, string> = { prepare: "Préparé", envoye: "Envoyé", recu: "Reçu", effectue: "Effectué" };
const icons = { email: Mail, appel: Phone, sms: MessageSquareText, reunion: Users, relance: CalendarClock, note: NotebookText };
const parisDateTime = (value: string) => new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium", timeStyle: "short", timeZone: getBusinessTimeZone(),
}).format(new Date(value));

export function OutgoingCommunicationsPage() {
  useCompanyTimezone();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("tous");
  const [statusFilter, setStatusFilter] = useState("tous");
  const [directionFilter, setDirectionFilter] = useState("sortant");

  const communications = useQuery({
    queryKey: ["business", "outgoing-communications"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("quote_communications")
        .select("id,quote_id,event_type,direction,status,subject,details,occurred_at,created_at")
        .order("occurred_at", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      const rows = (data ?? []) as Communication[];
      const quoteIds = [...new Set(rows.map((row) => row.quote_id))];
      if (!quoteIds.length) return [] as EnrichedCommunication[];

      const { data: quoteRows, error: quoteError } = await (supabase as any)
        .from("quotes").select("id,reference,subject,client_id").in("id", quoteIds);
      if (quoteError) throw quoteError;
      const quotes = (quoteRows ?? []) as QuoteInfo[];
      const clientIds = [...new Set(quotes.map((quote) => quote.client_id))];
      const { data: clientRows, error: clientError } = clientIds.length
        ? await (supabase as any).from("clients").select("id,display_name").in("id", clientIds)
        : { data: [], error: null };
      if (clientError) throw clientError;
      const quoteMap = new Map(quotes.map((quote) => [quote.id, quote]));
      const clientMap = new Map(((clientRows ?? []) as ClientInfo[]).map((client) => [client.id, client.display_name]));
      return rows.map((row) => {
        const quote = quoteMap.get(row.quote_id);
        return { ...row, quote, clientName: quote ? (clientMap.get(quote.client_id) ?? "Client") : "Client" };
      });
    },
  });

  const rows = communications.data ?? [];
  const visible = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("fr-FR");
    return rows.filter((row) => {
      if (directionFilter !== "tous" && row.direction !== directionFilter) return false;
      if (typeFilter !== "tous" && row.event_type !== typeFilter) return false;
      if (statusFilter !== "tous" && row.status !== statusFilter) return false;
      if (!needle) return true;
      return [row.subject, row.details, row.clientName, row.quote?.reference, row.quote?.subject]
        .some((value) => value?.toLocaleLowerCase("fr-FR").includes(needle));
    });
  }, [rows, search, typeFilter, statusFilter, directionFilter]);

  const sentEmails = rows.filter((row) => row.event_type === "email" && row.direction === "sortant" && row.status === "envoye").length;
  const preparedEmails = rows.filter((row) => row.event_type === "email" && row.direction === "sortant" && row.status === "prepare").length;
  const latestDate = rows[0]?.occurred_at;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="space-y-1">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Mail className="h-4 w-4" />Suivi commercial</p>
        <h1 className="text-3xl font-bold text-navy">Envois et communications</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">Registre central des e-mails, appels, SMS, rendez-vous et relances consignés dans les dossiers de devis. Un statut « Envoyé » correspond à un envoi confirmé manuellement après transmission réelle.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-xs uppercase text-muted-foreground">E-mails réellement envoyés</p><p className="mt-1 text-2xl font-bold text-navy">{sentEmails}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs uppercase text-muted-foreground">E-mails préparés</p><p className="mt-1 text-2xl font-bold text-navy">{preparedEmails}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs uppercase text-muted-foreground">Dernière activité enregistrée</p><p className="mt-1 text-sm font-semibold text-navy">{latestDate ? parisDateTime(latestDate) : "Aucune activité"}</p></CardContent></Card>
      </div>

      <Card><CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground" /><span className="text-sm font-semibold">Rechercher dans le registre</span></div>
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Client, référence de devis, objet ou contenu…" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Select value={directionFilter} onValueChange={setDirectionFilter}><SelectTrigger aria-label="Filtrer par sens"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les sens</SelectItem><SelectItem value="sortant">Sortants</SelectItem><SelectItem value="entrant">Entrants</SelectItem><SelectItem value="interne">Internes</SelectItem></SelectContent></Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}><SelectTrigger aria-label="Filtrer par type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les types</SelectItem>{Object.entries(typeLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger aria-label="Filtrer par statut"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les statuts</SelectItem>{Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
        </div>
        <p className="text-xs text-muted-foreground">{visible.length} résultat(s) affiché(s) · 300 événements maximum chargés pour cette vue</p>
      </CardContent></Card>

      {communications.isPending ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement du registre…</CardContent></Card>
      ) : communications.isError ? (
        <Card><CardContent className="space-y-2 p-8 text-center"><p className="font-semibold">Le registre n’a pas pu être chargé.</p><p className="text-sm text-destructive">{communications.error.message}</p><Button variant="outline" onClick={() => void communications.refetch()}>Réessayer</Button></CardContent></Card>
      ) : !visible.length ? (
        <Card><CardContent className="space-y-2 p-10 text-center">
          <Mail className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="font-semibold text-navy">{rows.length ? "Aucun résultat pour ces filtres." : "Aucun envoi ni échange enregistré."}</p>
          <p className="text-sm text-muted-foreground">{rows.length ? "Modifiez la recherche ou les filtres." : "Les communications associées aux devis apparaîtront ici après leur saisie dans le journal du devis."}</p>
        </CardContent></Card>
      ) : (
        <ol className="space-y-3">
          {visible.map((row) => {
            const Icon = icons[row.event_type] ?? FileText;
            return (
              <li key={row.id}>
                <Card><CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-navy">{typeLabels[row.event_type] ?? row.event_type}</span>
                      <Badge variant={row.status === "envoye" || row.status === "effectue" ? "default" : "secondary"}>{statusLabels[row.status] ?? row.status}</Badge>
                      <Badge variant="outline">{directionLabels[row.direction] ?? row.direction}</Badge>
                    </div>
                    {row.subject && <p className="font-medium">{row.subject}</p>}
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{row.details}</p>
                    <p className="text-xs text-muted-foreground">{row.clientName} · {row.quote?.reference ?? "Devis associé"} · {parisDateTime(row.occurred_at)}</p>
                  </div>
                  {row.quote && <Button asChild size="sm" variant="outline" className="shrink-0"><Link to="/app/documents/devis/$id" params={{ id: row.quote.id }}><FileText className="mr-2 h-4 w-4" />Ouvrir le devis</Link></Button>}
                </CardContent></Card>
              </li>
            );
          })}
        </ol>
      )}
      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Cette page ne déclenche aucun e-mail. Pour préparer puis confirmer un e-mail, ouvrez le devis concerné, utilisez « Préparer l’e-mail », envoyez-le depuis votre messagerie, puis consignez l’envoi réel dans son journal.
      </div>
    </div>
  );
}
