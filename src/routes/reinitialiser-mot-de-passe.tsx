import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorMessage } from "@/lib/auth-messages";

export const Route = createFileRoute("/reinitialiser-mot-de-passe")({
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Votre entreprise" },
      { name: "description", content: "Choisir un nouveau mot de passe." },
      { property: "og:title", content: "Nouveau mot de passe — Votre entreprise" },
      { property: "og:description", content: "Choisir un nouveau mot de passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"wait" | "ok" | "invalid">("wait");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady("ok");
    });
    const hash = window.location.hash;
    if (hash.includes("error")) setReady("invalid");
    const t = window.setTimeout(() => {
      void supabase.auth.getSession().then(({ data: d }) => setReady((r) => (r === "wait" ? (d.session ? "ok" : "invalid") : r)));
    }, 1500);
    return () => { data.subscription.unsubscribe(); window.clearTimeout(t); };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) {
        setError(authErrorMessage(err.message));
        return;
      }
      await navigate({ to: "/app/$page", params: { page: "tableau-de-bord" }, replace: true });
    } catch {
      setError("Impossible de modifier le mot de passe. Vérifiez votre connexion Internet puis réessayez.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Nouveau mot de passe">
      {ready === "wait" && <p className="text-center text-sm text-muted-foreground">Vérification du lien…</p>}
      {ready === "invalid" && (
        <p className="text-center text-sm text-muted-foreground">
          Ce lien est invalide ou a expiré.{" "}
          <Link to="/mot-de-passe-oublie" className="text-primary underline-offset-4 hover:underline">Demander un nouveau lien</Link>
        </p>
      )}
      {ready === "ok" && (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">Nouveau mot de passe</Label>
            <Input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirmer le mot de passe</Label>
            <Input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>{loading ? "Enregistrement…" : "Enregistrer"}</Button>
        </form>
      )}
    </AuthCard>
  );
}
