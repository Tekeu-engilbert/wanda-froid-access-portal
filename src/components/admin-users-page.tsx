import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Pencil, RefreshCw, Search, ShieldCheck, UserRound, UserX, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { roleLabels, type Role } from "@/lib/menus";

type Profile = {
  id: string;
  prenom: string | null;
  nom: string | null;
  telephone: string | null;
  actif: boolean;
  created_at: string;
  email: string;
  email_confirmed_at: string | null;
  invited_at: string | null;
  last_sign_in_at: string | null;
  roles: Role[];
};

type UserRole = { user_id: string; role: Role };

const roleOptions: Role[] = ["admin", "technicien", "secretaire", "employe", "client"];

function displayName(profile: Profile) {
  const name = [profile.prenom, profile.nom].filter(Boolean).join(" ").trim();
  return name || "Utilisateur sans nom renseigné";
}

export function AdminUsersPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [filter, setFilter] = useState("tous");
  const [searchTerm, setSearchTerm] = useState("");
  const [editingProfileId, setEditingProfileId] = useState("");
  const [editPrenom, setEditPrenom] = useState("");
  const [editNom, setEditNom] = useState("");
  const [editTelephone, setEditTelephone] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePrenom, setInvitePrenom] = useState("");
  const [inviteNom, setInviteNom] = useState("");
  const [inviteTelephone, setInviteTelephone] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("technicien");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    const [{ data: authData, error: authError }, { data, error }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.functions.invoke("admin-user-management", { body: { action: "list-users" } }),
    ]);
    if (authError || error || data?.error) {
      setLoading(false);
      toast.error(data?.error || "Impossible de charger les comptes. Vérifiez vos droits administrateur.");
      return;
    }
    const users = (data?.users ?? []) as Profile[];
    setCurrentUserId(authData.user?.id ?? "");
    setProfiles(users);
    setUserRoles(users.flatMap((user) => user.roles.map((role) => ({ user_id: user.id, role }))));
    setLoading(false);
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const rolesByUser = useMemo(() => {
    const map = new Map<string, Role[]>();
    for (const item of userRoles) map.set(item.user_id, [...(map.get(item.user_id) ?? []), item.role]);
    return map;
  }, [userRoles]);

  const activeAdminCount = profiles.filter((profile) => profile.actif && (rolesByUser.get(profile.id) ?? []).includes("admin")).length;
  const visibleProfiles = profiles.filter((profile) => {
    if (filter === "actifs" && !profile.actif) return false;
    if (filter === "inactifs" && profile.actif) return false;
    const query = searchTerm.trim().toLocaleLowerCase();
    if (!query) return true;
    const haystack = [displayName(profile), profile.email, profile.telephone ?? "", ...(rolesByUser.get(profile.id) ?? [])].join(" ").toLocaleLowerCase();
    return haystack.includes(query);
  });

  async function inviteUser() {
    if (!inviteEmail.trim() || !invitePrenom.trim() || !inviteNom.trim()) {
      toast.error("Renseignez l'e-mail, le prénom et le nom du collaborateur.");
      return;
    }
    setBusyKey("invite");
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-management", {
        body: {
          email: inviteEmail.trim(),
          prenom: invitePrenom.trim(),
          nom: inviteNom.trim(),
          telephone: inviteTelephone.trim(),
          role: inviteRole,
        },
      });
      if (error || data?.error) {
        toast.error(data?.error || error?.message || "Impossible d'envoyer l'invitation.");
        return;
      }
      toast.success(data?.message || "Invitation envoyée.");
      setInviteEmail("");
      setInvitePrenom("");
      setInviteNom("");
      setInviteTelephone("");
      setInviteRole("technicien");
      await loadUsers();
    } catch {
      toast.error("Le service d'invitation est momentanément indisponible.");
    } finally {
      setBusyKey("");
    }
  }

  function startEditing(profile: Profile) {
    setEditingProfileId(profile.id);
    setEditPrenom(profile.prenom ?? "");
    setEditNom(profile.nom ?? "");
    setEditTelephone(profile.telephone ?? "");
  }

  async function saveProfile(profile: Profile) {
    setBusyKey(`edit:${profile.id}`);
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-management", {
        body: { action: "update-profile", user_id: profile.id, prenom: editPrenom, nom: editNom, telephone: editTelephone },
      });
      if (error || data?.error) {
        toast.error(data?.error || "Impossible d'enregistrer le profil.");
        return;
      }
      toast.success(data?.message || "Profil mis à jour.");
      setEditingProfileId("");
      await loadUsers();
    } catch {
      toast.error("Le service de gestion des profils est indisponible.");
    } finally {
      setBusyKey("");
    }
  }

  async function toggleActive(profile: Profile, nextActive: boolean) {
    if (profile.id === currentUserId) {
      toast.error("Vous ne pouvez pas désactiver votre propre compte.");
      return;
    }
    const roles = rolesByUser.get(profile.id) ?? [];
    if (!nextActive && profile.actif && roles.includes("admin") && activeAdminCount <= 1) {
      toast.error("Impossible de désactiver le dernier administrateur actif.");
      return;
    }
    setBusyKey(profile.id);
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-management", {
        body: { action: "set-active", user_id: profile.id, active: nextActive },
      });
      if (error || data?.error) {
        toast.error(data?.error || "La modification du statut a été refusée.");
      } else {
        setProfiles((items) => items.map((item) => item.id === profile.id ? { ...item, actif: nextActive } : item));
        toast.success(data?.message || (nextActive ? "Compte activé." : "Compte désactivé."));
      }
    } catch {
      toast.error("Le service de gestion des comptes est momentanément indisponible.");
    } finally {
      setBusyKey("");
    }
  }

  async function changeRole(profile: Profile, role: Role, action: "add" | "remove") {
    if (profile.id === currentUserId) {
      toast.error("Pour votre propre compte, gérez les rôles depuis un autre compte administrateur.");
      return;
    }
    const existing = rolesByUser.get(profile.id) ?? [];
    if (action === "remove" && role === "admin" && existing.includes("admin") && profile.actif && activeAdminCount <= 1) {
      toast.error("Il faut conserver au moins un administrateur actif.");
      return;
    }
    if (action === "remove" && existing.length <= 1) {
      toast.error("Un compte doit conserver au moins un rôle. Désactivez-le plutôt si nécessaire.");
      return;
    }
    setBusyKey(`${profile.id}:${role}`);
    const result = action === "add"
      ? await supabase.from("user_roles").insert({ user_id: profile.id, role })
      : await supabase.from("user_roles").delete().eq("user_id", profile.id).eq("role", role);
    if (result.error) {
      toast.error("La modification du rôle a été refusée. Vérifiez les règles d'accès.");
    } else {
      await loadUsers();
      toast.success(action === "add" ? `Rôle ${roleLabels[role]} attribué.` : `Rôle ${roleLabels[role]} retiré.`);
    }
    setBusyKey("");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">Gestion des utilisateurs</h1>
          <p className="mt-1 text-sm text-muted-foreground">Comptes, rôles et accès enregistrés dans Supabase.</p>
        </div>
        <Button variant="outline" onClick={() => void loadUsers()} disabled={loading || !!busyKey}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold text-navy">Inviter un collaborateur</h2>
            <p className="mt-1 text-sm text-muted-foreground">Un lien d'activation sera envoyé par e-mail. Le collaborateur définira lui-même son mot de passe.</p>
          </div>
          <form
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            onSubmit={(event) => { event.preventDefault(); void inviteUser(); }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Adresse e-mail *</Label>
              <Input id="invite-email" type="email" autoComplete="email" required value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="collaborateur@exemple.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-prenom">Prénom *</Label>
              <Input id="invite-prenom" required maxLength={80} value={invitePrenom} onChange={(event) => setInvitePrenom(event.target.value)} placeholder="Prénom" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-nom">Nom *</Label>
              <Input id="invite-nom" required maxLength={100} value={inviteNom} onChange={(event) => setInviteNom(event.target.value)} placeholder="Nom" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-telephone">Téléphone</Label>
              <Input id="invite-telephone" type="tel" maxLength={40} value={inviteTelephone} onChange={(event) => setInviteTelephone(event.target.value)} placeholder="Téléphone (facultatif)" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Rôle à attribuer *</Label>
              <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as Role)}>
                <SelectTrigger id="invite-role"><SelectValue /></SelectTrigger>
                <SelectContent>{roleOptions.map((role) => <SelectItem key={role} value={role}>{roleLabels[role]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={!!busyKey || loading}>
                {busyKey === "invite" ? "Envoi en cours…" : "Envoyer l'invitation"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
        <p className="font-semibold">Sécurité des comptes</p>
        <p className="mt-1">Les invitations et l'attribution initiale des rôles sont effectuées depuis cette page. Chaque collaborateur active son compte avec le lien reçu par e-mail et définit son propre mot de passe. Les changements de rôles et de statut sont contrôlés par Supabase ; le dernier administrateur actif ne peut pas être retiré ou désactivé.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Comptes enregistrés</p><p className="mt-1 text-2xl font-bold text-navy">{loading ? "…" : profiles.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Comptes actifs</p><p className="mt-1 text-2xl font-bold text-navy">{loading ? "…" : profiles.filter((p) => p.actif).length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Administrateurs actifs</p><p className="mt-1 text-2xl font-bold text-navy">{loading ? "…" : activeAdminCount}</p></CardContent></Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-navy">Comptes et permissions</p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <div className="relative min-w-0 sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Rechercher un collaborateur" className="pl-9" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Nom, e-mail, téléphone ou rôle…" />
          </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les comptes</SelectItem>
            <SelectItem value="actifs">Comptes actifs</SelectItem>
            <SelectItem value="inactifs">Comptes désactivés</SelectItem>
          </SelectContent>
        </Select>
        </div>
      </div>

      {loading ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Chargement des comptes…</CardContent></Card>
      ) : visibleProfiles.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Aucun compte dans cette catégorie.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {visibleProfiles.map((profile) => {
            const assigned = rolesByUser.get(profile.id) ?? [];
            const isSelf = profile.id === currentUserId;
            return (
              <Card key={profile.id}>
                <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/30 text-primary"><UserRound className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-navy">{displayName(profile)}</p>
                        {isSelf && <Badge variant="outline">Votre compte</Badge>}
                        <Badge variant={profile.actif ? "default" : "destructive"}>{profile.actif ? "Actif" : "Désactivé"}</Badge>
                      </div>
                      <p className="mt-1 break-all text-sm text-muted-foreground">{profile.email || "Adresse e-mail non disponible"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{profile.telephone || "Téléphone non renseigné"} · Créé le {new Date(profile.created_at).toLocaleDateString("fr-FR")}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant={profile.email_confirmed_at ? "default" : "outline"}>
                          {profile.email_confirmed_at ? "E-mail confirmé" : profile.invited_at ? "Invitation envoyée" : "Activation en attente"}
                        </Badge>
                        {profile.last_sign_in_at && <span className="text-xs text-muted-foreground">Dernière connexion : {new Date(profile.last_sign_in_at).toLocaleDateString("fr-FR")}</span>}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {assigned.length ? assigned.map((role) => <Badge key={role} variant="secondary">{roleLabels[role]}</Badge>) : <Badge variant="destructive">Aucun rôle attribué</Badge>}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <Button size="sm" variant="outline" disabled={!!busyKey} onClick={() => editingProfileId === profile.id ? setEditingProfileId("") : startEditing(profile)}>
                      {editingProfileId === profile.id ? <><X className="mr-1 h-4 w-4" /> Fermer</> : <><Pencil className="mr-1 h-4 w-4" /> Modifier</>}
                    </Button>
                    <Select
                      value=""
                      onValueChange={(value) => {
                        const role = value as Role;
                        if (roleOptions.includes(role) && !assigned.includes(role)) void changeRole(profile, role, "add");
                      }}
                      disabled={!!busyKey || isSelf || !profile.actif}
                    >
                      <SelectTrigger className="w-48"><SelectValue placeholder="Attribuer un rôle…" /></SelectTrigger>
                      <SelectContent>{roleOptions.filter((role) => !assigned.includes(role)).map((role) => <SelectItem key={role} value={role}>{roleLabels[role]}</SelectItem>)}</SelectContent>
                    </Select>
                    {assigned.map((role) => (
                      <Button key={role} size="sm" variant="outline" disabled={!!busyKey || isSelf || (role === "admin" && profile.actif && activeAdminCount <= 1)} onClick={() => void changeRole(profile, role, "remove")}>
                        Retirer {roleLabels[role]}
                      </Button>
                    ))}
                    <div className="flex items-center gap-2 rounded-md border px-3 py-2">
                      {profile.actif ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <UserX className="h-4 w-4 text-muted-foreground" />}
                      <span className="text-sm">Actif</span>
                      <Switch checked={profile.actif} disabled={!!busyKey || isSelf || (profile.actif && assigned.includes("admin") && activeAdminCount <= 1)} onCheckedChange={(checked) => void toggleActive(profile, checked)} aria-label={`Activer ou désactiver ${displayName(profile)}`} />
                    </div>
                  </div>
                  {editingProfileId === profile.id && (
                    <form className="grid gap-3 rounded-md border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void saveProfile(profile); }}>
                      <div className="space-y-1"><Label htmlFor={`edit-first-${profile.id}`}>Prénom</Label><Input id={`edit-first-${profile.id}`} required maxLength={80} value={editPrenom} onChange={(event) => setEditPrenom(event.target.value)} /></div>
                      <div className="space-y-1"><Label htmlFor={`edit-last-${profile.id}`}>Nom</Label><Input id={`edit-last-${profile.id}`} required maxLength={100} value={editNom} onChange={(event) => setEditNom(event.target.value)} /></div>
                      <div className="space-y-1"><Label htmlFor={`edit-phone-${profile.id}`}>Téléphone</Label><Input id={`edit-phone-${profile.id}`} type="tel" maxLength={40} value={editTelephone} onChange={(event) => setEditTelephone(event.target.value)} /></div>
                      <div className="flex items-end"><Button type="submit" className="w-full" disabled={busyKey === `edit:${profile.id}`}>{busyKey === `edit:${profile.id}` ? "Enregistrement…" : "Enregistrer"}</Button></div>
                    </form>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Les changements sont soumis aux règles RLS de Supabase. Votre propre compte et le dernier administrateur actif sont protégés contre une suppression accidentelle de leurs accès.</p>
    </div>
  );
}
