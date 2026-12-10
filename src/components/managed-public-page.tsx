import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

type ManagedPage = {
  slug: string;
  eyebrow: string;
  hero_title: string;
  hero_text: string;
};

type RpcPayload = { pages?: ManagedPage[] };

const fallback: Record<string, ManagedPage> = {
  realisations: {
    slug: "realisations",
    eyebrow: "Réalisations",
    hero_title: "Les environnements au cœur de nos métiers.",
    hero_text: "Découvrez les domaines d’intervention et les équipements concernés par les métiers du froid et de la climatisation.",
  },
  "a-propos": {
    slug: "a-propos",
    eyebrow: "À propos",
    hero_title: "Le froid et la climatisation, autour de vos besoins.",
    hero_text: "Une démarche fondée sur l’écoute, la clarté des propositions et le suivi des équipements.",
  },
  contact: {
    slug: "contact",
    eyebrow: "Contact · Devis · Dépannage",
    hero_title: "Parlons de votre projet ou de votre panne.",
    hero_text: "Décrivez votre besoin en froid commercial, chambre froide, climatisation, installation, entretien ou dépannage.",
  },
};

export function ManagedPublicPage({ slug, children }: { slug: "realisations" | "a-propos" | "contact"; children?: ReactNode }) {
  const [page, setPage] = useState<ManagedPage>(fallback[slug]);

  useEffect(() => {
    let active = true;
    void supabase.rpc("get_public_site_content").then(({ data, error }) => {
      if (!active || error || !data || typeof data !== "object" || Array.isArray(data)) return;
      const payload = data as unknown as RpcPayload;
      const configured = payload.pages?.find((item) => item.slug === slug);
      if (configured && active) setPage(configured);
    });
    return () => { active = false; };
  }, [slug]);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#0B2545] px-5 py-24 text-white sm:px-8 lg:py-32">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_80%_20%,rgba(56,198,232,.28),transparent_38%),linear-gradient(120deg,#0B2545,#123D60)]" />
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-[#8DE4F5]">{page.eyebrow}</p>
          <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">{page.hero_title}</h1>
          <p className="mt-6 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">{page.hero_text}</p>
        </div>
      </section>
      {children}
    </>
  );
}
