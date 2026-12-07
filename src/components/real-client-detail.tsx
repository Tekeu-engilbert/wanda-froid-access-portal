import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MapPin, Plus, Pencil, Archive, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { canManageBusinessRecords } from "@/lib/role-access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RealClientDetail({ id }: { id: string }) {
  const { roles } = useRole();
  const canManage = canManageBusinessRecords(roles);
  const qc = useQueryClient();
  const [showSiteForm, setShowSiteForm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteEdit, setSiteEdit] = useState({ name: "", address: "", postal_code: "", city: "", contact_name: "", contact_phone: "", access_instructions: "", is_billing_site: false });
  const [editForm, setEditForm] = useState({ display_name: "", client_type: "professionnel", contact_name: "", phone: "", email: "", billing_address: "", billing_postal_code: "", billing_city: "" });
  const [site, setSite] = useState({ name: "", address: "", postal_code: "", city: "", contact_name: "", contact_phone: "" });
  const clientQuery = useQuery({
    queryKey: ["business", "clients", id],
    queryFn: async () => { const { data, error } = await supabase.from("clients").select("*").eq("id", id).maybeSingle(); if (error) throw error; if (!data) throw new Error("Fiche client introuvable ou accès refusé."); return data; },
  });
  const sitesQuery = useQuery({
    queryKey: ["business", "sites", id],
    queryFn: async () => { const { data, error } = await supabase.from("client_sites").select("*").eq("client_id", id).order("name"); if (error) throw error; return data; },
    enabled: !!clientQuery.data,
  });
  const equipmentQuery = useQuery({
    queryKey: ["business", "equipments", "client", id],
    queryFn: async () => { const { data, error } = await supabase.from("equipments").select("*").eq("client_id", id).order("designation"); if (error) throw error; return data; },
    enabled: !!clientQuery.data,
  });
  const updateClient = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("clients").update({
        display_name: editForm.display_name.trim(), client_type: editForm.client_type as "professionnel" | "particulier",
        contact_name: editForm.contact_name.trim() || null, phone: editForm.phone.trim(), email: editForm.email.trim() || null,
        billing_address: editForm.billing_address.trim() || null, billing_postal_code: editForm.billing_postal_code.trim() || null,
        billing_city: editForm.billing_city.trim() || null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "clients", id] }); await qc.invalidateQueries({ queryKey: ["business", "clients"] }); setEditing(false); toast.success("Fiche client mise à jour."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de modifier le client."),
  });
  const toggleClientStatus = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("clients").update({ status: clientQuery.data?.status === "actif" ? "archive" : "actif" }).eq("id", id); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "clients", id] }); await qc.invalidateQueries({ queryKey: ["business", "clients"] }); toast.success("Statut du client mis à jour."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de modifier le statut."),
  });
  const updateSite = useMutation({
    mutationFn: async (siteId: string) => {
      const { error } = await supabase.from("client_sites").update({
        name: siteEdit.name.trim(), address: siteEdit.address.trim(), postal_code: siteEdit.postal_code.trim() || null,
        city: siteEdit.city.trim(), contact_name: siteEdit.contact_name.trim() || null,
        contact_phone: siteEdit.contact_phone.trim() || null, access_instructions: siteEdit.access_instructions.trim() || null,
        is_billing_site: siteEdit.is_billing_site,
      }).eq("id", siteId).eq("client_id", id);
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "sites", id] }); setEditingSiteId(null); toast.success("Site mis à jour."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de modifier le site."),
  });
  const toggleSiteStatus = useMutation({
    mutationFn: async (item: { id: string; status: string }) => {
      const { error } = await supabase.from("client_sites").update({ status: item.status === "actif" ? "archive" : "actif" }).eq("id", item.id).eq("client_id", id);
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "sites", id] }); toast.success("Statut du site mis à jour."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de modifier le statut du site."),
  });
  const beginSiteEdit = (item: NonNullable<typeof sitesQuery.data>[number]) => {
    setSiteEdit({ name: item.name, address: item.address, postal_code: item.postal_code ?? "", city: item.city, contact_name: item.contact_name ?? "", contact_phone: item.contact_phone ?? "", access_instructions: item.access_instructions ?? "", is_billing_site: item.is_billing_site });
    setEditingSiteId(item.id);
  };
  const createSite = useMutation({
    mutationFn: async () => { const { data, error } = await supabase.from("client_sites").insert({ client_id: id, ...site }).select("*").single(); if (error) throw error; return data; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "sites", id] }); setSite({ name: "", address: "", postal_code: "", city: "", contact_name: "", contact_phone: "" }); setShowSiteForm(false); toast.success("Site enregistré dans la fiche du client."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer le site."),
  });

  if (clientQuery.isPending) return <p className="p-6 text-muted-foreground">Chargement de la fiche client…</p>;
  if (clientQuery.isError || !clientQuery.data) return <Card><CardContent className="space-y-3 p-8"><p className="font-semibold">Fiche client inaccessible</p><p className="text-sm text-muted-foreground">{clientQuery.error instanceof Error ? clientQuery.error.message : "Vérifiez vos droits ou réessayez."}</p><Button variant="outline" onClick={() => void clientQuery.refetch()}>Réessayer</Button></CardContent></Card>;
  const client = clientQuery.data;
  const beginEdit = () => { setEditForm({ display_name: client.display_name, client_type: client.client_type, contact_name: client.contact_name ?? "", phone: client.phone, email: client.email ?? "", billing_address: client.billing_address ?? "", billing_postal_code: client.billing_postal_code ?? "", billing_city: client.billing_city ?? "" }); setEditing(true); };

  return <div className="space-y-5">
    <Link to="/app/clients" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Retour aux clients</Link>
    <Card><CardContent className="space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2"><h1 className="mr-2 text-2xl font-bold text-navy sm:text-3xl">{client.display_name}</h1><Badge variant="secondary">{client.client_type === "professionnel" ? "Professionnel" : "Particulier"}</Badge><Badge variant={client.status === "actif" ? "default" : "outline"}>{client.status === "actif" ? "Actif" : "Archivé"}</Badge>{canManage && <div className="ml-auto flex gap-2"><Button size="sm" variant="outline" onClick={beginEdit}><Pencil className="mr-1 h-4 w-4" />Modifier</Button><Button size="sm" variant="outline" disabled={toggleClientStatus.isPending} onClick={() => { const next = client.status === "actif" ? "archiver" : "réactiver"; if (window.confirm(`Confirmer : ${next} ce client ?`)) toggleClientStatus.mutate(); }}>{client.status === "actif" ? <Archive className="mr-1 h-4 w-4" /> : <RotateCcw className="mr-1 h-4 w-4" />}{client.status === "actif" ? "Archiver" : "Réactiver"}</Button></div>}</div>
      {canManage && editing && <form className="grid gap-3 border-t pt-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (editForm.display_name.trim().length < 2 || editForm.phone.trim().length < 3) { toast.error("Le nom et le téléphone doivent être renseignés."); return; } updateClient.mutate(); }}>
        <div className="space-y-1"><Label>Nom affiché *</Label><Input required maxLength={180} value={editForm.display_name} onChange={(e) => setEditForm({ ...editForm, display_name: e.target.value })} /></div>
        <div className="space-y-1"><Label>Type</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={editForm.client_type} onChange={(e) => setEditForm({ ...editForm, client_type: e.target.value })}><option value="professionnel">Professionnel</option><option value="particulier">Particulier</option></select></div>
        <div className="space-y-1"><Label>Contact</Label><Input value={editForm.contact_name} onChange={(e) => setEditForm({ ...editForm, contact_name: e.target.value })} /></div>
        <div className="space-y-1"><Label>Téléphone *</Label><Input required value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></div>
        <div className="space-y-1"><Label>E-mail</Label><Input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></div>
        <div className="space-y-1"><Label>Adresse de facturation</Label><Input value={editForm.billing_address} onChange={(e) => setEditForm({ ...editForm, billing_address: e.target.value })} /></div>
        <div className="space-y-1"><Label>Code postal</Label><Input value={editForm.billing_postal_code} onChange={(e) => setEditForm({ ...editForm, billing_postal_code: e.target.value })} /></div>
        <div className="space-y-1"><Label>Ville</Label><Input value={editForm.billing_city} onChange={(e) => setEditForm({ ...editForm, billing_city: e.target.value })} /></div>
        <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={updateClient.isPending}>{updateClient.isPending ? "Enregistrement…" : "Enregistrer les modifications"}</Button><Button type="button" variant="outline" disabled={updateClient.isPending} onClick={() => setEditing(false)}>Annuler</Button></div>
      </form>}
      <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <p><span className="text-muted-foreground">Contact :</span> {client.contact_name || "Non renseigné"}</p>
        <p><span className="text-muted-foreground">Téléphone :</span> <a href={`tel:${client.phone}`} className="underline">{client.phone}</a></p>
        <p><span className="text-muted-foreground">E-mail :</span> {client.email ? <a href={`mailto:${client.email}`} className="underline">{client.email}</a> : "Non renseigné"}</p>
        <p className="flex items-center gap-1"><MapPin className="h-4 w-4" />{[client.billing_address, client.billing_postal_code, client.billing_city].filter(Boolean).join(", ") || "Adresse non renseignée"}</p>
        {client.legal_name && <p><span className="text-muted-foreground">Raison sociale :</span> {client.legal_name}</p>}
      </div>
    </CardContent></Card>
    <div className="grid gap-5 lg:grid-cols-2">
      <Card><CardHeader className="flex flex-row items-center justify-between space-y-0"><CardTitle>Sites du client</CardTitle>{canManage && <Button size="sm" disabled={client.status !== "actif"} title={client.status !== "actif" ? "Réactivez le client pour ajouter un site." : undefined} onClick={() => setShowSiteForm((v) => !v)}><Plus className="mr-1 h-4 w-4" />Ajouter un site</Button>}</CardHeader><CardContent className="space-y-3">
        {canManage && showSiteForm && <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!site.name.trim() || !site.address.trim() || !site.city.trim()) { toast.error("Le nom, l'adresse et la ville du site sont obligatoires."); return; } createSite.mutate(); }}>
          <div className="space-y-1"><Label>Nom du site *</Label><Input required value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} /></div>
          <div className="space-y-1"><Label>Adresse *</Label><Input required value={site.address} onChange={(e) => setSite({ ...site, address: e.target.value })} /></div>
          <div className="space-y-1"><Label>Code postal</Label><Input value={site.postal_code} onChange={(e) => setSite({ ...site, postal_code: e.target.value })} /></div>
          <div className="space-y-1"><Label>Ville *</Label><Input required value={site.city} onChange={(e) => setSite({ ...site, city: e.target.value })} /></div>
          <div className="space-y-1"><Label>Contact sur site</Label><Input value={site.contact_name} onChange={(e) => setSite({ ...site, contact_name: e.target.value })} /></div>
          <div className="space-y-1"><Label>Téléphone sur site</Label><Input value={site.contact_phone} onChange={(e) => setSite({ ...site, contact_phone: e.target.value })} /></div>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={createSite.isPending}>{createSite.isPending ? "Enregistrement…" : "Enregistrer le site"}</Button><Button type="button" variant="outline" onClick={() => setShowSiteForm(false)} disabled={createSite.isPending}>Annuler</Button></div>
        </form>}
        {sitesQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des sites…</p> : sitesQuery.isError ? <Button variant="outline" onClick={() => void sitesQuery.refetch()}>Réessayer le chargement des sites</Button> : sitesQuery.data?.length ? sitesQuery.data.map((item) => <div key={item.id} className="space-y-3 rounded-lg border p-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{item.name}</p><Badge variant={item.status === "actif" ? "default" : "outline"}>{item.status === "actif" ? "Actif" : "Archivé"}</Badge>{item.is_billing_site && <Badge variant="secondary">Site de facturation</Badge>}</div><p className="text-sm text-muted-foreground">{item.address}, {item.postal_code} {item.city}</p>{item.contact_name && <p className="text-xs text-muted-foreground">{item.contact_name}{item.contact_phone ? ` · ${item.contact_phone}` : ""}</p>}</div>
            {canManage && <div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => beginSiteEdit(item)}><Pencil className="mr-1 h-3.5 w-3.5" />Modifier</Button><Button size="sm" variant="outline" disabled={toggleSiteStatus.isPending} onClick={() => { const next = item.status === "actif" ? "archiver" : "réactiver"; if (window.confirm(`Confirmer : ${next} le site « ${item.name} » ?`)) toggleSiteStatus.mutate({ id: item.id, status: item.status }); }}>{item.status === "actif" ? <Archive className="mr-1 h-3.5 w-3.5" /> : <RotateCcw className="mr-1 h-3.5 w-3.5" />}{item.status === "actif" ? "Archiver" : "Réactiver"}</Button></div>}
          </div>
          {canManage && editingSiteId === item.id && <form className="grid gap-3 border-t pt-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (siteEdit.name.trim().length < 2 || !siteEdit.address.trim() || !siteEdit.city.trim()) { toast.error("Le nom, l'adresse et la ville sont obligatoires."); return; } updateSite.mutate(item.id); }}>
            <div className="space-y-1"><Label>Nom du site *</Label><Input required value={siteEdit.name} onChange={(e) => setSiteEdit({ ...siteEdit, name: e.target.value })} /></div>
            <div className="space-y-1"><Label>Adresse *</Label><Input required value={siteEdit.address} onChange={(e) => setSiteEdit({ ...siteEdit, address: e.target.value })} /></div>
            <div className="space-y-1"><Label>Code postal</Label><Input value={siteEdit.postal_code} onChange={(e) => setSiteEdit({ ...siteEdit, postal_code: e.target.value })} /></div>
            <div className="space-y-1"><Label>Ville *</Label><Input required value={siteEdit.city} onChange={(e) => setSiteEdit({ ...siteEdit, city: e.target.value })} /></div>
            <div className="space-y-1"><Label>Contact sur site</Label><Input value={siteEdit.contact_name} onChange={(e) => setSiteEdit({ ...siteEdit, contact_name: e.target.value })} /></div>
            <div className="space-y-1"><Label>Téléphone sur site</Label><Input value={siteEdit.contact_phone} onChange={(e) => setSiteEdit({ ...siteEdit, contact_phone: e.target.value })} /></div>
            <div className="space-y-1 sm:col-span-2"><Label>Consignes d'accès</Label><Input value={siteEdit.access_instructions} onChange={(e) => setSiteEdit({ ...siteEdit, access_instructions: e.target.value })} /></div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={siteEdit.is_billing_site} onChange={(e) => setSiteEdit({ ...siteEdit, is_billing_site: e.target.checked })} />Utiliser comme site de facturation</label>
            <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={updateSite.isPending}>{updateSite.isPending ? "Enregistrement…" : "Enregistrer le site"}</Button><Button type="button" variant="outline" disabled={updateSite.isPending} onClick={() => setEditingSiteId(null)}>Annuler</Button></div>
          </form>}
        </div>) : <p className="text-sm text-muted-foreground">Aucun site enregistré pour ce client.</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Équipements rattachés</CardTitle></CardHeader><CardContent className="space-y-3">
        {equipmentQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des équipements…</p> : equipmentQuery.isError ? <Button variant="outline" onClick={() => void equipmentQuery.refetch()}>Réessayer le chargement des équipements</Button> : equipmentQuery.data?.length ? equipmentQuery.data.map((item) => <Link key={item.id} to="/app/equipements/$id" params={{ id: item.id }} className="block rounded-lg border p-3 hover:bg-muted/50"><p className="font-medium">{item.designation}</p><p className="text-sm text-muted-foreground">{item.asset_code} · {item.brand || "Marque non renseignée"} · {item.status}</p></Link>) : <p className="text-sm text-muted-foreground">Aucun équipement rattaché à ce client.</p>}
      </CardContent></Card>
    </div>
  </div>;
}
