import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorMessage } from "@/lib/auth-messages";

export const Route = createFileRoute("/connexion")({
  head: () => ({
    meta: [
      { title: "Connexion — Wanda Froid" },
      { name: "description", content: "Connexion à l'espace de gestion Wanda Froid." },
      { property: "og:title", content: "Connexion — Wanda Froid" },
      { property: "og:description", content: "Connexion à l'espace de gestion Wanda Froid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) {
        setError(authErrorMessage(err.message));
        return;
      }
      await navigate({ to: "/app/$page", params: { page: "tableau-de-bord" }, replace: true });
    } catch {
      setError("Connexion impossible pour le moment. Vérifiez votre connexion Internet puis réessayez.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Se connecter">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Adresse e-mail</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Mot de passe</Label>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading}>{loading ? "Connexion…" : "Se connecter"}</Button>
        <p className="text-center text-sm">
          <Link to="/mot-de-passe-oublie" className="text-primary underline-offset-4 hover:underline">Mot de passe oublié ?</Link>
        </p>
        <p className="text-center text-xs text-muted-foreground">
          L’accès est réservé aux utilisateurs créés par l’administrateur. Aucune inscription publique n’est proposée.
        </p>
      </form>
    </AuthCard>
  );
}
