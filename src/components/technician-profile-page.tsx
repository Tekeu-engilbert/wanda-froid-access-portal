import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Mail, Phone, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

type Profile = {
  id: string;
  prenom: string | null;
  nom: string | null;
  telephone: string | null;
  actif: boolean;
  created_at: string;
};

export function TechnicianProfilePage() {
  const { role } = useRole();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState({ prenom: "", nom: "", telephone: "" });

  const account = useQuery({
    queryKey: ["auth", "technician-profile-account"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error("Session expirée. Reconnectez-vous.");
      return data.user;
    },
  });

  const profile = useQuery({
    queryKey: ["business", "technician-profile", account.data?.id],
    enabled: Boolean(account.data?.id),
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles")
        .select("id,prenom,nom,telephone,actif,created_at")
        .eq("id", account.data!.id)
        .maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });

  useEffect(() => {
    if (profile.data) {
      setDraft({
        prenom: profile.data.prenom ?? "",
        nom: profile.data.nom ?? "",
        telephone: profile.data.telephone ?? "",
      });
    }
  }, [profile.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!account.data?.id) throw new Error("Session expirée. Reconnectez-vous.");
      if (role !== "technicien") throw new Error("Cette fiche est réservée au profil technicien.");
      const prenom = draft.prenom.trim();
      const nom = draft.nom.trim();
      const telephone = draft.telephone.trim();
      if (prenom.length < 2 || nom.length < 2) {
        throw new Error("Le prénom et le nom doivent comporter au moins deux caractères.");
      }
      if (prenom.length > 80 || nom.length > 80 || telephone.length > 40) {
        throw new Error("Une des informations dépasse la longueur autorisée.");
      }
      const { data, error } = await (supabase as any)
        .from("profiles")
        .update({ prenom, nom, telephone: telephone || null })
        .eq("id", account.data.id)
        .select("id,prenom,nom,telephone,actif,created_at")
        .single();
      if (error) throw error;
      return data as Profile;
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(["business", "technician-profile", saved.id], saved);
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      toast.success("Votre profil a été mis à jour.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Enregistrement impossible."),
  });

  const loading = account.isPending || profile.isPending;
  const failed = account.isError || profile.isError;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="space-y-1">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><UserRound className="h-4 w-4" />Espace technicien</p>
        <h1 className="text-3xl font-bold text-navy">Mon profil</h1>
        <p className="text-sm text-muted-foreground">Gérez les informations de contact rattachées à votre compte dans cette entreprise.</p>
      </div>

      {loading ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement de votre profil…</CardContent></Card>
      ) : failed ? (
        <Card><CardContent className="p-8 text-center text-sm text-destructive">Impossible de charger votre profil. Vérifiez votre connexion et réessayez.</CardContent></Card>
      ) : !profile.data ? (
        <Card><CardContent className="space-y-2 p-8 text-center">
          <h2 className="font-semibold text-navy">Fiche utilisateur non initialisée</h2>
          <p className="text-sm text-muted-foreground">Aucune fiche de profil n’est associée à ce compte. L’administrateur doit vérifier son activation avant toute modification.</p>
        </CardContent></Card>
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle>Informations personnelles</CardTitle>
              <BadgeCheck className={"h-5 w-5 " + (profile.data.actif ? "text-emerald-600" : "text-amber-600")} />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="technician-first-name">Prénom *</Label>
                  <Input id="technician-first-name" maxLength={80} value={draft.prenom} onChange={(event) => setDraft((state) => ({ ...state, prenom: event.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="technician-last-name">Nom *</Label>
                  <Input id="technician-last-name" maxLength={80} value={draft.nom} onChange={(event) => setDraft((state) => ({ ...state, nom: event.target.value }))} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="technician-phone">Téléphone professionnel ou de contact</Label>
                  <Input id="technician-phone" type="tel" autoComplete="tel" maxLength={40} value={draft.telephone} onChange={(event) => setDraft((state) => ({ ...state, telephone: event.target.value }))} placeholder="Numéro de téléphone" />
                </div>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="flex items-center gap-2 text-sm font-medium"><Mail className="h-4 w-4 text-muted-foreground" />Adresse e-mail du compte</div>
                <p className="mt-1 break-all text-sm text-muted-foreground">{account.data?.email ?? "Adresse non disponible"}</p>
                <p className="mt-1 text-xs text-muted-foreground">L’adresse de connexion n’est pas modifiable depuis cette page.</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">État du compte : {profile.data.actif ? "Actif" : "Inactif"}</span>
                <Button onClick={() => save.mutate()} disabled={save.isPending || !profile.data.actif}>
                  <Save className="mr-2 h-4 w-4" />{save.isPending ? "Enregistrement…" : "Enregistrer mon profil"}
                </Button>
              </div>
              {!profile.data.actif && <p className="text-sm text-amber-700">Votre profil est désactivé. Contactez l’administrateur.</p>}
            </CardContent>
          </Card>
          <Card><CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
            <Phone className="mt-0.5 h-4 w-4 shrink-0" />
            Seuls votre prénom, votre nom et votre téléphone sont modifiables ici. Votre identifiant, vos rôles et l’état d’activation restent gérés par l’administration.
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
