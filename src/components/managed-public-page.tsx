import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

type ManagedPage = {
  slug: string;
  eyebrow: string;
  hero_title: string;
  hero_text: string;
  content_blocks?: unknown[];
};

type RpcPayload = { pages?: ManagedPage[] };

const fallback: Record<string, ManagedPage> = {
  realisations: {
    slug: "realisations",
    eyebrow: "Réalisations",
    hero_title: "Les environnements au cœur de nos métiers.",
    hero_text: "Découvrez les domaines d’intervention et les équipements concernés par les métiers du froid et de la climatisation.",
    content_blocks: [],
  },
  "a-propos": {
    slug: "a-propos",
    eyebrow: "À propos",
    hero_title: "Le froid et la climatisation, autour de vos besoins.",
    hero_text: "Une démarche fondée sur l’écoute, la clarté des propositions et le suivi des équipements.",
    content_blocks: [],
  },
  contact: {
    slug: "contact",
    eyebrow: "Contact · Devis · Dépannage",
    hero_title: "Parlons de votre projet ou de votre panne.",
    hero_text: "Décrivez votre besoin en froid commercial, chambre froide, climatisation, installation, entretien ou dépannage.",
    content_blocks: [],
  },
};

export function ManagedPublicPage({ slug, children }: { slug: "realisations" | "a-propos" | "contact"; children?: ReactNode }) {
  const [page, setPage] = useState<ManagedPage>(fallback[slug]);

  useEffect(() => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return;
    let active = true;
    void supabase.rpc("get_public_site_content").then(({ data, error }) => {
      if (!active || error || !data || typeof data !== "object" || Array.isArray(data)) return;
      const payload = data as unknown as RpcPayload;
      const configured = payload.pages?.find((item) => item.slug === slug);
      if (configured && active) setPage(configured);
    });
    return () => { active = false; };
  }, [slug]);

  const hasManagedBlocks = (page.content_blocks?.length ?? 0) > 0;

  return (
    <>
      <section className="relative isolate overflow-hidden px-5 py-24 text-white sm:px-8 lg:py-32" style={{ backgroundColor: "var(--company-primary, #174A6E)" }}>
        <div className="absolute inset-0 -z-10" style={{ background: "radial-gradient(circle at 80% 20%, color-mix(in srgb, var(--company-accent, #20A4A8) 30%, transparent), transparent 38%), linear-gradient(120deg, var(--company-primary, #174A6E), color-mix(in srgb, var(--company-primary, #174A6E) 78%, var(--company-accent, #20A4A8)))" }} />
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-[var(--company-accent-bright,var(--company-accent,#20A4A8))]">{page.eyebrow}</p>
          <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">{page.hero_title}</h1>
          <p className="mt-6 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">{page.hero_text}</p>
        </div>
      </section>
      {!hasManagedBlocks && slug === "a-propos" && (
        <section className="bg-white px-5 py-16 sm:px-8">
          <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 p-7">
              <h2 className="text-xl font-bold text-[var(--company-primary,#174A6E)]">Une approche adaptée à chaque installation</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">Les besoins d’un commerce, d’un site professionnel et d’un logement sont différents. L’étude tient compte de l’usage, des équipements, de l’environnement et des contraintes du lieu.</p>
            </article>
            <article className="rounded-2xl border border-slate-200 p-7">
              <h2 className="text-xl font-bold text-[var(--company-primary,#174A6E)]">Des engagements expliqués clairement</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">Le périmètre, les conditions, les éventuelles fournitures et le coût sont précisés avant validation. Les références, certifications et garanties ne sont publiées qu’après vérification.</p>
            </article>
          </div>
        </section>
      )}
      {!hasManagedBlocks && slug === "realisations" && (
        <section className="bg-white px-5 py-16 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-2xl font-bold text-[var(--company-primary,#174A6E)]">Domaines et environnements techniques</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">Cette présentation décrit des domaines d’activité, pas des chantiers attribués à l’entreprise. Les projets réels, leurs photos et leurs résultats seront publiés ici uniquement après vérification et avec les autorisations nécessaires.</p>
            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              {["Froid commercial et vitrines réfrigérées", "Chambres froides et conservation", "Climatisation et confort thermique"].map((item) => (
                <article key={item} className="rounded-2xl bg-[var(--company-background,#F1F6F8)] p-6 text-sm font-semibold leading-6 text-[var(--company-primary,#174A6E)]">{item}</article>
              ))}
            </div>
          </div>
        </section>
      )}
      {children}
    </>
  );
}
