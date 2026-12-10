import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, Building2, CheckCircle2, Clock3, CreditCard, FileText, Landmark, Loader2, Mail, Save, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CompanyTaxRatesSettings } from "@/components/company-tax-rates-settings";

type Settings = {
  company_name: string; country: string; country_code: string; activity_code: string; siren: string; siret: string; registration_number_label: string; registration_number: string; vat_number: string;
  registered_address: string; postal_code: string; city: string; legal_form: string; share_capital: string;
  registration_details: string; tax_regime: string; vat_status: string; vat_rate_default: string;
  contact_phone: string; contact_email: string; website: string; public_tagline: string; public_description: string; public_logo_url: string; brand_primary: string; brand_accent: string; brand_background: string; bank_name: string; iban: string; bic: string;
  payment_terms: string; legal_mentions: string; timezone: string; currency: string;
  fiscal_information_confirmed: boolean;
};

const emptySettings: Settings = {
  company_name: "", country: "", country_code: "", activity_code: "", siren: "",
  siret: "", registration_number_label: "", registration_number: "", vat_number: "", registered_address: "", postal_code: "", city: "",
  legal_form: "", share_capital: "", registration_details: "", tax_regime: "", vat_status: "a_confirmer",
  vat_rate_default: "", contact_phone: "", contact_email: "", website: "", public_tagline: "", public_description: "", public_logo_url: "", brand_primary: "#174A6E", brand_accent: "#20A4A8", brand_background: "#F1F6F8", bank_name: "", iban: "", bic: "",
  payment_terms: "", legal_mentions: "", timezone: "UTC", currency: "",
  fiscal_information_confirmed: false,
};

type AuditEntry = { id: number; action: string; created_at: string; details: { changed_fields?: string[]; sensitive_bank_details_changed?: boolean } };

function FormField({ label, name, value, onChange, placeholder, type = "text", help, required = false }: {
  label: string; name: keyof Settings; value: string; onChange: (name: keyof Settings, value: string) => void;
  placeholder?: string; type?: string; help?: string; required?: boolean;
}) {
  return <div className="space-y-1.5">
    <Label htmlFor={name}>{label}{required && <span className="text-destructive"> *</span>}</Label>
    <Input id={name} name={name} type={type} value={value} placeholder={placeholder ?? "À renseigner"} onChange={(e) => onChange(name, e.target.value)} />
    {help && <p className="text-xs text-muted-foreground">{help}</p>}
  </div>;
}

