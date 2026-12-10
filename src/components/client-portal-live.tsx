import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Building2, CalendarDays, CheckCircle2, Cpu, FileText, RefreshCw, UserRound, XCircle, Snowflake } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePublicCompanyIdentity } from "@/lib/use-public-company-identity";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { getBusinessTimeZone } from "@/lib/business-time";

type ClientPage =
  | "mon-tableau-de-bord" | "mes-appareils" | "suivi-travaux" | "mes-devis"
  | "mes-factures" | "mes-contrats" | "nos-offres" | "mes-demandes" | "mon-profil";

type ClientInterventionReport = {
  id: string;
  reference: string;
  visit_date: string;
  arrival_time: string | null;
  departure_time: string | null;
  findings: string;
  work_done: string;
  follow_up: string | null;
  recommendations: string | null;
  client_comment: string | null;
};

type ClientIntervention = {
  id: string;
  reference: string;
  title: string;
  intervention_type: string;
  status: string;
  planned_start: string;
  planned_end: string;
  started_at: string | null;
  completed_at: string | null;
  site_name: string | null;
  site_city: string | null;
  equipment_name: string | null;
  reports: ClientInterventionReport[];
};

type ClientQuoteItem = {
  id: string;
  position: number;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_percent: number;
  tax_rate: number | null;
  line_total_ht: number;
  line_tax_amount: number | null;
  line_total_ttc: number | null;
};

type ClientQuote = {
  id: string;
  reference: string;
  subject: string;
  description: string | null;
  status: string;
  issue_date: string;
  valid_until: string | null;
  currency: string;
  payment_terms: string | null;
  delivery_terms: string | null;
  sent_at: string | null;
  decided_at: string | null;
  items: ClientQuoteItem[];
  total_ht: number;
  total_tax: number | null;
  total_ttc: number | null;
};

type ClientContractVisit = {
  id: string;
  scheduled_date: string;
  status: string;
  completed_at: string | null;
};

type ClientContractEquipment = {
  id: string;
  asset_code: string;
  designation: string;
  category: string;
  brand: string | null;
  model: string | null;
};

type ClientContract = {
  id: string;
  reference: string;
  start_date: string;
  end_date: string;
  frequency: string;
  annual_amount: number;
  currency: string;
  status: string;
  description: string | null;
  service_scope: string | null;
  equipment: ClientContractEquipment[];
  visits: ClientContractVisit[];
};

type CatalogOffer = {
  id: string;
  slug: string;
  name: string;
  category: string;
  audience: string[];
  short_description: string;
  description: string;
  pricing_mode: "prix_fixe" | "a_partir_de" | "sur_devis";
  price_amount: number | null;
  currency: string;
  price_unit: string | null;
  duration_label: string | null;
  is_featured: boolean;
};

type PortalData = {
  profile: { prenom: string | null; nom: string | null; telephone: string | null; actif: boolean; client_id: string | null };
  client: {
    id: string; display_name: string; legal_name: string | null; contact_name: string | null;
    email: string | null; phone: string; billing_address: string | null;
    billing_postal_code: string | null; billing_city: string | null; status: string;
  };
  sites: Array<{ id: string; name: string; address: string; postal_code: string | null; city: string; contact_name: string | null; contact_phone: string | null; status: string }>;
  requests: Array<{ id: string; request_type: string; subject: string; message: string; urgency: string; status: string; created_at: string; updated_at: string }>;
  offers: CatalogOffer[];
  interventions: ClientIntervention[];
  quotes: ClientQuote[];
  contracts: ClientContract[];
  equipments: Array<{
    id: string; asset_code: string; category: string; designation: string; brand: string | null;
    model: string | null; serial_number: string | null; capacity_kw: number | null;
    installation_date: string | null; status: string; site_id: string | null;
  }>;
};

const quoteStatusLabels: Record<string, string> = {
  envoye: "En attente de votre réponse",
  accepte: "Accepté",
  refuse: "Refusé",
  expire: "Expiré",
  annule: "Annulé",
};

const moneyLabel = (value: number, currency: string) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(Number(value) || 0);

const contractStatusLabels: Record<string, string> = {
  actif: "Actif", suspendu: "Suspendu", termine: "Terminé", resilie: "Résilié",
};

const visitStatusLabels: Record<string, string> = {
  planifiee: "Planifiée", realisee: "Réalisée", annulee: "Annulée",
};

