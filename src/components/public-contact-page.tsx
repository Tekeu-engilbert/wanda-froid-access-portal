import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2, Clock3, House, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const enabled = import.meta.env.VITE_PUBLIC_INTAKE_ENABLED === "true";

type FormValues = {
  clientType: "professionnel" | "particulier";
  contactName: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  equipment: string;
  requestType: "devis" | "depannage" | "installation" | "maintenance" | "autre";
  urgency: "normale" | "urgente" | "activite_bloquee";
  message: string;
  consent: boolean;
  website: string;
};

const initialValues: FormValues = {
  clientType: "professionnel", contactName: "", email: "", phone: "", company: "",
  city: "", equipment: "", requestType: "devis", urgency: "normale",
  message: "", consent: false, website: "",
};

const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#172B40] outline-none transition placeholder:text-slate-400 focus:border-[#159FCB] focus:ring-4 focus:ring-cyan-100 disabled:cursor-not-allowed disabled:bg-slate-100";
const labelClass = "block text-sm font-semibold text-[#0B1F36]";

export function PublicContactPage() {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [sending, setSending] = useState(false);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || sending) return;
    if (values.message.trim().length < 10) {
      toast.error("Décrivez votre besoin en au moins 10 caractères.");
      return;
    }
    setSending(true);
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
        consent: values.consent,
        website: values.website,
      },
    });
    setSending(false);
    if (error) {
      toast.error("Votre demande n'a pas pu être envoyée. Réessayez plus tard.");
      return;
    }
    toast.success("Votre demande a bien été transmise à WANDA FROID.");
    setValues(initialValues);
  }

  const locked = !enabled || sending;
  return (
    <section className="bg-white px-5 py-16 sm:px-8">
      <div className="mx-auto grid max-w-7xl items-start gap-10 lg:grid-cols-[.8fr_1.2fr]">
        <aside>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#159FCB]">Votre demande</p>
          <h2 className="mt-3 text-3xl font-bold text-[#0B1F36]">Un formulaire adapté à votre situation.</h2>
          <p className="mt-5 leading-8 text-slate-600">Indiquez votre profil, le type d'intervention souhaité, la ville et les caractéristiques de l'équipement. Ces informations aideront l'équipe à qualifier votre demande.</p>
          <div className="mt-8 grid gap-4">
            <div className="flex gap-4 rounded-2xl bg-[#F2F7FA] p-5"><Building2 className="shrink-0 text-[#159FCB]" size={24}/><div><h3 className="font-bold text-[#0B1F36]">Professionnels</h3><p className="mt-1 text-sm leading-6 text-slate-600">Précisez votre entreprise, votre activité et les contraintes d'exploitation.</p></div></div>
            <div className="flex gap-4 rounded-2xl bg-[#F2F7FA] p-5"><House className="shrink-0 text-[#159FCB]" size={24}/><div><h3 className="font-bold text-[#0B1F36]">Particuliers</h3><p className="mt-1 text-sm leading-6 text-slate-600">Indiquez le type de logement et l'équipement concerné.</p></div></div>
            <div className="flex gap-4 rounded-2xl bg-[#F2F7FA] p-5"><Clock3 className="shrink-0 text-[#159FCB]" size={24}/><div><h3 className="font-bold text-[#0B1F36]">Panne urgente</h3><p className="mt-1 text-sm leading-6 text-slate-600">Signalez si la panne bloque votre activité ou votre confort.</p></div></div>
          </div>
          <img src="https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1000&q=85" alt="Technicien préparant une intervention technique" className="mt-8 h-56 w-full rounded-2xl object-cover"/>
          <Link to="/connexion" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#078DB8]">Déjà client ? Accéder à votre espace <ArrowRight size={16}/></Link>
        </aside>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-9">
          <div className="mb-7 border-b border-slate-100 pb-5">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#159FCB]">Prise de contact</p>
            <h3 className="mt-2 text-2xl font-bold text-[#0B1F36]">Décrivez votre besoin</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Les champs suivis d'un astérisque sont obligatoires.</p>
          </div>

          {!enabled && <div role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>Formulaire en préparation.</strong><br/>Tous les champs sont intégrés. La réception sera activée après le déploiement et les tests du service sécurisé. Aucune demande ne sera perdue ou prétendument envoyée.</div>}

          <form onSubmit={handleSubmit} className="space-y-5">
            <fieldset disabled={locked} className="space-y-5">
              <div>
                <span className={labelClass}>Vous êtes *</span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => set("clientType", "professionnel")} aria-pressed={values.clientType === "professionnel"} className={"rounded-xl border px-4 py-3 text-sm font-semibold transition " + (values.clientType === "professionnel" ? "border-[#159FCB] bg-cyan-50 text-[#087FA8]" : "border-slate-200 bg-white text-slate-600")}>Professionnel</button>
                  <button type="button" onClick={() => set("clientType", "particulier")} aria-pressed={values.clientType === "particulier"} className={"rounded-xl border px-4 py-3 text-sm font-semibold transition " + (values.clientType === "particulier" ? "border-[#159FCB] bg-cyan-50 text-[#087FA8]" : "border-slate-200 bg-white text-slate-600")}>Particulier</button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Nom et prénom *
                  <input className={inputClass} autoComplete="name" required maxLength={120} value={values.contactName} onChange={(e) => set("contactName", e.target.value)} placeholder="Votre nom complet"/>
                </label>
                <label className={labelClass}>Téléphone *
                  <input className={inputClass} type="tel" autoComplete="tel" required maxLength={40} value={values.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+237 …"/>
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

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Nature de la demande *
                  <select className={inputClass} value={values.requestType} onChange={(e) => set("requestType", e.target.value as FormValues["requestType"])}>
                    <option value="devis">Demande de devis</option><option value="depannage">Dépannage</option><option value="installation">Installation</option><option value="maintenance">Maintenance / entretien</option><option value="autre">Autre demande</option>
                  </select>
                </label>
                <label className={labelClass}>Niveau d'urgence
                  <select className={inputClass} value={values.urgency} onChange={(e) => set("urgency", e.target.value as FormValues["urgency"])}>
                    <option value="normale">Normale</option><option value="urgente">Urgente</option><option value="activite_bloquee">Activité bloquée</option>
                  </select>
                </label>
              </div>

              <label className={labelClass}>Équipement concerné
                <input className={inputClass} maxLength={160} value={values.equipment} onChange={(e) => set("equipment", e.target.value)} placeholder="Ex. : chambre froide, climatiseur, vitrine réfrigérée…"/>
              </label>

              <label className={labelClass}>Décrivez votre besoin ou la panne *
                <textarea className={inputClass + " min-h-32 resize-y"} required minLength={10} maxLength={4000} value={values.message} onChange={(e) => set("message", e.target.value)} placeholder="Décrivez l'installation, les symptômes, le contexte et vos attentes…"/>
              </label>

              <label className="flex items-start gap-3 text-sm leading-6 text-slate-600">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[#159FCB]" checked={values.consent} onChange={(e) => set("consent", e.target.checked)} required/>
                <span>J'accepte que les informations fournies soient utilisées par WANDA FROID pour traiter et suivre ma demande. *</span>
              </label>

              <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
                <label>Ne pas remplir ce champ<input tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set("website", e.target.value)}/></label>
              </div>

              <button type="submit" disabled={!values.consent || sending} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#159FCB] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-cyan-950/15 transition hover:bg-[#087FA8] disabled:cursor-not-allowed disabled:opacity-50">
                {sending ? "Envoi en cours…" : enabled ? "Envoyer ma demande" : "Envoi bientôt disponible"} <Send size={16}/>
              </button>
            </fieldset>
            <p className="text-xs leading-5 text-slate-500">Ne transmettez pas de mot de passe, de donnée bancaire ou d'information personnelle sensible. Les photos et documents pourront être demandés séparément par l'équipe.</p>
          </form>
        </div>
      </div>
    </section>
  );
}

