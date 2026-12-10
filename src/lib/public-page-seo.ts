import { supabase } from "@/integrations/supabase/client";

export type PublicPageSeo = {
  title: string;
  description: string;
};

/**
 * Load public page metadata in the route loader so the initial server-rendered
 * HTML contains the administrator-configured title and description.
 * The RPC returns only published public-site content; failures fall back to
 * each route's neutral metadata and must never prevent the page from rendering.
 */
export async function loadPublicPageSeo(slug: string): Promise<PublicPageSeo | null> {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return null;
  try {
    const { data, error } = await supabase.rpc("get_public_site_content");
    if (error || !data || typeof data !== "object" || Array.isArray(data)) return null;

    const payload = data as unknown as {
      pages?: Array<{ slug?: string; meta_title?: string; meta_description?: string }>;
    };
    const page = payload.pages?.find((item) => item.slug === slug);
    if (!page) return null;

    const title = typeof page.meta_title === "string" ? page.meta_title.trim() : "";
    const description = typeof page.meta_description === "string" ? page.meta_description.trim() : "";
    if (!title && !description) return null;

    return {
      title: title || "Froid et climatisation",
      description: description || "Prestations de froid, climatisation, maintenance et dépannage.",
    };
  } catch {
    return null;
  }
}
