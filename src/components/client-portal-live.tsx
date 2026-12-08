import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Building2, CalendarDays, Cpu, RefreshCw, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ClientPage =
  | "mon-tableau-de-bord" | "mes-appareils" | "suivi-travaux" | "mes-devis"
  | "mes-factures" | "mes-contrats" | "nos-offres" | "mes-demandes" | "mon-profil";

type PortalData = {
  profile: { prenom: string | null; nom: string | null; telephone: string | null; actif: boolean; client_id: string | null };
  client: {
    id: string; display_name: string; legal_name: string | null; contact_name: string | null;
    email: string | null; phone: string; billing_address: string | null;
    billing_postal_code: string | null; billing_city: string | null; status: string;
  };
  sites: Array<{ id: string; name: string; address: string; postal_code: string | null; city: string; contact_name: string | null; contact_phone: string | null; status: string }>;
  equipments: Array<{
    id: string; asset_code: string; category: string; designation: string; brand: string | null;
    model: string | null; serial_number: string | null; capacity_kw: number | null;
    installation_date: string | null; status: string; site_id: string | null;
  }>;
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
  ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(value))
  : "Non renseignée";

export function ClientPortalLivePage({ page }: { page: string }) {
  const current = (page in titles ? page : "mon-tableau-de-bord") as ClientPage;
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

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
        if (!profile || !profile.actif) throw new Error("Votre profil est inactif. Contactez Wanda Froid.");
        if (!profile.client_id) throw new Error("Votre compte n’est pas encore rattaché à une fiche client. Contactez Wanda Froid pour finaliser son activation.");

        const [clientResult, sitesResult, equipmentResult] = await Promise.all([
          supabase.from("clients")
            .select("id,display_name,legal_name,contact_name,email,phone,billing_address,billing_postal_code,billing_city,status")
            .eq("id", profile.client_id).maybeSingle(),
          supabase.from("client_sites")
            .select("id,name,address,postal_code,city,contact_name,contact_phone,status")
            .eq("client_id", profile.client_id).order("name"),
          supabase.from("equipments")
            .select("id,asset_code,category,designation,brand,model,serial_number,capacity_kw,installation_date,status,site_id")
            .eq("client_id", profile.client_id).order("designation"),
        ]);
        if (clientResult.error) throw clientResult.error;
        if (sitesResult.error) throw sitesResult.error;
        if (equipmentResult.error) throw equipmentResult.error;
        if (!clientResult.data) throw new Error("La fiche client associée à votre compte est introuvable.");

        if (!cancelled) setData({
          profile,
          client: clientResult.data,
          sites: sitesResult.data ?? [],
          equipments: equipmentResult.data ?? [],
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

  const siteById = useMemo(() => new Map((data?.sites ?? []).map((site) => [site.id, site])), [data?.sites]);
  const displayName = data?.client.display_name ?? [data?.profile.prenom, data?.profile.nom].filter(Boolean).join(" ") ?? "Client";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-[#0B2545] to-[#1D6FB8] p-5 text-white sm:p-7">
        <div className="flex items-center gap-3 text-sm text-sky-100">
          <img src="/logo-wanda-froid.svg" alt="Wanda Froid" className="h-11 w-auto rounded bg-white p-1 object-contain" />
          <span className="opacity-60">/</span> ESPACE CLIENT
        </div>
        <p className="mt-4 text-sm text-sky-100">Bienvenue dans votre espace sécurisé,</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{displayName}</h1>
        <p className="mt-2 max-w-2xl text-sm text-sky-100">Consultez les informations réellement enregistrées dans votre dossier Wanda Froid.</p>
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

      {!loading && !error && data && current === "mon-profil" && <Card>
        <CardHeader><CardTitle className="text-navy">Coordonnées de votre dossier</CardTitle><p className="text-sm text-muted-foreground">Ces informations proviennent de votre fiche client officielle. Pour les modifier, contactez l’équipe Wanda Froid.</p></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs text-muted-foreground">Nom du client</p><p className="font-medium">{data.client.display_name}</p></div>
          <div><p className="text-xs text-muted-foreground">Contact</p><p className="font-medium">{data.client.contact_name || [data.profile.prenom, data.profile.nom].filter(Boolean).join(" ") || "Non renseigné"}</p></div>
          <div><p className="text-xs text-muted-foreground">E-mail</p><p className="font-medium">{data.client.email || "Non renseigné"}</p></div>
          <div><p className="text-xs text-muted-foreground">Téléphone</p><p className="font-medium">{data.client.phone || data.profile.telephone || "Non renseigné"}</p></div>
          <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Adresse de facturation</p><p className="font-medium">{[data.client.billing_address, data.client.billing_postal_code, data.client.billing_city].filter(Boolean).join(", ") || "Non renseignée"}</p></div>
        </CardContent>
      </Card>}

      {!loading && !error && data && !["mon-tableau-de-bord", "mes-appareils", "mon-profil"].includes(current) && <Card>
        <CardContent className="p-6"><div className="flex items-start gap-3"><CalendarDays className="mt-0.5 h-5 w-5 text-primary" /><div><p className="font-semibold text-navy">{titles[current]}</p><p className="mt-1 text-sm text-muted-foreground">Cette rubrique sera activée après connexion de ses données et actions au système métier. Aucune information fictive ni décision locale n’est affichée ici.</p></div></div></CardContent>
      </Card>}
    </div>
  );
}
