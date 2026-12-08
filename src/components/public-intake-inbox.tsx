import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Inbox, RefreshCw } from "lucide-react";

type IntakeStatus = "nouvelle" | "en_cours" | "traitee" | "archivee";
type ClientRequestStatus = "nouvelle" | "en_cours" | "en_attente" | "traitee" | "archivee";
type ClientServiceRequest = { id: string; requester_id: string; client_id: string; request_type: string; subject: string; message: string; urgency: string; status: ClientRequestStatus; created_at: string; updated_at: string };
type IntakeRequest = {
  id: string;
  client_type: string;
  contact_name: string;
  email: string | null;
  phone: string;
  company: string | null;
  city: string | null;
  equipment: string | null;
  request_type: string;
  urgency: string;
  message: string;
  status: string;
  created_at: string;
};

const statusLabels: Record<IntakeStatus, string> = {
  nouvelle: "Nouvelle",
  en_cours: "En cours",
  traitee: "Traitée",
  archivee: "Archivée",
};

const requestTypeLabels: Record<string, string> = {
  devis: "Demande de devis",
  depannage: "Dépannage",
  installation: "Installation",
  maintenance: "Maintenance",
  autre: "Autre demande",
};

const urgencyLabels: Record<string, string> = {
  normale: "Normale",
  urgente: "Urgente",
  activite_bloquee: "Activité bloquée",
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date inconnue"
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function PublicIntakeInbox() {
  const [requests, setRequests] = useState<IntakeRequest[]>([]);
  const [clientRequests, setClientRequests] = useState<ClientServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("toutes");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [publicResult, clientResult] = await Promise.all([
        supabase.from("public_intake_requests").select("*").order("created_at", { ascending: false }).limit(100),
        supabase.from("client_service_requests").select("id,requester_id,client_id,request_type,subject,message,urgency,status,created_at,updated_at").order("created_at", { ascending: false }).limit(100),
      ]);
      if (publicResult.error) throw publicResult.error;
      if (clientResult.error) throw clientResult.error;
      setRequests((publicResult.data ?? []) as IntakeRequest[]);
      setClientRequests((clientResult.data ?? []) as ClientServiceRequest[]);
    } catch {
      setRequests([]);
      setClientRequests([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      const matchesStatus = filter === "toutes" || request.status === filter;
      const searchable = [
        request.contact_name,
        request.company,
        request.phone,
        request.email,
        request.city,
        request.equipment,
        request.message,
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesStatus && (!query || searchable.includes(query));
    });
  }, [requests, search, filter]);

  async function updateStatus(id: string, status: IntakeStatus) {
    setUpdatingId(id);
    try {
      const { data, error } = await supabase
        .from("public_intake_requests")
        .update({ status })
        .eq("id", id)
        .select("id")
        .maybeSingle();

      if (error || !data) {
        toast.error("Modification refusée. Vérifiez vos droits ou réessayez.");
        return;
      }
      setRequests((current) => current.map((request) => request.id === id ? { ...request, status } : request));
      toast.success("Statut de la demande mis à jour.");
    } catch {
      toast.error("Impossible de joindre le serveur. Le statut n'a pas été modifié.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function updateClientRequestStatus(id: string, status: ClientRequestStatus) {
    setUpdatingId(id);
    try {
      const { data, error } = await supabase.from("client_service_requests")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id).select("id").maybeSingle();
      if (error || !data) {
        toast.error("Modification refusée. Vérifiez vos droits ou réessayez.");
        return;
      }
      setClientRequests((current) => current.map((request) => request.id === id ? { ...request, status, updated_at: new Date().toISOString() } : request));
      toast.success("Suivi de la demande client mis à jour.");
    } catch {
      toast.error("Impossible de joindre le serveur. Le statut n'a pas été modifié.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">Demandes entrantes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Demandes reçues depuis le site public WANDA FROID.</p>
        </div>
        <Button variant="outline" onClick={() => void loadRequests()} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      <div role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <strong>Réception et qualification uniquement.</strong> Cette boîte permet de consulter les demandes et de mettre à jour leur statut. La conversion en fiche client, devis ou intervention n’est pas encore disponible : vérifiez les coordonnées et les éventuels doublons avant toute reprise manuelle dans les modules concernés.
      </div>

      <Card>
        <CardHeader><CardTitle className="text-navy">Demandes des clients connectés</CardTitle><p className="text-sm text-muted-foreground">Demandes transmises depuis leur espace client sécurisé.</p></CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : clientRequests.length === 0 ? <p className="text-sm text-muted-foreground">Aucune demande client connectée pour le moment.</p> : clientRequests.map((request) => (
            <div key={request.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-navy">{request.subject}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(request.created_at)} · Demande depuis l’espace client · {request.request_type}</p></div><Badge variant={request.urgency === "normale" ? "secondary" : "destructive"}>{urgencyLabels[request.urgency] ?? request.urgency}</Badge></div>
              <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm leading-6">{request.message}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <span className="text-xs text-muted-foreground">État : {request.status === "en_attente" ? "En attente" : statusLabels[request.status as IntakeStatus] ?? request.status}</span>
                <Select value={request.status} onValueChange={(value) => void updateClientRequestStatus(request.id, value as ClientRequestStatus)} disabled={updatingId === request.id}>
                  <SelectTrigger className="w-40" aria-label={`Statut de ${request.subject}`}><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="nouvelle">Nouvelle</SelectItem><SelectItem value="en_cours">En cours</SelectItem><SelectItem value="en_attente">En attente</SelectItem><SelectItem value="traitee">Traitée</SelectItem><SelectItem value="archivee">Archivée</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un contact, une entreprise, un équipement…" aria-label="Rechercher une demande" />
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="sm:w-52" aria-label="Filtrer par statut"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="toutes">Tous les statuts</SelectItem>
            <SelectItem value="nouvelle">Nouvelles</SelectItem>
            <SelectItem value="en_cours">En cours</SelectItem>
            <SelectItem value="traitee">Traitées</SelectItem>
            <SelectItem value="archivee">Archivées</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loadError ? (
        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="font-semibold text-navy">Demandes non accessibles</h2>
            <p className="mt-2 text-sm text-muted-foreground">La base de données n'a pas autorisé cette lecture ou le service est indisponible. Seuls les profils actifs Administrateur et Secrétaire peuvent consulter ces demandes. Le choix de rôle dans l'interface ne donne aucun droit supplémentaire.</p>
            <Button className="mt-4" variant="outline" onClick={() => void loadRequests()}>Réessayer</Button>
          </CardContent>
        </Card>
      ) : loading ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Chargement des demandes…</CardContent></Card>
      ) : visibleRequests.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <Inbox className="mx-auto h-9 w-9 text-muted-foreground" />
            <p className="mt-3 font-semibold text-navy">Aucune demande à afficher</p>
            <p className="mt-1 text-sm text-muted-foreground">{requests.length === 0 ? "Les demandes reçues apparaîtront ici après activation du formulaire public." : "Aucune demande ne correspond à votre recherche."}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{visibleRequests.length} demande(s) affichée(s) · 100 dernières au maximum</p>
          {visibleRequests.map((request) => {
            const status = (request.status in statusLabels ? request.status : "nouvelle") as IntakeStatus;
            const urgent = request.urgency !== "normale";
            return (
              <Card key={request.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-base">{request.contact_name}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDate(request.created_at)} · {request.client_type === "professionnel" ? "Professionnel" : "Particulier"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{statusLabels[status]}</Badge>
                      <Badge variant={urgent ? "destructive" : "secondary"}>{urgencyLabels[request.urgency] ?? "Normale"}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <p><span className="text-muted-foreground">Objet :</span> {requestTypeLabels[request.request_type] ?? request.request_type}</p>
                    <p><span className="text-muted-foreground">Téléphone :</span> <a className="font-medium underline underline-offset-2" href={`tel:${request.phone}`}>{request.phone}</a></p>
                    {request.email && <p><span className="text-muted-foreground">E-mail :</span> <a className="font-medium underline underline-offset-2" href={`mailto:${request.email}`}>{request.email}</a></p>}
                    {request.company && <p><span className="text-muted-foreground">Entreprise :</span> {request.company}</p>}
                    {request.city && <p><span className="text-muted-foreground">Ville :</span> {request.city}</p>}
                    {request.equipment && <p><span className="text-muted-foreground">Équipement :</span> {request.equipment}</p>}
                  </div>
                  <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm leading-6">{request.message}</p>
                  <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                    <span className="mr-auto text-xs text-muted-foreground">Mettre à jour le suivi</span>
                    <Select value={status} onValueChange={(value) => void updateStatus(request.id, value as IntakeStatus)} disabled={updatingId === request.id}>
                      <SelectTrigger className="w-40" aria-label={`Statut de la demande de ${request.contact_name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nouvelle">Nouvelle</SelectItem>
                        <SelectItem value="en_cours">En cours</SelectItem>
                        <SelectItem value="traitee">Traitée</SelectItem>
                        <SelectItem value="archivee">Archivée</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