function Section({ icon: Icon, title, description, children }: { icon: typeof Building2; title: string; description: string; children: ReactNode }) {
  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Icon className="h-5 w-5 text-primary" />{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
    <CardContent>{children}</CardContent>
  </Card>;
}

export function AdminSettingsPage() {
  const [form, setForm] = useState<Settings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [history, setHistory] = useState<AuditEntry[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const db = supabase as any;
    const [{ data, error: settingsError }, { data: bankData, error: bankError }, { data: publicProfileRows, error: publicProfileError }, { data: auditData }] = await Promise.all([
      db.from("company_settings").select("id,company_name,country,country_code,registration_number_label,registration_number,activity_code,siren,siret,vat_number,registered_address,postal_code,city,legal_form,share_capital,registration_details,tax_regime,vat_status,vat_rate_default,contact_phone,contact_email,website,payment_terms,legal_mentions,timezone,currency,profile_completed,fiscal_information_confirmed,updated_at").eq("id", 1).maybeSingle(),
      db.rpc("get_company_bank_details"),
      db.rpc("get_public_company_profile"),
      db.from("audit_log").select("id,action,created_at,details").eq("table_name", "company_settings").order("created_at", { ascending: false }).limit(10),
    ]);
    if (settingsError || bankError || publicProfileError) {
      setError("Impossible de charger les paramètres. Vérifiez votre connexion et vos droits administrateur.");
    } else if (data) {
      const publicProfile = Array.isArray(publicProfileRows) ? (publicProfileRows[0] ?? {}) : (publicProfileRows ?? {});
      const combined = { ...data, ...publicProfile, ...(bankData ?? {}) };
      setForm({
        ...emptySettings,
        ...Object.fromEntries(Object.entries(combined).map(([key, value]) => [key, value == null ? "" : String(value)])),
        fiscal_information_confirmed: Boolean(data.fiscal_information_confirmed),
        vat_rate_default: data.vat_rate_default == null ? "" : String(data.vat_rate_default),
      } as Settings);
      setSavedAt(data.updated_at ?? null);
    }
    setHistory((auditData ?? []) as AuditEntry[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = (name: keyof Settings, value: string | boolean) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const isFrenchCompany = (form.country_code.trim().toUpperCase() || (form.country.trim().toLowerCase() === "france" ? "FR" : "")) === "FR";
  const hasRegistrationIdentity = isFrenchCompany
    ? Boolean(form.siren.trim() && form.siret.trim())
    : Boolean(form.registration_number_label.trim() && form.registration_number.trim());
  const profileComplete = Boolean(form.company_name.trim() && form.country.trim() && form.registered_address.trim() && form.postal_code.trim()
    && form.city.trim() && form.legal_form.trim() && hasRegistrationIdentity);
  const fiscalReady = Boolean(profileComplete && form.tax_regime.trim() && form.vat_status !== "a_confirmer" && form.fiscal_information_confirmed);

  async function save() {
    setSaving(true);
    setError("");
    try {
      new Intl.DateTimeFormat("en", { timeZone: form.timezone.trim() || "UTC" }).format(new Date());
    } catch {
      setError("Le fuseau horaire doit être un identifiant IANA valide, par exemple Europe/Paris ou Africa/Douala.");
      setSaving(false);
      return;
    }
    if (form.public_logo_url && !/^https:\/\//i.test(form.public_logo_url)) {
      setError("Le logo public doit utiliser une adresse HTTPS.");
      setSaving(false);
      return;
    }
    const validHex = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value);
    if (![form.brand_primary, form.brand_accent, form.brand_background].every(validHex)) {
      setError("Les couleurs doivent être au format hexadécimal #RRGGBB.");
      setSaving(false);
      return;
    }
    if (form.country_code.trim() && !/^[A-Z]{2}$/.test(form.country_code.trim())) {
      setError("Le code pays doit contenir exactement deux lettres ISO majuscules (ex. FR, CM).");
      setSaving(false);
      return;
    }
    if (form.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact_email)) {
      setError("L’adresse e-mail de l’entreprise n’est pas valide.");
      setSaving(false);
      return;
    }
    if (!/^[A-Z]{3}$/.test(form.currency.trim().toUpperCase())) {
      setError("La devise doit être un code ISO 4217 à trois lettres (ex. EUR, XAF, USD).");
      setSaving(false);
      return;
    }
    if (form.vat_rate_default && (!Number.isFinite(Number(form.vat_rate_default)) || Number(form.vat_rate_default) < 0 || Number(form.vat_rate_default) > 100)) {
      setError("Le taux de TVA doit être compris entre 0 et 100.");
      setSaving(false);
      return;
    }
    if (form.fiscal_information_confirmed && (!profileComplete || form.vat_status === "a_confirmer" || !form.tax_regime.trim())) {
      setError("Complétez d’abord l’identité officielle et le siège de l’entreprise, puis renseignez le régime fiscal et la situation TVA avant de confirmer.");
      setSaving(false);
      return;
    }

    const countryCode = form.country_code.trim().toUpperCase() || (form.country.trim().toLocaleLowerCase("fr-FR") === "france" ? "FR" : "");
    const payload = {
      ...form,
      country_code: countryCode,
      currency: form.currency.trim().toUpperCase(),
      vat_rate_default: form.vat_rate_default.trim() ? Number(form.vat_rate_default) : null,
      profile_completed: profileComplete,
      fiscal_information_confirmed: fiscalReady,
    };
    const { error: saveError } = await (supabase as any).from("company_settings").update(payload).eq("id", 1);
    if (saveError) {
      setError(saveError.message?.includes("row-level security")
        ? "Enregistrement refusé : seuls les administrateurs actifs peuvent modifier ces informations."
        : "L’enregistrement a échoué. Vérifiez les champs et réessayez.");
    } else {
      setSavedAt(new Date().toISOString());
      await load();
    }
    setSaving(false);
  }

  if (loading) return <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Chargement des paramètres de l’entreprise…</div>;

  const missing = [
    ["Pays", form.country], [isFrenchCompany ? "SIREN" : "Identifiant d’immatriculation", hasRegistrationIdentity ? "ok" : ""],
    ["Adresse officielle", form.registered_address], ["Code postal", form.postal_code], ["Ville", form.city],
    ["Forme juridique", form.legal_form], ["Régime fiscal confirmé", fiscalReady ? "ok" : ""],
    ["Téléphone", form.contact_phone], ["E-mail", form.contact_email],
  ].filter(([, value]) => !value).length;

  return <div className="mx-auto max-w-5xl space-y-5">
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Building2 className="h-4 w-4" />Administration · Configuration officielle</p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-3xl font-bold text-navy">Paramètres généraux de l’entreprise</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Ces informations alimentent les documents et la vitrine. Seuls les administrateurs peuvent les modifier ; seules les données explicitement publiques sont affichées aux visiteurs.</p></div>
        <Badge variant={profileComplete && fiscalReady ? "default" : "secondary"}>{profileComplete && fiscalReady ? "Configuration confirmée" : "Configuration à compléter"}</Badge>
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-3">
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Identité et siège</p><p className="mt-1 text-2xl font-bold text-navy">{profileComplete ? "Complétés" : "À compléter"}</p><p className="text-xs text-muted-foreground">Adresse et statut juridique</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Fiscalité et TVA</p><p className="mt-1 text-2xl font-bold text-navy">{fiscalReady ? "Confirmées" : "À confirmer"}</p><p className="text-xs text-muted-foreground">Validation explicite de l’administrateur</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Informations manquantes</p><p className="mt-1 text-2xl font-bold text-navy">{missing}</p><p className="text-xs text-muted-foreground">Éléments du dossier entreprise</p></CardContent></Card>
    </div>

    {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
    <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
      <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4" />Données officielles : aucune valeur inventée</p>
      <p className="mt-1">Les champs non connus restent vides. La confirmation fiscale est une action volontaire et ne remplace pas la vérification des justificatifs officiels.</p>
    </div>

    <Section icon={Building2} title="Identité et adresse officielle" description="Dénomination, activité et adresse complète du siège social.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Dénomination sociale" name="company_name" value={form.company_name} onChange={update} required />
        <FormField label="Pays d’immatriculation" name="country" value={form.country} onChange={(name, value) => { update(name, value); if (value.trim().toLocaleLowerCase("fr-FR") === "france" && !form.country_code.trim()) update("country_code", "FR"); }} required />
        <FormField label="Code pays ISO (2 lettres)" name="country_code" value={form.country_code} onChange={(name, value) => update(name, value.toUpperCase())} placeholder="Ex. FR, CM, BE" help="Utilisé pour appliquer les contrôles d’identité propres au pays." required />
        <FormField label="Adresse officielle du siège" name="registered_address" value={form.registered_address} onChange={update} required />
        <FormField label="Code postal" name="postal_code" value={form.postal_code} onChange={update} required />
        <FormField label="Ville" name="city" value={form.city} onChange={update} required />
        <FormField label={isFrenchCompany ? "Code NAF / APE" : "Code d’activité / secteur"} name="activity_code" value={form.activity_code} onChange={update} />
        {isFrenchCompany ? <>
          <FormField label="SIREN" name="siren" value={form.siren} onChange={update} required />
          <FormField label="SIRET" name="siret" value={form.siret} onChange={update} required />
        </> : <>
          <FormField label="Type d’identifiant d’immatriculation" name="registration_number_label" value={form.registration_number_label} onChange={update} placeholder="Ex. RCCM, registre du commerce" required />
          <FormField label="Numéro d’immatriculation" name="registration_number" value={form.registration_number} onChange={update} required />
        </>}
      </div>
    </Section>

    <Section icon={FileText} title="Informations juridiques" description="À compléter à partir des documents d’immatriculation de l’entreprise.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Forme juridique" name="legal_form" value={form.legal_form} onChange={update} placeholder="Ex. SAS, SARL, entreprise individuelle…" required />
        <FormField label="Capital social" name="share_capital" value={form.share_capital} onChange={update} placeholder="Montant et devise, si applicable" />
        <FormField label="Autres informations d’immatriculation (si applicable)" name="registration_details" value={form.registration_details} onChange={update} />
      </div>
      <div className="mt-4 space-y-1.5"><Label htmlFor="legal_mentions">Mentions légales complémentaires</Label><Textarea id="legal_mentions" rows={4} value={form.legal_mentions} onChange={(e) => update("legal_mentions", e.target.value)} placeholder="Mentions obligatoires applicables, autorisations, assurances, médiation…" /></div>
    </Section>

    <Section icon={FileText} title="Fiscalité et taxes" description="Ne confirmez cette section qu’après vérification du régime applicable à votre entreprise.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Identifiant TVA / fiscal (si applicable)" name="vat_number" value={form.vat_number} onChange={update} />
        <FormField label="Régime fiscal / régime de TVA" name="tax_regime" value={form.tax_regime} onChange={update} placeholder="À confirmer selon justificatif" />
        <div className="space-y-1.5"><Label htmlFor="vat_status">Situation au regard de la TVA / taxe</Label>
          <select id="vat_status" value={form.vat_status} onChange={(e) => update("vat_status", e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="a_confirmer">À confirmer</option><option value="assujetti">Assujetti à la TVA / taxe</option><option value="franchise">Non redevable / franchise (selon le pays)</option><option value="exonere">Exonéré</option><option value="autre">Autre régime</option>
          </select>
        </div>
        <FormField label="Ancien taux de référence (%)" name="vat_rate_default" value={form.vat_rate_default} onChange={update} type="number" placeholder="À définir" help="Compatibilité historique. Utilisez le barème de taxes ci-dessous pour les nouveaux devis." />
      </div>
      <label className="mt-4 flex items-start gap-3 rounded-lg border p-3 text-sm">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={form.fiscal_information_confirmed} onChange={(e) => update("fiscal_information_confirmed", e.target.checked)} disabled={!profileComplete || !form.tax_regime.trim() || form.vat_status === "a_confirmer"} />
        <span><strong>Je confirme avoir vérifié les informations fiscales et le régime de TVA.</strong><span className="mt-1 block text-xs text-muted-foreground">Cette confirmation sera enregistrée et auditée. Elle ne doit être cochée qu’après contrôle des justificatifs.</span></span>
      </label>
      {!fiscalReady && <p className="mt-2 text-xs text-amber-700">L’émission des factures définitives doit rester désactivée tant que cette section n’est pas complétée et confirmée.</p>}
    </Section>

    <CompanyTaxRatesSettings />

    <Section icon={Mail} title="Coordonnées et contacts" description="Coordonnées affichées sur les documents et utilisées pour les échanges avec les clients.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Téléphone professionnel" name="contact_phone" value={form.contact_phone} onChange={update} type="tel" />
        <FormField label="E-mail professionnel" name="contact_email" value={form.contact_email} onChange={update} type="email" />
        <FormField label="Site internet" name="website" value={form.website} onChange={update} type="url" />
      </div>
    </Section>

    <Section icon={Building2} title="Identité publique et apparence du site" description="Ces informations sont visibles par les visiteurs du site vitrine. N’y inscrivez aucune donnée confidentielle.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Accroche du site" name="public_tagline" value={form.public_tagline} onChange={update} placeholder="Ex. Le froid et la climatisation au service de vos besoins" />
        <FormField label="Adresse HTTPS du logo" name="public_logo_url" value={form.public_logo_url} onChange={update} type="url" help="Laissez vide pour afficher le nom de l’entreprise sans logo. Utilisez une URL HTTPS publique." />
        <FormField label="Couleur principale" name="brand_primary" value={form.brand_primary} onChange={update} type="color" />
        <FormField label="Couleur d’accentuation" name="brand_accent" value={form.brand_accent} onChange={update} type="color" />
        <FormField label="Couleur de fond" name="brand_background" value={form.brand_background} onChange={update} type="color" />
      </div>
      <div className="mt-4 space-y-1.5"><Label htmlFor="public_description">Présentation publique de l’entreprise</Label><Textarea id="public_description" rows={4} value={form.public_description} onChange={(e) => update("public_description", e.target.value)} placeholder="Texte de présentation affiché sur le site vitrine" /></div>
      <p className="mt-3 text-xs text-muted-foreground">Les couleurs sont vérifiées avant enregistrement. Les données fiscales, bancaires et les notes internes ne sont jamais exposées par le service public du site.</p>
    </Section>

    <Section icon={Landmark} title="Coordonnées bancaires et règlement" description="Informations facultatives, à renseigner uniquement si elles doivent figurer sur les documents.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Banque" name="bank_name" value={form.bank_name} onChange={update} />
        <FormField label="IBAN" name="iban" value={form.iban} onChange={update} />
        <FormField label="BIC / SWIFT" name="bic" value={form.bic} onChange={update} />
        <FormField label="Conditions de règlement" name="payment_terms" value={form.payment_terms} onChange={update} placeholder="À définir selon les conditions validées" />
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground"><CreditCard className="h-4 w-4 shrink-0" />Les coordonnées bancaires sont accessibles uniquement aux administrateurs et ne sont jamais recopiées dans le journal d’audit.</p>
    </Section>

    <Section icon={Clock3} title="Paramètres régionaux" description="Valeurs utilisées pour l’affichage et les dates métier.">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Fuseau horaire" name="timezone" value={form.timezone} onChange={update} help="Choisissez le fuseau horaire utilisé par votre entreprise (ex. Europe/Paris, Africa/Douala)." />
        <FormField label="Devise (code ISO 4217)" name="currency" value={form.currency} onChange={update} />
      </div>
    </Section>

    <div className="flex flex-col-reverse justify-between gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
      <div className="text-xs text-muted-foreground">{savedAt ? <>Dernière sauvegarde : {new Date(savedAt).toLocaleString("fr-FR", { timeZone: form.timezone || "UTC" })}</> : "Les paramètres seront enregistrés dans la base de données."}</div>
      <Button onClick={() => void save()} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? "Enregistrement…" : "Enregistrer les paramètres"}</Button>
    </div>

    <Section icon={Clock3} title="Historique des modifications" description="Journal des modifications de configuration. Les valeurs bancaires ne sont jamais exposées dans cet historique.">
      {history.length === 0 ? <p className="text-sm text-muted-foreground">Aucune modification enregistrée pour le moment.</p> : <div className="space-y-3">
        {history.map((entry) => <div key={entry.id} className="flex flex-col gap-1 border-b pb-3 last:border-0 sm:flex-row sm:items-start sm:justify-between">
          <div><p className="text-sm font-medium">{entry.action === "INSERT" ? "Initialisation" : "Paramètres modifiés"}</p>
            <p className="text-xs text-muted-foreground">{(entry.details?.changed_fields ?? []).join(", ") || "Configuration entreprise"}{entry.details?.sensitive_bank_details_changed ? " · coordonnées bancaires modifiées" : ""}</p></div>
          <span className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString("fr-FR", { timeZone: form.timezone || "UTC" })}</span>
        </div>)}
      </div>}
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="h-4 w-4" />Journal conservé dans Supabase, lecture réservée aux administrateurs.</p>
    </Section>
  </div>;
}
