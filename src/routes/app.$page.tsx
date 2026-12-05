import { createFileRoute, notFound } from "@tanstack/react-router";
import { pages } from "@/lib/menus";

export const Route = createFileRoute("/app/$page")({
  loader: ({ params }) => {
    const p = pages[params.page];
    if (!p) throw notFound();
    return { title: p.title };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} — Wanda Froid` : "Wanda Froid" }],
  }),
  component: PageView,
  notFoundComponent: () => <p className="text-muted-foreground">Page introuvable.</p>,
  errorComponent: () => <p className="text-destructive">Cette page n'a pas pu s'afficher.</p>,
});

function PageView() {
  const { title } = Route.useLoaderData();
  return (
    <div>
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
      <div className="mt-6 rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
        Page en construction (maquette).
      </div>
    </div>
  );
}
