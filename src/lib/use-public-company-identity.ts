import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type PublicCompanyIdentity = {
  name: string;
  logoUrl: string;
};

const fallback: PublicCompanyIdentity = {
  name: "Votre entreprise",
  logoUrl: "",
};

/** Safe public identity used by the sign-in and private workspace shells. */
export function usePublicCompanyIdentity(): PublicCompanyIdentity {
  const [identity, setIdentity] = useState<PublicCompanyIdentity>(fallback);

  useEffect(() => {
    let active = true;
    void supabase.rpc("get_public_company_profile").then(({ data, error }) => {
      if (!active || error) return;
      const row = (data as unknown as Array<{ company_name?: string; public_logo_url?: string }> | null)?.[0];
      if (!row) return;
      setIdentity({
        name: typeof row.company_name === "string" && row.company_name.trim() ? row.company_name.trim() : fallback.name,
        logoUrl: typeof row.public_logo_url === "string" && /^https:\/\//i.test(row.public_logo_url) ? row.public_logo_url : "",
      });
    }).catch(() => {
      // A missing or unavailable public profile must not prevent authentication or workspace access.
    });
    return () => { active = false; };
  }, []);

  return identity;
}
