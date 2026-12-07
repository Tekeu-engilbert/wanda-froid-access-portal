import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type ClientType = "professionnel" | "particulier";
const queryKey = ["business", "clients"] as const;

export function RealClientsList() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("tous");
  const [status, setStatus] = useState("actif");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ display_name: "", client_type: "professionnel" as ClientType, contact_name: "", phone: "", email: "", billing_address: "", billing_postal_code: "", billing_city: "" });

  const clientsQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*").order("display_name", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const createClient = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Session expirée. Reconnectez-vous.");
      const { data, error } = await supabase.from("clients").insert({
        ...form,
        legal_name: null,
        notes: null,
        created_by: auth.user.id,
      }).select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      setForm({ display_name: "", client_type: "professionnel", contact_name: "", phone: "", email: "", billing_address: "", billing_postal_code: "", billing_city: "" });
      setShowForm(false);
      toast.success("Fiche client enregistrée dans la base WANDA FROID.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer le client."),
  });

  const rows = useMemo(() => (clientsQuery.data ?? []).filter((client) => {
    const matchesType = type === "tous" || client.client_type === type;
    const matchesStatus = status === "tous" || client.status === status;
    const haystack = [client.display_name, client.legal_name, client.contact_name, client.phone, client.email, client.billing_city].filter(Boolean).join(" ").toLocaleLowerCase("fr-FR");
    return matchesType && matchesStatus && (!query.trim() || haystack.includes(query.trim().toLocaleLowerCase("fr-FR")));
  }), [clientsQuery.data, query, status, type]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div><h1 className="truncate text-2xl font-bold text-navy sm:text-3xl">Clients</h1><p className="mt-1 text-sm text-muted-foreground">Référentiel partagé des particuliers et professionnels.</p></div>
        <Button onClick={() => setShowForm((value) => !value)}><Plus className="h-4 w-4" /><span className="hidden sm:inline">{showForm ? "Fermer" : "Nouveau client"}</span><span className="sm:hidden">{showForm ? "Fermer" : "Nouveau"}</span></Button>
      </div>
      {showForm && <Card><CardContent className="p-5">
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!form.display_name.trim() || !form.phone.trim()) { toast.error("Le nom du client et le téléphone sont obligatoires."); return; } if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { toast.error("L'adresse e-mail n'est pas valide."); return; } createClient.mutate(); }}>
          <div className="space-y-2"><Label>Nom affiché *</Label><Input required maxLength={180} value={form.display_name} onChange={(event) => setForm({ ...form, display_name: event.target.value })} /></div>
          <div className="space-y-2"><Label>Type de client *</Label><Select value={form.client_type} onValueChange={(value) => setForm({ ...form, client_type: value as ClientType })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="professionnel">Professionnel</SelectItem><SelectItem value="particulier">Particulier</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label>Contact principal</Label><Input value={form.contact_name} onChange={(event) => setForm({ ...form, contact_name: event.target.value })} /></div>
          <div className="space-y-2"><Label>Téléphone *</Label><Input required maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></div>
          <div className="space-y-2"><Label>E-mail</Label><Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></div>
          <div className="space-y-2"><Label>Adresse de facturation</Label><Input value={form.billing_address} onChange={(event) => setForm({ ...form, billing_address: event.target.value })} /></div>
          <div className="space-y-2"><Label>Code postal</Label><Input value={form.billing_postal_code} onChange={(event) => setForm({ ...form, billing_postal_code: event.target.value })} /></div>
          <div className="space-y-2"><Label>Ville</Label><Input value={form.billing_city} onChange={(event) => setForm({ ...form, billing_city: event.target.value })} /></div>
          <div className="flex items-end gap-2 sm:col-span-2"><Button type="submit" disabled={createClient.isPending}>{createClient.isPending ? "Enregistrement…" : "Enregistrer le client"}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={createClient.isPending}>Annuler</Button></div>
        </form>
      </CardContent></Card>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher par nom, contact, téléphone, ville…" aria-label="Rechercher un client" className="bg-card pl-8" /></div>
        <Select value={type} onValueChange={setType}><SelectTrigger aria-label="Filtrer les clients par type" className="bg-card sm:w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tous">Tous les types</SelectItem><SelectItem value="professionnel">Professionnels</SelectItem><SelectItem value="particulier">Particuliers</SelectItem></SelectContent></Select>\n        <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filtrer les clients par statut" className="bg-card sm:w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="actif">Clients actifs</SelectItem><SelectItem value="archive">Clients archivés</SelectItem><SelectItem value="tous">Tous les statuts</SelectItem></SelectContent></Select>
      </div>
      {clientsQuery.isPending ? <Card><CardContent className="p-8 text-center text-muted-foreground">Chargement des clients…</CardContent></Card> :
       clientsQuery.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p className="font-semibold">Impossible de charger les clients.</p><p className="text-sm text-muted-foreground">{clientsQuery.error instanceof Error ? clientsQuery.error.message : "Vérifiez votre connexion et vos droits."}</p><Button variant="outline" onClick={() => void clientsQuery.refetch()}>Réessayer</Button></CardContent></Card> :
       <><p className="text-sm text-muted-foreground">{rows.length} client{rows.length > 1 ? "s" : ""} · données synchronisées</p><Card className="divide-y overflow-hidden p-0">
         {rows.length === 0 && <p className="p-8 text-center text-muted-foreground">{clientsQuery.data?.length ? "Aucun client ne correspond à la recherche." : "Aucun client enregistré. Ajoutez votre premier client."}</p>}
         {rows.map((client) => <Link key={client.id} to="/app/clients/$id" params={{ id: client.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-muted/60">
           <div className="min-w-0"><p className="truncate font-medium text-navy">{client.display_name}</p><p className="truncate text-sm text-muted-foreground">{client.client_type === "professionnel" ? "Professionnel" : "Particulier"} · {client.billing_city || "Ville non renseignée"} · {client.phone}</p></div><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{client.status === "actif" ? "Actif" : "Archivé"}</span><ChevronRight className="h-4 w-4 text-muted-foreground" /></div>
         </Link>)}
       </Card></>}
    </div>
  );
}
