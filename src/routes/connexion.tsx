import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorMessage } from "@/lib/auth-messages";
import { defaultRoleFor, landingPathFor } from "@/lib/role-access";
import type { Role } from "@/lib/menus";

export const Route = createFileRoute("/connexion")({
  head: () => ({
    meta: [
      { title: "Connexion — Votre entreprise" },
      { name: "description", content: "Connexion à l'espace de gestion de votre entreprise." },
      { property: "og:title", content: "Connexion — Votre entreprise" },
      { property: "og:description", content: "Connexion à l'espace de gestion de votre entreprise." },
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
      const { data: signInData, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) {
        setError(authErrorMessage(err.message));
        return;
      }

      const user = signInData.user;
      const { data: active, error: profileError } = await supabase.rpc("is_profile_active", {
        _user_id: user.id,
      });
      if (profileError || active !== true) {
        await supabase.auth.signOut();
        setError(profileError
          ? "Impossible de vérifier les autorisations de ce compte. Réessayez dans quelques instants."
          : "Ce compte n'est pas encore activé. Contactez l’administrateur de votre entreprise.");
        return;
      }

      const { data: roleRows, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (rolesError || !roleRows?.length) {
        await supabase.auth.signOut();
        setError(rolesError
          ? "Impossible de charger les rôles de ce compte. Réessayez ultérieurement."
          : "Aucun rôle n'est attribué à ce compte. Contactez l’administrateur de votre entreprise.");
        return;
      }

      const assignedRoles = [...new Set(roleRows.map((row) => row.role))] as Role[];
      await navigate({ to: landingPathFor(defaultRoleFor(assignedRoles)) as never, replace: true });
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
          <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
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
          Pour les comptes réels, l’accès reste réservé aux utilisateurs créés par l’administrateur. Aucune inscription publique n’est proposée.
        </p>
      </form>
    </AuthCard>
  );
}
