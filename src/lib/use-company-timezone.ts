import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getBusinessTimeZone, setBusinessTimeZone } from "@/lib/business-time";

/** Loads the deployment's company timezone and applies it to business date helpers. */
export function useCompanyTimezone() {
  const query = useQuery({
    queryKey: ["company", "timezone"],
    queryFn: async () => {
      const { data, error } = await supabase.from("company_settings").select("timezone").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data?.timezone?.trim() || "UTC";
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const timeZone = query.data ?? getBusinessTimeZone();
  useEffect(() => {
    if (query.data) setBusinessTimeZone(query.data);
  }, [query.data]);
  return { timeZone, isLoading: query.isLoading, error: query.error };
}