const frequencyLabels: Record<string, string> = {
  mensuelle: "Mensuelle", trimestrielle: "Trimestrielle",
  semestrielle: "Semestrielle", annuelle: "Annuelle",
};

const titles: Record<ClientPage, string> = {
  "mon-tableau-de-bord": "Mon tableau de bord",
  "mes-appareils": "Mes appareils",
  "suivi-travaux": "Suivi de mes travaux",
  "mes-devis": "Mes devis",
  "mes-factures": "Mes factures",
  "mes-contrats": "Mes contrats",
  "nos-offres": "Nos offres",
  "mes-demandes": "Mes demandes",
  "mon-profil": "Mon profil",
};

const dateLabel = (value: string | null) => value
  ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: getBusinessTimeZone() }).format(new Date(value))
  : "Non renseignée";

const dateTimeLabel = (value: string | null) => value
  ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: getBusinessTimeZone() }).format(new Date(value))
  : "Non renseignée";

export function ClientPortalLivePage({ page }: { page: string }) {
  const company = usePublicCompanyIdentity();
  useCompanyTimezone();
  const current = (page in titles ? page : "mon-tableau-de-bord") as ClientPage;
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [requestType, setRequestType] = useState("depannage");
  const [requestUrgency, setRequestUrgency] = useState("normale");
  const [requestSubject, setRequestSubject] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<string | null>(null);
  const [respondingQuoteId, setRespondingQuoteId] = useState<string | null>(null);

  const respondToQuote = async (quote: ClientQuote, decision: "accepte" | "refuse") => {
    const actionLabel = decision === "accepte" ? "accepter" : "refuser";
    if (!window.confirm(`Confirmez-vous vouloir ${actionLabel} le devis ${quote.reference} ? Cette décision sera enregistrée dans votre dossier.`)) return;
    setRespondingQuoteId(quote.id);
    try {
      const { error } = await supabase.rpc("respond_to_client_quote", { p_quote_id: quote.id, p_decision: decision });
      if (error) throw error;
      setRefreshKey((value) => value + 1);
    } catch (responseError) {
      window.alert(responseError instanceof Error ? responseError.message : `Impossible d’enregistrer votre décision. Contactez ${company.name}.`);
    } finally {
      setRespondingQuoteId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || !authData.user) throw new Error("Votre session a expiré. Reconnectez-vous pour accéder à votre espace client.");

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("prenom,nom,telephone,actif,client_id")
          .eq("id", authData.user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!profile || !profile.actif) throw new Error("Votre profil est inactif. Contactez l’administrateur de votre entreprise.");
        if (!profile.client_id) throw new Error("Votre compte n’est pas encore rattaché à une fiche client. Contactez l’administrateur de votre entreprise pour finaliser son activation.");

        const [clientResult, sitesResult, equipmentResult, requestsResult, offersResult, trackingResult, quoteTrackingResult, contractTrackingResult] = await Promise.all([
          supabase.from("clients")
            .select("id,display_name,legal_name,contact_name,email,phone,billing_address,billing_postal_code,billing_city,status")
            .eq("id", profile.client_id).maybeSingle(),
          supabase.from("client_sites")
            .select("id,name,address,postal_code,city,contact_name,contact_phone,status")
            .eq("client_id", profile.client_id).order("name"),
          supabase.from("equipments")
            .select("id,asset_code,category,designation,brand,model,serial_number,capacity_kw,installation_date,status,site_id")
            .eq("client_id", profile.client_id).order("designation"),
          supabase.from("client_service_requests")
            .select("id,request_type,subject,message,urgency,status,created_at,updated_at")
            .order("created_at", { ascending: false }).limit(50),
          supabase.from("service_catalog")
            .select("id,slug,name,category,audience,short_description,description,pricing_mode,price_amount,currency,price_unit,duration_label,is_featured")
            .eq("is_published", true).order("display_order").order("name"),
          supabase.rpc("get_client_intervention_tracking"),
          supabase.rpc("get_client_quote_tracking"),
          supabase.rpc("get_client_contract_tracking"),
        ]);
        if (clientResult.error) throw clientResult.error;
        if (sitesResult.error) throw sitesResult.error;
        if (equipmentResult.error) throw equipmentResult.error;
        if (requestsResult.error) throw requestsResult.error;
        if (offersResult.error) throw offersResult.error;
        if (trackingResult.error) throw trackingResult.error;
        if (quoteTrackingResult.error) throw quoteTrackingResult.error;
        if (contractTrackingResult.error) throw contractTrackingResult.error;
        if (!clientResult.data) throw new Error("La fiche client associée à votre compte est introuvable.");

        if (!cancelled) setData({
          profile,
          client: clientResult.data,
          sites: sitesResult.data ?? [],
          equipments: equipmentResult.data ?? [],
          requests: requestsResult.data ?? [],
          offers: (offersResult.data ?? []) as CatalogOffer[],
          interventions: ((trackingResult.data as unknown as { interventions?: ClientIntervention[] } | null)?.interventions ?? []),
          quotes: ((quoteTrackingResult.data as unknown as { quotes?: ClientQuote[] } | null)?.quotes ?? []),
          contracts: ((contractTrackingResult.data as unknown as { contracts?: ClientContract[] } | null)?.contracts ?? []),
        });
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Impossible de charger votre espace client.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  async function submitClientRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || sendingRequest) return;
    if (requestSubject.trim().length < 3 || requestMessage.trim().length < 10) {
      setRequestFeedback("Précisez un objet (3 caractères minimum) et votre besoin (10 caractères minimum).");
      return;
    }
    setSendingRequest(true);
    setRequestFeedback(null);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Session expirée. Reconnectez-vous.");
      const { error: insertError } = await supabase.from("client_service_requests").insert({
        requester_id: authData.user.id,
        client_id: data.client.id,
        request_type: requestType,
        subject: requestSubject.trim(),
        message: requestMessage.trim(),
        urgency: requestUrgency,
      });
      if (insertError) throw insertError;
      setRequestSubject("");
      setRequestMessage("");
      setRequestType("depannage");
      setRequestUrgency("normale");
      setRequestFeedback("Votre demande a bien été enregistrée.");
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setRequestFeedback(cause instanceof Error ? cause.message : "Impossible d’enregistrer la demande. Réessayez.");
    } finally {
      setSendingRequest(false);
    }
  }

  const requestStatusLabels: Record<string, string> = {
    nouvelle: "Nouvelle", en_cours: "En cours", en_attente: "En attente",
    traitee: "Traitée", archivee: "Archivée",
  };

  const siteById = useMemo(() => new Map((data?.sites ?? []).map((site) => [site.id, site])), [data?.sites]);
  const displayName = data?.client.display_name || [data?.profile.prenom, data?.profile.nom].filter(Boolean).join(" ") || "Client";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-[#0B2545] to-[#1D6FB8] p-5 text-white sm:p-7">
        <div className="flex items-center gap-3 text-sm text-sky-100">
          {company.logoUrl ? <img src={company.logoUrl} alt={company.name} className="h-11 max-w-40 rounded bg-white p-1 object-contain" /> : <span className="flex items-center gap-2 text-sm font-semibold"><Snowflake className="h-6 w-6" />{company.name}</span>}
          <span className="opacity-60">/</span> ESPACE CLIENT
        </div>
        <p className="mt-4 text-sm text-sky-100">Bienvenue dans votre espace sécurisé,</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{displayName}</h1>
        <p className="mt-2 max-w-2xl text-sm text-sky-100">Consultez les informations réellement enregistrées dans votre dossier de {company.name}.</p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Votre espace personnel</p><h2 className="text-xl font-bold text-navy">{titles[current]}</h2></div>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
        </Button>
      </div>

      {loading && <Card><CardContent className="p-6 text-sm text-muted-foreground">Chargement sécurisé de vos informations…</CardContent></Card>}
      {error && <Card className="border-amber-300"><CardContent className="flex gap-3 p-5 text-sm"><AlertCircle className="h-5 w-5 shrink-0 text-amber-600" /><div><p className="font-semibold text-navy">Espace client indisponible</p><p className="mt-1 text-muted-foreground">{error}</p></div></CardContent></Card>}

      {!loading && !error && data && current === "mon-tableau-de-bord" && <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Card><CardContent className="flex items-center gap-3 p-4"><Building2 className="h-6 w-6 text-primary" /><div><p className="text-sm text-muted-foreground">Sites enregistrés</p><p className="text-2xl font-bold text-navy">{data.sites.length}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><Cpu className="h-6 w-6 text-primary" /><div><p className="text-sm text-muted-foreground">Équipements suivis</p><p className="text-2xl font-bold text-navy">{data.equipments.length}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 p-4"><UserRound className="h-6 w-6 text-primary" /><div><p className="text-sm text-muted-foreground">Compte</p><p className="text-sm font-semibold text-navy">{data.client.status}</p></div></CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle className="text-navy">Vos sites</CardTitle></CardHeader><CardContent className="space-y-3">
          {data.sites.length === 0 ? <p className="text-sm text-muted-foreground">Aucun site n’est encore associé à votre dossier.</p> : data.sites.map((site) => <div key={site.id} className="rounded-lg border p-3"><p className="font-semibold text-navy">{site.name}</p><p className="mt-1 text-sm text-muted-foreground">{site.address}{site.postal_code ? `, ${site.postal_code}` : ""} {site.city}</p></div>)}
        </CardContent></Card>
      </>}

      {!loading && !error && data && current === "mes-appareils" && <Card>
        <CardHeader><CardTitle className="text-navy">Mes équipements</CardTitle><p className="text-sm text-muted-foreground">Informations techniques visibles de votre dossier. Les notes internes ne sont pas exposées.</p></CardHeader>
        <CardContent className="space-y-3">
          {data.equipments.length === 0 ? <p className="text-sm text-muted-foreground">Aucun équipement n’est encore associé à votre dossier.</p> : data.equipments.map((equipment) => {
            const site = equipment.site_id ? siteById.get(equipment.site_id) : undefined;
            return <div key={equipment.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-navy">{equipment.designation}</p><p className="text-xs text-muted-foreground">{equipment.asset_code} · {equipment.category}</p></div><Badge variant="secondary">{equipment.status}</Badge></div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><p><span className="text-muted-foreground">Marque / modèle : </span>{[equipment.brand, equipment.model].filter(Boolean).join(" ") || "Non renseignés"}</p><p><span className="text-muted-foreground">N° de série : </span>{equipment.serial_number || "Non renseigné"}</p><p><span className="text-muted-foreground">Puissance : </span>{equipment.capacity_kw ? `${equipment.capacity_kw} kW` : "Non renseignée"}</p><p><span className="text-muted-foreground">Installation : </span>{dateLabel(equipment.installation_date)}</p><p className="sm:col-span-2"><span className="text-muted-foreground">Site : </span>{site ? `${site.name} — ${site.city}` : "Non précisé"}</p></div>
            </div>;
          })}
        </CardContent>
      </Card>}

      {!loading && !error && data && current === "suivi-travaux" && <Card>
        <CardHeader>
          <CardTitle className="text-navy">Suivi de mes interventions</CardTitle>
          <p className="text-sm text-muted-foreground">Retrouvez les rendez-vous planifiés, l’avancement de chaque intervention et les comptes rendus validés par {company.name}.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.interventions.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-center">
            <CalendarDays className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="font-medium text-navy">Aucune intervention à afficher</p>
            <p className="mt-1 text-sm text-muted-foreground">Vos interventions apparaîtront ici dès qu’elles seront enregistrées dans votre dossier.</p>
          </div> : data.interventions.map((intervention) => {
            const statusLabels: Record<string, string> = {
              planifiee: "Planifiée", confirmee: "Confirmée", en_route: "Technicien en route",
              en_cours: "En cours", en_attente: "En attente", terminee: "Terminée",
              annulee: "Annulée", reportee: "Reportée",
            };
            return <article key={intervention.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="font-semibold text-navy">{intervention.title}</p><p className="mt-1 text-xs text-muted-foreground">{intervention.reference} · {intervention.intervention_type}</p></div>
                <Badge variant={intervention.status === "terminee" ? "default" : "secondary"}>{statusLabels[intervention.status] ?? intervention.status.replaceAll("_", " ")}</Badge>
              </div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <p><span className="text-muted-foreground">Début prévu : </span>{dateTimeLabel(intervention.planned_start)}</p>
                <p><span className="text-muted-foreground">Fin prévue : </span>{dateTimeLabel(intervention.planned_end)}</p>
                {intervention.started_at && <p><span className="text-muted-foreground">Début réel : </span>{dateTimeLabel(intervention.started_at)}</p>}
                {intervention.completed_at && <p><span className="text-muted-foreground">Fin réelle : </span>{dateTimeLabel(intervention.completed_at)}</p>}
                <p><span className="text-muted-foreground">Site : </span>{[intervention.site_name, intervention.site_city].filter(Boolean).join(" — ") || "Non précisé"}</p>
                {intervention.equipment_name && <p><span className="text-muted-foreground">Équipement : </span>{intervention.equipment_name}</p>}
              </div>
              {intervention.reports.length > 0 && <div className="mt-4 space-y-3 border-t pt-4">
                <p className="text-sm font-semibold text-navy">Comptes rendus validés</p>
                {intervention.reports.map((report) => <div key={report.id} className="rounded-lg bg-muted/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-navy">{report.reference}</p><Badge variant="outline">Validé</Badge></div>
                  <p className="mt-1 text-xs text-muted-foreground">Visite du {dateLabel(report.visit_date)}{report.arrival_time ? ` · Arrivée ${report.arrival_time.slice(0, 5)}` : ""}{report.departure_time ? ` · Départ ${report.departure_time.slice(0, 5)}` : ""}</p>
                  <div className="mt-3 space-y-2 text-sm">
                    <div><p className="font-medium">Constat</p><p className="whitespace-pre-wrap text-muted-foreground">{report.findings}</p></div>
                    <div><p className="font-medium">Travaux réalisés</p><p className="whitespace-pre-wrap text-muted-foreground">{report.work_done}</p></div>
                    {report.recommendations && <div><p className="font-medium">Recommandations</p><p className="whitespace-pre-wrap text-muted-foreground">{report.recommendations}</p></div>}
                    {report.follow_up && <div><p className="font-medium">Suite à donner</p><p className="whitespace-pre-wrap text-muted-foreground">{report.follow_up}</p></div>}
                    {report.client_comment && <div><p className="font-medium">Commentaire client</p><p className="whitespace-pre-wrap text-muted-foreground">{report.client_comment}</p></div>}
                  </div>
                </div>)}
              </div>}
            </article>;
          })}
        </CardContent>
      </Card>}

      {!loading && !error && data && current === "mes-devis" && <Card>
        <CardHeader>
          <CardTitle className="text-navy">Mes devis</CardTitle>
          <p className="text-sm text-muted-foreground">Consultez les propositions commerciales qui vous ont été transmises par {company.name}.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.quotes.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-center">
            <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="font-medium text-navy">Aucun devis disponible</p>
            <p className="mt-1 text-sm text-muted-foreground">Les devis apparaîtront ici lorsqu’ils auront été transmis et associés à votre dossier client.</p>
          </div> : data.quotes.map((quote) => <article key={quote.id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-semibold text-navy">{quote.subject}</p><p className="mt-1 text-xs text-muted-foreground">{quote.reference}</p></div>
              <Badge variant={quote.status === "accepte" ? "default" : "secondary"}>{quoteStatusLabels[quote.status] ?? quote.status}</Badge>
            </div>
            {quote.description && <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{quote.description}</p>}
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-muted-foreground">Date du devis : </span>{dateLabel(quote.issue_date)}</p>
              <p><span className="text-muted-foreground">Valable jusqu’au : </span>{dateLabel(quote.valid_until)}</p>
              {quote.sent_at && <p><span className="text-muted-foreground">Transmis le : </span>{dateTimeLabel(quote.sent_at)}</p>}
              {quote.decided_at && <p><span className="text-muted-foreground">Décision enregistrée le : </span>{dateTimeLabel(quote.decided_at)}</p>}
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Désignation</th><th className="px-2 py-2 text-right font-medium">Qté</th><th className="px-2 py-2 text-right font-medium">Prix unitaire</th><th className="px-2 py-2 text-right font-medium">TVA</th><th className="py-2 pl-2 text-right font-medium">Total TTC</th></tr></thead>
                <tbody>
                  {quote.items.map((item) => <tr key={item.id} className="border-b last:border-0">
                    <td className="py-3 pr-3"><p className="font-medium">{item.description}</p>{item.discount_percent > 0 && <p className="text-xs text-muted-foreground">Remise : {item.discount_percent}%</p>}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{item.quantity} {item.unit}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{moneyLabel(item.unit_price, quote.currency)}</td>
                    <td className="px-2 py-3 text-right tabular-nums">{item.tax_rate === null ? "—" : `${item.tax_rate}%`}</td>
                    <td className="py-3 pl-2 text-right font-medium tabular-nums">{item.line_total_ttc == null ? <span className="text-muted-foreground">Non calculé</span> : moneyLabel(item.line_total_ttc, quote.currency)}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <div className="mt-4 ml-auto grid max-w-xs gap-1 border-t pt-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Total HT</span><span className="tabular-nums">{moneyLabel(quote.total_ht, quote.currency)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">TVA</span><span className="tabular-nums">{quote.total_tax == null ? "À calculer" : moneyLabel(quote.total_tax, quote.currency)}</span></div>
              <div className="flex justify-between border-t pt-2 text-base font-semibold text-navy"><span>Total TTC</span><span className="tabular-nums">{quote.total_ttc == null ? "Non calculé" : moneyLabel(quote.total_ttc, quote.currency)}</span></div>{quote.total_ttc == null && <p className="text-xs text-muted-foreground">Le montant TTC sera affiché lorsque les taux de taxe applicables auront été configurés et validés par l’entreprise.</p>}
            </div>
            {(quote.payment_terms || quote.delivery_terms) && <div className="mt-4 grid gap-3 border-t pt-3 text-sm sm:grid-cols-2">
              {quote.payment_terms && <div><p className="font-medium">Conditions de paiement</p><p className="mt-1 whitespace-pre-wrap text-muted-foreground">{quote.payment_terms}</p></div>}
              {quote.delivery_terms && <div><p className="font-medium">Conditions d’exécution</p><p className="mt-1 whitespace-pre-wrap text-muted-foreground">{quote.delivery_terms}</p></div>}
            </div>}
            {quote.status === "envoye" && <div className="mt-4 space-y-3 rounded-lg bg-muted/50 p-3">
              <p className="text-sm text-muted-foreground">Après vérification des prestations, des montants et des conditions, vous pouvez enregistrer votre décision depuis cet espace. Une décision enregistrée ne peut pas être annulée depuis le portail.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void respondToQuote(quote, "accepte")} disabled={respondingQuoteId !== null}>
                  <CheckCircle2 className="mr-2 h-4 w-4"/>{respondingQuoteId === quote.id ? "Enregistrement…" : "Accepter le devis"}
                </Button>
                <Button variant="outline" onClick={() => void respondToQuote(quote, "refuse")} disabled={respondingQuoteId !== null}>
                  <XCircle className="mr-2 h-4 w-4"/>Refuser le devis
                </Button>
              </div>
            </div>}
          </article>)}
        </CardContent>
      </Card>}

      {!loading && !error && data && current === "mes-contrats" && <Card>
        <CardHeader>
          <CardTitle className="text-navy">Mes contrats de maintenance</CardTitle>
          <p className="text-sm text-muted-foreground">Consultez vos contrats, les équipements couverts et le calendrier des visites associées.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.contracts.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-center">
            <CalendarDays className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="font-medium text-navy">Aucun contrat disponible</p>
            <p className="mt-1 text-sm text-muted-foreground">Les contrats apparaîtront ici lorsqu’ils seront activés et rattachés à votre dossier client.</p>
          </div> : data.contracts.map((contract) => <article key={contract.id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-semibold text-navy">{contract.reference}</p><p className="mt-1 text-xs text-muted-foreground">{frequencyLabels[contract.frequency] ?? contract.frequency}</p></div>
              <Badge variant={contract.status === "actif" ? "default" : "secondary"}>{contractStatusLabels[contract.status] ?? contract.status}</Badge>
            </div>
            {contract.description && <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{contract.description}</p>}
            {contract.service_scope && <div className="mt-3"><p className="text-sm font-medium">Prestations incluses</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{contract.service_scope}</p></div>}
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-muted-foreground">Début : </span>{dateLabel(contract.start_date)}</p>
              <p><span className="text-muted-foreground">Fin : </span>{dateLabel(contract.end_date)}</p>
              <p><span className="text-muted-foreground">Montant annuel : </span><span className="font-semibold">{moneyLabel(contract.annual_amount, contract.currency)}</span></p>
            </div>
            {contract.equipment.length > 0 && <div className="mt-4 border-t pt-3">
              <p className="text-sm font-semibold text-navy">Équipements couverts</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {contract.equipment.map((equipment) => <div key={equipment.id} className="rounded-lg bg-muted/40 p-3">
                  <p className="text-sm font-medium">{equipment.designation}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{equipment.asset_code} · {equipment.category}{equipment.brand ? ` · ${equipment.brand}` : ""}{equipment.model ? ` ${equipment.model}` : ""}</p>
                </div>)}
              </div>
            </div>}
            {contract.visits.length > 0 && <div className="mt-4 border-t pt-3">
              <p className="text-sm font-semibold text-navy">Visites de maintenance</p>
              <div className="mt-2 space-y-2">
                {contract.visits.map((visit) => <div key={visit.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
                  <div><p className="text-sm font-medium">{dateLabel(visit.scheduled_date)}</p>{visit.completed_at && <p className="text-xs text-muted-foreground">Terminée le {dateTimeLabel(visit.completed_at)}</p>}</div>
                  <Badge variant={visit.status === "realisee" ? "default" : "secondary"}>{visitStatusLabels[visit.status] ?? visit.status}</Badge>
                </div>)}
              </div>
            </div>}
          </article>)}
        </CardContent>
      </Card>}

      {!loading && !error && data && current === "mes-factures" && <Card>
        <CardHeader><CardTitle className="text-navy">Mes factures</CardTitle><p className="text-sm text-muted-foreground">Retrouvez ici les factures définitivement émises par {company.name}.</p></CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed p-6 text-center">
            <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="font-medium text-navy">Aucune facture définitive disponible</p>
            <p className="mt-1 text-sm text-muted-foreground">Les documents en brouillon restent réservés à l’équipe de {company.name}. Vos factures apparaîtront ici après leur émission officielle.</p>
          </div>
        </CardContent>
      </Card>}

      {!loading && !error && data && current === "nos-offres" && <section className="space-y-5">
        <div className="rounded-xl border bg-sky-50/70 p-4 text-sm text-slate-700">
          Découvrez les prestations proposées par {company.name}. Les modalités et le prix définitif sont confirmés après étude de votre besoin et établissement d’un devis lorsque nécessaire.
        </div>
        {data.offers.length === 0 ? <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Aucune offre n’est actuellement publiée. Contactez notre équipe pour présenter votre besoin.</CardContent></Card> : <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.offers.map((offer) => <Card key={offer.id} className={offer.is_featured ? "border-primary/40 shadow-sm" : ""}>
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2"><Badge variant="secondary">{offer.category}</Badge>{offer.is_featured && <Badge>À découvrir</Badge>}</div>
                <CardTitle className="text-lg text-navy">{offer.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{offer.short_description}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed">{offer.description}</p>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tarification</p>
                  <p className="mt-1 font-semibold text-navy">{offer.pricing_mode === "sur_devis" ? "Sur devis" : offer.pricing_mode === "a_partir_de" ? `À partir de ${moneyLabel(Number(offer.price_amount), offer.currency)}` : moneyLabel(Number(offer.price_amount), offer.currency)}{offer.price_unit ? ` / ${offer.price_unit}` : ""}</p>
                  {offer.duration_label && <p className="mt-1 text-xs text-muted-foreground">Durée indicative : {offer.duration_label}</p>}
                </div>
                <a href="/app/mes-demandes" className="inline-flex w-full items-center justify-center rounded-md bg-[#0B2545] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1D6FB8]">Demander des informations ou un devis</a>
              </CardContent>
            </Card>)}
          </div>
          <p className="text-xs text-muted-foreground">Les prix éventuellement affichés sont indicatifs. Le devis transmis par {company.name} précise les prestations, quantités, taxes applicables et conditions définitives.</p>
        </>}
      </section>}

      {!loading && !error && data && current === "mes-demandes" && <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <Card>
          <CardHeader><CardTitle className="text-navy">Nouvelle demande</CardTitle><p className="text-sm text-muted-foreground">Votre message sera transmis à l’équipe administrative de {company.name}.</p></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submitClientRequest}>
              <div><label className="mb-1 block text-sm font-medium" htmlFor="client-request-type">Type de demande</label><select id="client-request-type" className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={requestType} onChange={(event) => setRequestType(event.target.value)}><option value="depannage">Dépannage</option><option value="maintenance">Maintenance</option><option value="installation">Installation</option><option value="devis">Demande de devis</option><option value="information">Information</option><option value="autre">Autre</option></select></div>
              <div><label className="mb-1 block text-sm font-medium" htmlFor="client-request-urgency">Priorité</label><select id="client-request-urgency" className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={requestUrgency} onChange={(event) => setRequestUrgency(event.target.value)}><option value="normale">Normale</option><option value="urgente">Urgente</option><option value="activite_bloquee">Activité bloquée</option></select></div>
              <div><label className="mb-1 block text-sm font-medium" htmlFor="client-request-subject">Objet</label><input id="client-request-subject" className="w-full rounded-md border bg-background px-3 py-2 text-sm" maxLength={160} minLength={3} required value={requestSubject} onChange={(event) => setRequestSubject(event.target.value)} placeholder="Ex. : panne de chambre froide" /></div>
              <div><label className="mb-1 block text-sm font-medium" htmlFor="client-request-message">Description</label><textarea id="client-request-message" className="min-h-32 w-full rounded-md border bg-background px-3 py-2 text-sm" maxLength={4000} minLength={10} required value={requestMessage} onChange={(event) => setRequestMessage(event.target.value)} placeholder="Décrivez votre besoin, l’équipement concerné et les symptômes…" /></div>
              {requestFeedback && <p role="status" className="text-sm text-muted-foreground">{requestFeedback}</p>}
              <Button type="submit" disabled={sendingRequest}>{sendingRequest ? "Envoi…" : "Envoyer ma demande"}</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-navy">Historique de mes demandes</CardTitle><p className="text-sm text-muted-foreground">Les 50 demandes les plus récentes de votre compte.</p></CardHeader>
          <CardContent className="space-y-3">
            {data.requests.length === 0 ? <p className="text-sm text-muted-foreground">Vous n’avez pas encore envoyé de demande depuis votre espace client.</p> : data.requests.map((request) => <div key={request.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold text-navy">{request.subject}</p><Badge variant={request.status === "traitee" ? "default" : "secondary"}>{requestStatusLabels[request.status] ?? request.status}</Badge></div>
              <p className="mt-1 text-xs text-muted-foreground">{request.request_type} · {dateLabel(request.created_at)} · Priorité : {request.urgency === "activite_bloquee" ? "Activité bloquée" : request.urgency === "urgente" ? "Urgente" : "Normale"}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm">{request.message}</p>
            </div>)}
          </CardContent>
        </Card>
      </div>}

      {!loading && !error && data && current === "mon-profil" && <Card>
        <CardHeader><CardTitle className="text-navy">Coordonnées de votre dossier</CardTitle><p className="text-sm text-muted-foreground">Ces informations proviennent de votre fiche client officielle. Pour les modifier, contactez l’équipe de {company.name}.</p></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs text-muted-foreground">Nom du client</p><p className="font-medium">{data.client.display_name}</p></div>
          <div><p className="text-xs text-muted-foreground">Contact</p><p className="font-medium">{data.client.contact_name || [data.profile.prenom, data.profile.nom].filter(Boolean).join(" ") || "Non renseigné"}</p></div>
          <div><p className="text-xs text-muted-foreground">E-mail</p><p className="font-medium">{data.client.email || "Non renseigné"}</p></div>
          <div><p className="text-xs text-muted-foreground">Téléphone</p><p className="font-medium">{data.client.phone || data.profile.telephone || "Non renseigné"}</p></div>
          <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Adresse de facturation</p><p className="font-medium">{[data.client.billing_address, data.client.billing_postal_code, data.client.billing_city].filter(Boolean).join(", ") || "Non renseignée"}</p></div>
        </CardContent>
      </Card>}

      {!loading && !error && data && !["mon-tableau-de-bord", "mes-appareils", "suivi-travaux", "mes-devis", "mes-factures", "mes-contrats", "mes-demandes", "mon-profil"].includes(current) && <Card>
        <CardContent className="p-6"><div className="flex items-start gap-3"><CalendarDays className="mt-0.5 h-5 w-5 text-primary" /><div><p className="font-semibold text-navy">{titles[current]}</p><p className="mt-1 text-sm text-muted-foreground">Cette rubrique sera activée après connexion de ses données et actions au système métier. Aucune information fictive ni décision locale n’est affichée ici.</p></div></div></CardContent>
      </Card>}
    </div>
  );
}
