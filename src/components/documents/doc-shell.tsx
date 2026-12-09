import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer, Snowflake } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { company } from "@/lib/company";
import { supabase } from "@/integrations/supabase/client";

const tabs = [
  { to: "/app/documents/devis", label: "Devis" },
  { to: "/app/documents/facture", label: "Facture" },
  { to: "/app/documents/bon", label: "Bon d'intervention" },
] as const;

function useCompanyDocumentProfile() {
  return useQuery({
    queryKey: ["company", "document-profile"],
    queryFn: async () => {
      const [{ data, error }, { data: publicData, error: publicError }] = await Promise.all([
        (supabase as any).from("company_document_profile").select("*").maybeSingle(),
        supabase.rpc("get_public_company_profile"),
      ]);
      if (error) throw error;
      if (publicError) throw publicError;
      const publicProfile = publicData?.[0] ?? {};
      return { ...(data ?? {}), public_logo_url: publicProfile.public_logo_url ?? "" } as Record<string, any>;
    },
    staleTime: 60_000,
  });
}

/** Barre d'outils + feuille A4 imprimable. */
export function DocShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 font-medium text-primary-foreground hover:bg-navy">
          <Printer className="h-4 w-4" /> Imprimer
        </button>
      </div>
      <nav className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.to} to={t.to} className="rounded-full border bg-card px-3 py-1 text-sm" activeProps={{ className: cn("border-primary bg-primary text-primary-foreground") }}>{t.label}</Link>
        ))}
      </nav>
      <div className="overflow-x-auto pb-4">
        <article className="print-sheet mx-auto box-border flex min-h-[297mm] w-[210mm] flex-col bg-white p-[12mm] text-[10.5px] leading-snug text-black shadow-lg">
          {children}
        </article>
      </div>
    </div>
  );
}

export function CompanyHeader({ docTitle, number, lines }: { docTitle: string; number: string; lines: [string, string][] }) {
  const profile = useCompanyDocumentProfile();
  const data = profile.data ?? {};
  const name = data["company_name"] || company.name;
  const siren = data["siren"];
  const siret = data["siret"];
  const vat = data["vat_number"];
  const naf = data["activity_code"];
  const address = [data["registered_address"], data["postal_code"], data["city"], data["country"]].filter(Boolean).join(", ");
  const contact = [data["contact_phone"], data["contact_email"], data["website"]].filter(Boolean).join(" · ");
  return (
    <header className="flex items-start justify-between gap-6 border-b-2 border-navy pb-3">
      <div>
        {/^https:\/\//i.test(data["public_logo_url"] ?? "") ? (
          <img src={data["public_logo_url"]} alt={name} className="mb-2 h-auto max-h-16 max-w-36 object-contain" />
        ) : (
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-700" aria-hidden="true"><Snowflake className="h-7 w-7" /></div>
        )}
        <p className="font-semibold">{name}</p>
        {address && <p className="mt-1">{address}</p>}
        {(siren || siret) && <p>{siren ? "SIREN : " + siren : ""}{siren && siret ? " · " : ""}{siret ? "SIRET : " + siret : ""}</p>}
        {vat && <p>TVA intracommunautaire : {vat}</p>}
        {naf && <p>Code NAF : {naf}</p>}
        {contact && <p>{contact}</p>}
        {(data["legal_form"] || data["share_capital"] || data["registration_details"]) && <p>{[data["legal_form"], data["share_capital"], data["registration_details"]].filter(Boolean).join(" · ")}</p>}
      </div>
      <div className="text-right">
        <p className="text-2xl font-bold uppercase tracking-wide text-navy">{docTitle}</p>
        <p className="text-sm font-bold">N° {number}</p>
        {lines.map(([k, v]) => <p key={k}>{k} : <strong>{v}</strong></p>)}
      </div>
    </header>
  );
}

export function LegalFooter() {
  const profile = useCompanyDocumentProfile();
  const data = profile.data ?? {};
  return (
    <footer className="mt-auto border-t pt-2 text-center text-[8.5px] text-neutral-600">
      {[data["company_name"] || company.name, data["siren"] ? "SIREN " + data["siren"] : "", data["siret"] ? "SIRET " + data["siret"] : "", data["vat_number"] ? "TVA " + data["vat_number"] : ""].filter(Boolean).join(" · ")}
      {data["legal_mentions"] ? " · " + data["legal_mentions"] : ""}
      {!data["fiscal_information_confirmed"] && " · Informations fiscales à confirmer"}
    </footer>
  );
}
