import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorMessage } from "@/lib/auth-messages";
import { DEMO_EMAIL, isDemoCredentials, startDemoSession } from "@/lib/demo-auth";
import { defaultRoleFor, landingPathFor } from "@/lib/role-access";
import type { Role } from "@/lib/menus";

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
      if (import.meta.env.DEV && email.trim().toLowerCase() === DEMO_EMAIL) {
        if (!(await isDemoCredentials(email, password))) {
          setError("Mot de passe de démonstration incorrect. Utilisez les identifiants affichés ci-dessous.");
          return;
        }
        startDemoSession();
        await navigate({ to: "/app/$page", params: { page: "tableau-de-bord" }, replace: true });
        return;
      }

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
          : "Ce compte n'est pas encore activé. Contactez l'administrateur WANDA FROID.");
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
          : "Aucun rôle n'est attribué à ce compte. Contactez l'administrateur WANDA FROID.");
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
        {import.meta.env.DEV && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
          <p className="font-semibold">Accès de démonstration</p>
          <p className="mt-1">E-mail : <strong>{DEMO_EMAIL}</strong></p>
          <p>Mot de passe : <strong>WandaDemo2026!</strong></p>
          <p className="mt-2 text-xs text-sky-800">Données fictives enregistrées uniquement dans ce navigateur. Aucun compte Supabase n'est créé.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3 w-full border-sky-300 bg-white" onClick={() => { setEmail(DEMO_EMAIL); setPassword("WandaDemo2026!"); setError(""); }}>
            Remplir les identifiants de démonstration
          </Button>
        </div>
        )}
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
