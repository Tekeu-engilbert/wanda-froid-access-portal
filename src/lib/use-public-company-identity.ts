import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type PublicCompanyIdentity = {
  name: string;
  logoUrl: string;
  contactEmail: string;
};

const fallback: PublicCompanyIdentity = {
  name: "Votre entreprise",
  logoUrl: "",
  contactEmail: "",
};

/** Safe public identity used by the sign-in and private workspace shells. */
export function usePublicCompanyIdentity(): PublicCompanyIdentity {
  const [identity, setIdentity] = useState<PublicCompanyIdentity>(fallback);

  useEffect(() => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return;
    let active = true;
    void Promise.resolve(supabase.rpc("get_public_company_profile")).then(({ data, error }) => {
      if (!active || error) return;
      const row = (data as unknown as Array<{ company_name?: string; public_logo_url?: string; contact_email?: string }> | null)?.[0];
      if (!row) return;
      setIdentity({
        name: typeof row.company_name === "string" && row.company_name.trim() ? row.company_name.trim() : fallback.name,
        logoUrl: typeof row.public_logo_url === "string" && /^https:\/\//i.test(row.public_logo_url) ? row.public_logo_url : "",
        contactEmail: typeof row.contact_email === "string" ? row.contact_email.trim() : "",
      });
    }).catch(() => {
      // A missing or unavailable public profile must not prevent authentication or workspace access.
    });
    return () => { active = false; };
  }, []);

  return identity;
}
