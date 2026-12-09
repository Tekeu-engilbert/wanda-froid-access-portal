import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getBusinessTimeZone, setBusinessTimeZone } from "@/lib/business-time";

/** Loads the deployment's company timezone and applies it to business date helpers. */
export function useCompanyTimezone() {
  const query = useQuery({
    queryKey: ["company", "timezone"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_company_timezone");
      if (!error) return data?.trim() || "UTC";

      // Backward-compatible fallback for installations before the additive RPC migration is applied.
      const legacy = await supabase.from("company_document_profile").select("timezone").maybeSingle();
      if (!legacy.error && legacy.data?.timezone?.trim()) return legacy.data.timezone.trim();
      throw error;
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const [activeTimeZone, setActiveTimeZone] = useState(getBusinessTimeZone());
  useEffect(() => {
    if (query.data) {
      setBusinessTimeZone(query.data);
      setActiveTimeZone(query.data);
    }
  }, [query.data]);
  const timeZone = query.data ?? activeTimeZone;
  return { timeZone, isLoading: query.isLoading, error: query.error };
}
