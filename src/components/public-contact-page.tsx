import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2, Clock3, House, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";


type FormValues = {
  clientType: "professionnel" | "particulier";
  contactName: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  equipment: string;
  installationAddress: string;
  equipmentBrand: string;
  equipmentModel: string;
  symptoms: string;
  preferredTiming: string;
  requestType: "devis" | "depannage" | "installation" | "maintenance" | "autre";
  urgency: "normale" | "urgente" | "activite_bloquee";
  message: string;
  consent: boolean;
  website: string;
};

const initialValues: FormValues = {
  clientType: "professionnel", contactName: "", email: "", phone: "", company: "",
  city: "", equipment: "", installationAddress: "", equipmentBrand: "", equipmentModel: "", symptoms: "", preferredTiming: "", requestType: "devis", urgency: "normale",
  message: "", consent: false, website: "",
};

const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#172B40] outline-none transition placeholder:text-slate-400 focus:border-[var(--company-accent,#20A4A8)] focus:ring-4 focus:ring-cyan-100 disabled:cursor-not-allowed disabled:bg-slate-100";
const labelClass = "block text-sm font-semibold text-[var(--company-primary,#174A6E)]";

export function PublicContactPage() {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    if (values.message.trim().length < 10) {
      toast.error("Décrivez votre besoin en au moins 10 caractères.");
      return;
    }
    setSubmitted(false);
    setSending(true);
    try {
      const { error } = await supabase.functions.invoke("public-intake", {
        body: {
          clientType: values.clientType,
          contactName: values.contactName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          company: values.clientType === "professionnel" ? values.company.trim() : "",
          city: values.city.trim(),
          equipment: values.equipment.trim(),
          requestType: values.requestType,
          urgency: values.urgency,
          message: values.message.trim(),
          installationAddress: values.installationAddress.trim(),
          equipmentBrand: values.equipmentBrand.trim(),
          equipmentModel: values.equipmentModel.trim(),
          symptoms: values.symptoms.trim(),
          preferredTiming: values.preferredTiming.trim(),
          consent: values.consent,
          website: values.website,
        },
      });
      if (error) {
        toast.error("Le serveur n’a pas confirmé la réception de votre demande. Vérifiez votre connexion et réessayez plus tard.");
        return;
      }
      toast.success("Votre demande a bien été transmise à l’entreprise.");
      setValues(initialValues);
      setSubmitted(true);
    } catch {
      toast.error("Une erreur de connexion empêche l'envoi. Vérifiez votre connexion puis réessayez.");
    } finally {
      setSending(false);
    }
  }

  const locked = sending;
  return (
    <section className="bg-white px-5 py-16 sm:px-8">
      <div className="mx-auto grid max-w-7xl items-start gap-10 lg:grid-cols-[.8fr_1.2fr]">
        <aside>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[var(--company-accent,#20A4A8)]">Votre demande</p>
          <h2 className="mt-3 text-3xl font-bold text-[var(--company-primary,#174A6E)]">Un formulaire adapté à votre situation.</h2>
          <p className="mt-5 leading-8 text-slate-600">Indiquez votre profil, le type d'intervention souhaité, la ville et les caractéristiques de l'équipement. Ces informations aideront l'équipe à qualifier votre demande.</p>
          <p className="mt-3 rounded-xl border border-cyan-100 bg-[var(--company-background,#F1F6F8)]/70 p-4 text-sm leading-6 text-[var(--company-primary,#174A6E)]">Préparez si possible le type d'équipement, sa marque et les symptômes observés. Vous pouvez laisser vides les informations facultatives si vous ne les connaissez pas.</p>
          <div className="mt-8 grid gap-4">
            <div className="flex gap-4 rounded-2xl bg-[var(--company-background,#F1F6F8)] p-5"><Building2 className="shrink-0 text-[var(--company-accent,#20A4A8)]" size={24}/><div><h3 className="font-bold text-[var(--company-primary,#174A6E)]">Professionnels</h3><p className="mt-1 text-sm leading-6 text-slate-600">Précisez votre entreprise, votre activité et les contraintes d'exploitation.</p></div></div>
            <div className="flex gap-4 rounded-2xl bg-[var(--company-background,#F1F6F8)] p-5"><House className="shrink-0 text-[var(--company-accent,#20A4A8)]" size={24}/><div><h3 className="font-bold text-[var(--company-primary,#174A6E)]">Particuliers</h3><p className="mt-1 text-sm leading-6 text-slate-600">Indiquez le type de logement et l'équipement concerné.</p></div></div>
            <div className="flex gap-4 rounded-2xl bg-[var(--company-background,#F1F6F8)] p-5"><Clock3 className="shrink-0 text-[var(--company-accent,#20A4A8)]" size={24}/><div><h3 className="font-bold text-[var(--company-primary,#174A6E)]">Panne urgente</h3><p className="mt-1 text-sm leading-6 text-slate-600">Signalez si la panne bloque votre activité ou votre confort.</p></div></div>
          </div>
          <img src="https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1000&q=85" alt="Technicien préparant une intervention technique" loading="lazy" decoding="async" className="mt-8 h-56 w-full rounded-2xl object-cover"/>
          <Link to="/connexion" className="mt-6 inline-flex items-center gap-2 rounded-sm text-sm font-bold text-[var(--company-accent,#20A4A8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-accent,#20A4A8)] focus-visible:ring-offset-2">Déjà client ? Accéder à votre espace <ArrowRight size={16}/></Link>
        </aside>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-9">
          <div className="mb-7 border-b border-slate-100 pb-5">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[var(--company-accent,#20A4A8)]">Prise de contact</p>
            <h3 className="mt-2 text-2xl font-bold text-[var(--company-primary,#174A6E)]">Décrivez votre besoin</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Les champs marqués d’un astérisque (*) sont obligatoires. Les autres sont facultatifs.</p>
          </div>

          {submitted && <div role="status" aria-live="polite" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900"><strong>Demande transmise.</strong><br/>Votre demande a été reçue par l’entreprise. Cet accusé de réception ne vaut pas confirmation d’un rendez-vous ou d’un délai d’intervention.</div>}

          <form onSubmit={handleSubmit} aria-label="Formulaire de demande de devis ou d'intervention" className="space-y-6">
            <fieldset disabled={locked} className="space-y-5">
              <section aria-labelledby="contact-profile-heading" className="space-y-4">
              <div>
                <h4 id="contact-profile-heading" className="text-base font-bold text-[var(--company-primary,#174A6E)]">1. Votre profil et vos coordonnées</h4>
                <p className="mt-1 text-xs leading-5 text-slate-500">Pour savoir qui contacter et où se situe votre installation.</p>
              </div>
              <div>
                <span className={labelClass}>Vous êtes *</span>
                <div role="group" aria-label="Type de client" className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => set("clientType", "professionnel")} aria-pressed={values.clientType === "professionnel"} className={"rounded-xl border px-4 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-accent,#20A4A8)] focus-visible:ring-offset-2 " + (values.clientType === "professionnel" ? "border-[var(--company-accent,#20A4A8)] bg-[var(--company-background,#F1F6F8)] text-[var(--company-accent,#20A4A8)]" : "border-slate-200 bg-white text-slate-600")}>Professionnel</button>
                  <button type="button" onClick={() => set("clientType", "particulier")} aria-pressed={values.clientType === "particulier"} className={"rounded-xl border px-4 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-accent,#20A4A8)] focus-visible:ring-offset-2 " + (values.clientType === "particulier" ? "border-[var(--company-accent,#20A4A8)] bg-[var(--company-background,#F1F6F8)] text-[var(--company-accent,#20A4A8)]" : "border-slate-200 bg-white text-slate-600")}>Particulier</button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Nom et prénom *
                  <input className={inputClass} autoComplete="name" required maxLength={120} value={values.contactName} onChange={(e) => set("contactName", e.target.value)} placeholder="Votre nom complet"/>
                </label>
                <label className={labelClass}>Téléphone *
                  <input className={inputClass} type="tel" autoComplete="tel" inputMode="tel" pattern="[0-9+(). -]{6,40}" title="Saisissez un numéro de téléphone valide avec au moins 6 chiffres." required maxLength={40} value={values.phone} onChange={(e) => set("phone", e.target.value)} placeholder="Indicatif pays + numéro"/>
                </label>
                <label className={labelClass}>Adresse e-mail
                  <input className={inputClass} type="email" autoComplete="email" maxLength={254} value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="nom@exemple.com"/>
                </label>
                <label className={labelClass}>Ville *
                  <input className={inputClass} autoComplete="address-level2" required maxLength={120} value={values.city} onChange={(e) => set("city", e.target.value)} placeholder="Ville de l'installation"/>
                </label>
              </div>

              {values.clientType === "professionnel" && <label className={labelClass}>Entreprise / établissement
                <input className={inputClass} autoComplete="organization" maxLength={160} value={values.company} onChange={(e) => set("company", e.target.value)} placeholder="Nom de votre entreprise"/>
              </label>}

              </section>

              <section aria-labelledby="contact-request-heading" className="space-y-4 border-t border-slate-100 pt-5">
              <div>
                <h4 id="contact-request-heading" className="text-base font-bold text-[var(--company-primary,#174A6E)]">2. Votre demande</h4>
                <p className="mt-1 text-xs leading-5 text-slate-500">Choisissez le motif et indiquez les éléments utiles à l’étude.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Nature de la demande *
                  <select className={inputClass} value={values.requestType} onChange={(e) => set("requestType", e.target.value as FormValues["requestType"])}>
                    <option value="devis">Demande de devis</option><option value="depannage">Dépannage</option><option value="installation">Installation</option><option value="maintenance">Maintenance / entretien</option><option value="autre">Autre demande</option>
                  </select>
                </label>
                <label className={labelClass}>Niveau d'urgence
                  <select aria-describedby="urgence-information" className={inputClass} value={values.urgency} onChange={(e) => set("urgency", e.target.value as FormValues["urgency"])}>
                    <option value="normale">Normale</option><option value="urgente">Urgente</option><option value="activite_bloquee">Activité bloquée</option>
                  </select>
                  <span id="urgence-information" className="mt-2 block text-xs font-normal leading-5 text-slate-500">Cette indication aide l'équipe à qualifier la demande ; elle ne confirme pas une intervention immédiate ni un délai de prise en charge.</span>
                </label>
              </div>

              <label className={labelClass}>Équipement concerné
                <input className={inputClass} maxLength={160} value={values.equipment} onChange={(e) => set("equipment", e.target.value)} placeholder="Ex. : chambre froide, climatiseur, vitrine réfrigérée…"/>
              </label>

              <label className={labelClass}>Adresse ou quartier du site d'intervention
                <input className={inputClass} maxLength={240} value={values.installationAddress} onChange={(e) => set("installationAddress", e.target.value)} placeholder="Quartier, rue, repère ou adresse du site"/>
              </label>

              {(values.requestType === "depannage" || values.requestType === "maintenance" || values.requestType === "installation") && <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Marque de l'équipement
                  <input className={inputClass} maxLength={120} value={values.equipmentBrand} onChange={(e) => set("equipmentBrand", e.target.value)} placeholder="Marque si connue"/>
                </label>
                <label className={labelClass}>Modèle / référence
                  <input className={inputClass} maxLength={120} value={values.equipmentModel} onChange={(e) => set("equipmentModel", e.target.value)} placeholder="Référence si disponible"/>
                </label>
              </div>}

              {values.requestType === "depannage" && <label className={labelClass}>Symptômes observés
                <textarea className={inputClass + " min-h-24 resize-y"} maxLength={1000} value={values.symptoms} onChange={(e) => set("symptoms", e.target.value)} placeholder="Depuis quand ? Température anormale, bruit, fuite, arrêt complet…"/>
              </label>}

              {(values.requestType === "installation" || values.requestType === "devis") && <label className={labelClass}>Délai ou période souhaitée
                <input className={inputClass} maxLength={160} value={values.preferredTiming} onChange={(e) => set("preferredTiming", e.target.value)} placeholder="Ex. : étude cette semaine, projet pour le mois prochain…"/>
              </label>}

              {values.requestType === "maintenance" && <label className={labelClass}>Fréquence d'entretien souhaitée
                <select className={inputClass} value={values.preferredTiming} onChange={(e) => set("preferredTiming", e.target.value)}>
                  <option value="">À définir</option><option value="Ponctuel">Intervention ponctuelle</option><option value="Mensuel">Mensuelle</option><option value="Trimestriel">Trimestrielle</option><option value="Semestriel">Semestrielle</option><option value="Annuel">Annuelle</option><option value="Conseil sur la fréquence">Besoin de conseil</option>
                </select>
              </label>}

              </section>

              <section aria-labelledby="contact-message-heading" className="space-y-4 border-t border-slate-100 pt-5">
              <div>
                <h4 id="contact-message-heading" className="text-base font-bold text-[var(--company-primary,#174A6E)]">3. Précisions et consentement</h4>
                <p className="mt-1 text-xs leading-5 text-slate-500">Décrivez la situation avec vos mots, puis confirmez l’utilisation de vos informations pour le traitement de cette demande.</p>
              </div>
              <label className={labelClass}>Décrivez votre besoin ou la panne *
                <textarea className={inputClass + " min-h-32 resize-y"} required minLength={10} maxLength={4000} value={values.message} onChange={(e) => set("message", e.target.value)} placeholder="Décrivez l'installation, les symptômes, le contexte et vos attentes…"/>
              </label>

              <label className="flex items-start gap-3 text-sm leading-6 text-slate-600">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--company-accent,#20A4A8)]" checked={values.consent} onChange={(e) => set("consent", e.target.checked)} required/>
                <span>J'accepte que les informations fournies soient utilisées par l’entreprise pour traiter et suivre ma demande. * <Link to="/confidentialite" className="font-semibold text-[var(--company-accent,#20A4A8)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-accent,#20A4A8)]">Lire la politique de confidentialité</Link>.</span>
              </label>

              </section>

              <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
                <label>Ne pas remplir ce champ<input tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set("website", e.target.value)}/></label>
              </div>

              <button type="submit" disabled={!values.consent || sending} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--company-accent,#20A4A8)] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-cyan-950/15 transition hover:bg-[var(--company-primary,#174A6E)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#174A6E)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                {sending ? "Envoi en cours…" : "Envoyer ma demande"} <Send size={16}/>
              </button>
            </fieldset>
            <p className="text-xs leading-5 text-slate-500">Ne transmettez pas de mot de passe, de donnée bancaire ou d'information personnelle sensible. Les photos et documents pourront être demandés séparément par l'équipe. L’envoi d’une demande ne confirme pas automatiquement un rendez-vous, un devis ni une intervention immédiate.</p>
          </form>
        </div>
      </div>
    </section>
  );
}

