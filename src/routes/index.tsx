import { createFileRoute } from "@tanstack/react-router";
import { Snowflake } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wanda Froid — Logiciel de gestion" },
      { name: "description", content: "Wanda Froid : logiciel de gestion, accès réservé." },
      { property: "og:title", content: "Wanda Froid — Logiciel de gestion" },
      { property: "og:description", content: "Logiciel de gestion — accès réservé." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 font-sans">
      <div className="flex w-full max-w-md flex-col items-center text-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-navy text-accent">
          <Snowflake className="h-9 w-9" aria-hidden="true" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-navy sm:text-5xl">Wanda Froid</h1>
        <div className="mt-4 h-1 w-12 rounded-full bg-accent" />
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          Logiciel de gestion — accès réservé
        </p>
        <button
          type="button"
          className="mt-10 w-full rounded-lg bg-primary px-6 py-3 text-base font-medium text-primary-foreground transition-colors hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:w-auto"
        >
          Se connecter
        </button>
      </div>
    </main>
  );
}
