import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 font-sans">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm sm:p-8">
        <Link to="/" className="mx-auto mb-6 block w-40">
          <img src="/logo-wanda-froid.svg" alt="Wanda Froid" className="h-auto w-full" />
        </Link>
        <h1 className="mb-6 text-center text-xl font-bold text-navy">{title}</h1>
        {children}
      </div>
    </main>
  );
}
