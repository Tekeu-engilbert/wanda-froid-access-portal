import { Link } from "@tanstack/react-router";
import { Printer, Snowflake } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { company } from "@/lib/company";

const tabs = [
  { to: "/app/documents/devis", label: "Devis" },
  { to: "/app/documents/facture", label: "Facture" },
  { to: "/app/documents/bon", label: "Bon d'intervention" },
] as const;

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
  return (
    <header className="flex items-start justify-between gap-6 border-b-2 border-navy pb-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-navy text-accent"><Snowflake className="h-5 w-5" /></span>
          <span className="text-xl font-bold text-navy">{company.name}</span>
        </div>
        <p className="mt-1">{company.address}, {company.city}</p>
        <p>{company.phone} · {company.email}</p>
        <p>SIREN {company.siren} · TVA intracom. {company.vat}</p>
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
  return (
    <footer className="mt-auto border-t pt-2 text-center text-[8.5px] text-neutral-600">
      {company.name} — {company.legal} — {company.rcs} — SIREN {company.siren} — TVA {company.vat} — {company.fgas}
    </footer>
  );
}
