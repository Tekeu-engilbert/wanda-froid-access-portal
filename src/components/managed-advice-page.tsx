import { useEffect, useState } from "react";
import { AdvicePage } from "@/components/public-site";
import { supabase } from "@/integrations/supabase/client";

type AdvicePageSettings = {
  eyebrow?: string;
  hero_title?: string;
  hero_text?: string;
  content_blocks?: unknown[];
};

export function ManagedAdvicePage() {
  const [settings, setSettings] = useState<AdvicePageSettings | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return;
    let active = true;
    void supabase.rpc("get_public_site_content").then(({ data, error }) => {
      if (!active) return;
      if (!error && data && typeof data === "object" && !Array.isArray(data)) {
        const pages = (data as { pages?: AdvicePageSettings[] }).pages ?? [];
        const page = pages.find((item) => (item as AdvicePageSettings & { slug?: string }).slug === "conseils");
        if (page) setSettings(page);
      }
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  if (!loaded || !settings?.content_blocks?.length) return <AdvicePage />;

  return (
    <section className="relative isolate overflow-hidden px-5 py-20 text-white sm:px-8" style={{ backgroundColor: "var(--company-primary, #174A6E)" }}>
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-[var(--company-accent-bright,var(--company-accent,#20A4A8))]">{settings.eyebrow || "Conseils & ressources"}</p>
        <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{settings.hero_title || "Conseils et ressources"}</h1>
        {settings.hero_text && <p className="mt-6 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">{settings.hero_text}</p>}
        <p className="mt-8 text-sm text-slate-300">Les informations ci-dessous sont publiées par l’entreprise et peuvent être mises à jour depuis son espace d’administration.</p>
      </div>
    </section>
  );
}
