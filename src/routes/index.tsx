import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wanda Froid — Logiciel de gestion" },
      { name: "description", content: "Wanda Froid : logiciel de gestion en mode démonstration." },
      { property: "og:title", content: "Wanda Froid — Logiciel de gestion" },
      { property: "og:description", content: "Découvrez l'espace de gestion Wanda Froid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 font-sans">
      <div className="flex w-full max-w-md flex-col items-center text-center">
        <img
          src="/logo-wanda-froid.svg"
          alt="Wanda Froid — L'excellence au service de vos équipements"
          className="mb-6 h-auto w-56 max-w-full object-contain"
        />
        <div className="mt-4 h-1 w-12 rounded-full bg-accent" />
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          Logiciel de gestion — mode démonstration
        </p>
        <button
          type="button"
          onClick={() => void navigate({ to: "/app" })}
          className="mt-10 w-full rounded-lg bg-primary px-6 py-3 text-base font-medium text-primary-foreground transition-colors hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:w-auto"
        >
          Entrer dans l’application
        </button>
        <p className="mt-4 max-w-sm text-sm text-muted-foreground">
          Version de démonstration : l’accès se fait sans authentification réelle.
        </p>
      </div>
    </main>
  );
}
