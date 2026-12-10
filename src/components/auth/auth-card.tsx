import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Snowflake } from "lucide-react";
import { usePublicCompanyIdentity } from "@/lib/use-public-company-identity";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  const company = usePublicCompanyIdentity();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 font-sans">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm sm:p-8">
        <Link to="/" aria-label={company.name} className="mx-auto mb-6 flex min-h-12 w-fit max-w-full items-center justify-center gap-2">
          {company.logoUrl ? <img src={company.logoUrl} alt={company.name} className="h-12 max-w-40 object-contain" /> : <Snowflake className="h-8 w-8 shrink-0 text-primary" aria-hidden="true" />}
          {!company.logoUrl && <span className="text-sm font-semibold text-foreground">{company.name}</span>}
        </Link>
        <h1 className="mb-6 text-center text-xl font-bold text-navy">{title}</h1>
        {children}
      </div>
    </main>
  );
}
