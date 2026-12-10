import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorMessage } from "@/lib/auth-messages";

export const Route = createFileRoute("/mot-de-passe-oublie")({
  head: () => ({
    meta: [
      { title: "Mot de passe oublié — Votre entreprise" },
      { name: "description", content: "Recevoir un lien pour choisir un nouveau mot de passe." },
      { property: "og:title", content: "Mot de passe oublié — Votre entreprise" },
      { property: "og:description", content: "Recevoir un lien pour choisir un nouveau mot de passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ForgotPage,
});

function ForgotPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reinitialiser-mot-de-passe`,
      });
      if (err) {
        setError(authErrorMessage(err.message));
        return;
      }
      setSent(true);
    } catch {
      setError("Impossible d'envoyer le lien. Vérifiez votre connexion Internet puis réessayez.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Mot de passe oublié">
      {sent ? (
        <p className="text-center text-sm text-muted-foreground">
          Si un compte existe pour <strong className="text-foreground">{email}</strong>, un e-mail vient d'être envoyé avec un lien pour choisir un nouveau mot de passe.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <p className="text-sm text-muted-foreground">Indiquez votre adresse e-mail : nous vous enverrons un lien de réinitialisation.</p>
          <div className="space-y-1.5">
            <Label htmlFor="email">Adresse e-mail</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>{loading ? "Envoi…" : "Envoyer le lien"}</Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm">
        <Link to="/connexion" className="text-primary underline-offset-4 hover:underline">Retour à la connexion</Link>
      </p>
    </AuthCard>
  );
}
