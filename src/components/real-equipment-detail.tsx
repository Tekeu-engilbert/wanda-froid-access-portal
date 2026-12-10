import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Pencil, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { canManageCustomerRecords } from "@/lib/role-access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EquipmentPartUsageHistory } from "@/components/spare-parts-tracking";
import { usePublicCompanyIdentity } from "@/lib/use-public-company-identity";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { getBusinessTimeZone } from "@/lib/business-time";

export function RealEquipmentDetail({ id }: { id: string }) {
  const company = usePublicCompanyIdentity();
  useCompanyTimezone();
  const { roles } = useRole();
  const canManage = canManageCustomerRecords(roles);
  const qc = useQueryClient();
  const [showFluidForm, setShowFluidForm] = useState(false);
  const [editingFluidId, setEditingFluidId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ category: "", designation: "", brand: "", model: "", serial_number: "", capacity_kw: "", installation_date: "", status: "en_service", notes: "" });
  const [fluid, setFluid] = useState({ refrigerant_code: "", charge_kg: "", gwp: "", installed_at: "", change_reason: "" });
  const equipmentQuery = useQuery({ queryKey: ["business", "equipments", id], queryFn: async () => { const { data, error } = await supabase.from("equipments").select("id,client_id,site_id,asset_code,category,designation,brand,model,serial_number,capacity_kw,installation_date,status,created_at,updated_at").eq("id", id).maybeSingle(); if (error) throw error; if (!data) throw new Error("Équipement introuvable ou accès refusé."); return data; } });
  const fluidsQuery = useQuery({ queryKey: ["business", "equipment-fluids", id], enabled: !!equipmentQuery.data, queryFn: async () => { const { data, error } = await supabase.from("equipment_fluids").select("id,equipment_id,refrigerant_code,charge_kg,gwp,co2e_tonnes,installed_at,recovered_kg,created_at,updated_at").eq("equipment_id", id).order("created_at", { ascending: false }); if (error) throw error; return data; } });
  const equipment = equipmentQuery.data;
  const internalNotesQuery = useQuery({ queryKey: ["business", "equipment-internal-notes", id], enabled: canManage && !!equipment, queryFn: async () => { const { data, error } = await supabase.rpc("get_equipment_internal_notes", { p_equipment_id: id }); if (error) throw error; return data as string | null; } });
  const statusHistoryQuery = useQuery({ queryKey: ["business", "equipment-status-history", id], enabled: canManage && !!equipment, queryFn: async () => { const { data, error } = await supabase.rpc("list_equipment_status_history", { p_equipment_id: id }); if (error) throw error; return data; } });
  const clientQuery = useQuery({ queryKey: ["business", "clients", equipment?.client_id], enabled: !!equipment?.client_id, queryFn: async () => { const { data, error } = await supabase.from("clients").select("id,display_name").eq("id", equipment!.client_id).maybeSingle(); if (error) throw error; return data; } });
  const siteQuery = useQuery({ queryKey: ["business", "sites", equipment?.site_id], enabled: !!equipment?.site_id, queryFn: async () => { const { data, error } = await supabase.from("client_sites").select("id,name,city").eq("id", equipment!.site_id!).maybeSingle(); if (error) throw error; return data; } });
  const updateEquipment = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("equipments").update({
        category: editForm.category.trim(), designation: editForm.designation.trim(), brand: editForm.brand.trim() || null,
        model: editForm.model.trim() || null, serial_number: editForm.serial_number.trim() || null,
        capacity_kw: editForm.capacity_kw === "" ? null : Number(editForm.capacity_kw),
        installation_date: editForm.installation_date || null, status: editForm.status as "en_service" | "a_controler" | "hors_service" | "retire",
        notes: editForm.notes.trim() || null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "equipments", id] }); await qc.invalidateQueries({ queryKey: ["business", "equipment-internal-notes", id] }); await qc.invalidateQueries({ queryKey: ["business", "equipments"] }); await qc.invalidateQueries({ queryKey: ["business", "equipments", "client", equipment?.client_id] }); setEditing(false); toast.success("Équipement mis à jour."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de modifier l'équipement."),
  });
  const updateFluid = useMutation({
    mutationFn: async (fluidId: string) => {
      const { error } = await supabase.from("equipment_fluids").update({
        refrigerant_code: fluid.refrigerant_code.trim().toUpperCase(), charge_kg: Number(fluid.charge_kg),
        gwp: Number(fluid.gwp), installed_at: fluid.installed_at || null, change_reason: fluid.change_reason.trim(),
      }).eq("id", fluidId).eq("equipment_id", id);
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "equipment-fluids", id] }); setEditingFluidId(null); setFluid({ refrigerant_code: "", charge_kg: "", gwp: "", installed_at: "", change_reason: "" }); toast.success("Correction enregistrée avec son motif et sa traçabilité."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de corriger la charge."),
  });
  const beginFluidEdit = (item: NonNullable<typeof fluidsQuery.data>[number]) => {
    setFluid({ refrigerant_code: item.refrigerant_code, charge_kg: String(item.charge_kg), gwp: String(item.gwp), installed_at: item.installed_at ?? "", change_reason: "" });
    setEditingFluidId(item.id);
    setShowFluidForm(false);
  };
  const addFluid = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("equipment_fluids").insert({ equipment_id: id, refrigerant_code: fluid.refrigerant_code.trim().toUpperCase(), charge_kg: Number(fluid.charge_kg), gwp: Number(fluid.gwp), installed_at: fluid.installed_at || null }); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "equipment-fluids", id] }); setFluid({ refrigerant_code: "", charge_kg: "", gwp: "", installed_at: "", change_reason: "" }); setShowFluidForm(false); toast.success("Charge de fluide enregistrée. L'équivalent CO₂ est calculé par la base."); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer le fluide."),
  });

  if (equipmentQuery.isPending) return <p className="p-6 text-muted-foreground">Chargement de l'équipement…</p>;
  if (equipmentQuery.isError || !equipment) return <Card><CardContent className="space-y-3 p-8"><p className="font-semibold">Équipement inaccessible</p><p className="text-sm text-muted-foreground">{equipmentQuery.error instanceof Error ? equipmentQuery.error.message : "Vérifiez vos droits."}</p><Button variant="outline" onClick={() => void equipmentQuery.refetch()}>Réessayer</Button></CardContent></Card>;

  return <div className="space-y-5 print:space-y-0">
    <Link to="/app/equipements" className="print:hidden inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" />Retour aux équipements</Link>
    <div className="flex flex-wrap items-center gap-2 print:hidden"><h1 className="text-2xl font-bold text-navy sm:text-3xl">{equipment.designation}</h1><Badge variant="secondary">{equipment.asset_code}</Badge><Badge variant={equipment.status === "en_service" ? "default" : "outline"}>{equipment.status.replaceAll("_", " ")}</Badge><Button size="sm" variant="outline" className="ml-auto" onClick={() => window.print()}><Printer className="mr-1 h-4 w-4" />Imprimer la fiche</Button>{canManage && <Button size="sm" variant="outline" onClick={() => { setEditForm({ category: equipment.category, designation: equipment.designation, brand: equipment.brand ?? "", model: equipment.model ?? "", serial_number: equipment.serial_number ?? "", capacity_kw: equipment.capacity_kw === null ? "" : String(equipment.capacity_kw), installation_date: equipment.installation_date ?? "", status: equipment.status, notes: internalNotesQuery.data ?? "" }); setEditing(true); }}><Pencil className="mr-1 h-4 w-4" />Modifier</Button>}</div>
    <section className="hidden space-y-5 print:block">
      <div className="border-b pb-4"><p className="text-xl font-bold">{company.name} — Fiche équipement</p><p className="text-sm">Code équipement : {equipment.asset_code}</p><h2 className="mt-2 text-2xl font-bold">{equipment.designation}</h2><p className="text-sm">État : {equipment.status.replaceAll("_", " ")}</p></div>
      <div className="grid grid-cols-2 gap-3 text-sm"><div><strong>Client</strong><p>{clientQuery.data?.display_name || "Non disponible"}</p></div><div><strong>Site</strong><p>{siteQuery.data ? `${siteQuery.data.name} — ${siteQuery.data.city}` : "Non renseigné"}</p></div><div><strong>Catégorie</strong><p>{equipment.category}</p></div><div><strong>Marque / modèle</strong><p>{[equipment.brand, equipment.model].filter(Boolean).join(" / ") || "—"}</p></div><div><strong>N° de série</strong><p>{equipment.serial_number || "—"}</p></div><div><strong>Puissance</strong><p>{equipment.capacity_kw === null ? "—" : `${equipment.capacity_kw} kW`}</p></div><div><strong>Mise en service</strong><p>{equipment.installation_date || "—"}</p></div><div><strong>Notes</strong>{canManage ? <p>{internalNotesQuery.data || "—"}</p> : <p>Réservé à l’équipe de {company.name}</p>}</div></div>
      <div><h3 className="mb-2 font-bold">Historique des fluides frigorigènes</h3>{fluidsQuery.data?.length ? <table className="w-full border-collapse text-sm"><thead><tr><th className="border p-2 text-left">Fluide</th><th className="border p-2 text-left">Charge (kg)</th><th className="border p-2 text-left">PRG</th><th className="border p-2 text-left">Éq. CO₂ (t)</th><th className="border p-2 text-left">Date</th></tr></thead><tbody>{fluidsQuery.data.map((item) => <tr key={item.id}><td className="border p-2">{item.refrigerant_code}</td><td className="border p-2">{item.charge_kg}</td><td className="border p-2">{item.gwp}</td><td className="border p-2">{Number(item.co2e_tonnes).toLocaleString("fr-FR")}</td><td className="border p-2">{item.installed_at || "—"}</td></tr>)}</tbody></table> : <p className="text-sm">Aucune charge enregistrée.</p>}</div>
      <p className="border-t pt-3 text-xs text-muted-foreground">Document généré depuis le référentiel équipements de {company.name}. Vérifier les données techniques avant toute intervention.</p>
    </section>
    {canManage && editing && <Card className="print:hidden"><CardHeader><CardTitle>Modifier l'équipement</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (editForm.category.trim().length < 2 || editForm.designation.trim().length < 2 || (editForm.capacity_kw !== "" && (!Number.isFinite(Number(editForm.capacity_kw)) || Number(editForm.capacity_kw) < 0))) { toast.error("Vérifiez la catégorie, la désignation et la puissance."); return; } updateEquipment.mutate(); }}>
      <div className="space-y-1"><Label>Catégorie *</Label><Input required value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} /></div>
      <div className="space-y-1"><Label>Désignation *</Label><Input required value={editForm.designation} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} /></div>
      <div className="space-y-1"><Label>Marque</Label><Input value={editForm.brand} onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })} /></div>
      <div className="space-y-1"><Label>Modèle</Label><Input value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} /></div>
      <div className="space-y-1"><Label>N° de série</Label><Input value={editForm.serial_number} onChange={(e) => setEditForm({ ...editForm, serial_number: e.target.value })} /></div>
      <div className="space-y-1"><Label>Puissance (kW)</Label><Input type="number" min="0" step="0.01" value={editForm.capacity_kw} onChange={(e) => setEditForm({ ...editForm, capacity_kw: e.target.value })} /></div>
      <div className="space-y-1"><Label>Date de mise en service</Label><Input type="date" value={editForm.installation_date} onChange={(e) => setEditForm({ ...editForm, installation_date: e.target.value })} /></div>
      <div className="space-y-1"><Label>État</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}><option value="en_service">En service</option><option value="a_controler">À contrôler</option><option value="hors_service">Hors service</option><option value="retire">Retiré</option></select></div>
      <div className="space-y-1 sm:col-span-2"><Label>Notes</Label><Input value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></div>
      <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={updateEquipment.isPending}>{updateEquipment.isPending ? "Enregistrement…" : "Enregistrer"}</Button><Button type="button" variant="outline" disabled={updateEquipment.isPending} onClick={() => setEditing(false)}>Annuler</Button></div>
    </form></CardContent></Card>}
    <div className="space-y-1 text-sm text-muted-foreground print:hidden">
      <p><Link to="/app/clients/$id" params={{ id: equipment.client_id }} className="text-primary underline">{clientQuery.data?.display_name || "Fiche client"}</Link>{siteQuery.data ? ` · ${siteQuery.data.name}, ${siteQuery.data.city}` : equipment.site_id ? " · Site" : ""}</p>
      {clientQuery.isError && <div className="flex items-center gap-2 text-destructive"><span>Impossible de charger le nom du client.</span><Button size="sm" variant="outline" onClick={() => void clientQuery.refetch()}>Réessayer</Button></div>}
      {siteQuery.isError && <div className="flex items-center gap-2 text-destructive"><span>Impossible de charger le site.</span><Button size="sm" variant="outline" onClick={() => void siteQuery.refetch()}>Réessayer</Button></div>}
    </div>
    <Card className="print:hidden"><CardHeader><CardTitle>Caractéristiques</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-3">
      <div><p className="text-sm text-muted-foreground">Catégorie</p><p className="font-medium">{equipment.category}</p></div><div><p className="text-sm text-muted-foreground">Marque</p><p className="font-medium">{equipment.brand || "—"}</p></div><div><p className="text-sm text-muted-foreground">Modèle</p><p className="font-medium">{equipment.model || "—"}</p></div><div><p className="text-sm text-muted-foreground">N° de série</p><p className="font-medium">{equipment.serial_number || "—"}</p></div><div><p className="text-sm text-muted-foreground">Puissance</p><p className="font-medium">{equipment.capacity_kw === null ? "—" : `${equipment.capacity_kw} kW`}</p></div><div><p className="text-sm text-muted-foreground">Mise en service</p><p className="font-medium">{equipment.installation_date || "—"}</p></div>
    </CardContent></Card>
    {canManage && <Card className="print:hidden"><CardHeader><CardTitle>Historique des changements d’état</CardTitle></CardHeader><CardContent className="space-y-3">{statusHistoryQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement de l’historique…</p> : statusHistoryQuery.isError ? <div className="flex items-center gap-2 text-sm text-destructive"><span>Impossible de charger l’historique.</span><Button size="sm" variant="outline" onClick={() => void statusHistoryQuery.refetch()}>Réessayer</Button></div> : statusHistoryQuery.data?.length ? <ol className="space-y-3">{statusHistoryQuery.data.map((entry) => <li key={entry.id} className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 last:border-0"><div><p className="font-medium">{entry.old_status.replaceAll("_", " ")} <span className="text-muted-foreground">→</span> {entry.new_status.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">Modification enregistrée automatiquement</p></div><time className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: getBusinessTimeZone() }).format(new Date(entry.changed_at))}</time></li>)}</ol> : <p className="text-sm text-muted-foreground">Aucun changement d’état enregistré depuis l’activation de la traçabilité.</p>}</CardContent></Card>}
    <Card className="print:hidden"><CardHeader className="flex flex-row items-center justify-between space-y-0"><CardTitle>Fluides frigorigènes</CardTitle>{canManage && <Button size="sm" onClick={() => setShowFluidForm((v) => !v)}><Plus className="mr-1 h-4 w-4" />Ajouter une charge</Button>}</CardHeader><CardContent className="space-y-3">
      {canManage && (showFluidForm || editingFluidId) && <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const charge = Number(fluid.charge_kg), gwp = Number(fluid.gwp); if (!fluid.refrigerant_code.trim() || !Number.isFinite(charge) || charge < 0 || !Number.isFinite(gwp) || gwp < 0) { toast.error("Renseignez le fluide, une charge et un PRG valides."); return; } if (editingFluidId && fluid.change_reason.trim().length < 5) { toast.error("Indiquez un motif de correction (5 caractères minimum)."); return; } if (editingFluidId) updateFluid.mutate(editingFluidId); else addFluid.mutate(); }}>
        <div className="space-y-1"><Label>Fluide frigorigène *</Label><Input required value={fluid.refrigerant_code} onChange={(e) => setFluid({ ...fluid, refrigerant_code: e.target.value })} placeholder="Ex. R-32" /></div>
        <div className="space-y-1"><Label>Charge (kg) *</Label><Input required type="number" min="0" step="0.001" value={fluid.charge_kg} onChange={(e) => setFluid({ ...fluid, charge_kg: e.target.value })} /></div>
        <div className="space-y-1"><Label>PRG / GWP *</Label><Input required type="number" min="0" step="0.01" value={fluid.gwp} onChange={(e) => setFluid({ ...fluid, gwp: e.target.value })} /></div>
        <div className="space-y-1"><Label>Date de mise en charge</Label><Input type="date" value={fluid.installed_at} onChange={(e) => setFluid({ ...fluid, installed_at: e.target.value })} /></div>{editingFluidId && <div className="space-y-1 sm:col-span-2"><Label>Motif obligatoire de la correction *</Label><Input required minLength={5} maxLength={500} value={fluid.change_reason} onChange={(e) => setFluid({ ...fluid, change_reason: e.target.value })} placeholder="Ex. erreur de saisie constatée sur la fiche technique" /></div>}
        <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={addFluid.isPending || updateFluid.isPending}>{addFluid.isPending || updateFluid.isPending ? "Enregistrement…" : editingFluidId ? "Enregistrer la correction" : "Enregistrer la charge"}</Button><Button type="button" variant="outline" onClick={() => { setShowFluidForm(false); setEditingFluidId(null); }} disabled={addFluid.isPending || updateFluid.isPending}>Annuler</Button></div>
        <p className="text-xs text-muted-foreground sm:col-span-2">Le PRG doit être vérifié selon le fluide et le référentiel réglementaire applicable. La base calcule les tonnes équivalent CO₂ à partir des valeurs saisies.</p>
      </form>}
      {fluidsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des fluides…</p> : fluidsQuery.isError ? <Button variant="outline" onClick={() => void fluidsQuery.refetch()}>Réessayer</Button> : fluidsQuery.data?.length ? fluidsQuery.data.map((item) => <div key={item.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-4"><div><p className="text-xs text-muted-foreground">Fluide</p><p className="font-medium">{item.refrigerant_code}</p></div><div><p className="text-xs text-muted-foreground">Charge</p><p className="font-medium">{item.charge_kg} kg</p></div><div><p className="text-xs text-muted-foreground">PRG / GWP</p><p className="font-medium">{item.gwp}</p></div><div><p className="text-xs text-muted-foreground">Éq. CO₂</p><p className="font-medium">{Number(item.co2e_tonnes).toLocaleString("fr-FR")} t</p></div>{canManage && <div className="flex justify-end sm:col-span-4"><Button size="sm" variant="outline" onClick={() => beginFluidEdit(item)} disabled={!!editingFluidId}><Pencil className="mr-1 h-3.5 w-3.5" />Corriger cette charge</Button></div>}</div>) : <p className="text-sm text-muted-foreground">Aucune charge de fluide enregistrée.</p>}
    </CardContent></Card>
    <div className="print:hidden"><EquipmentPartUsageHistory equipmentId={id} /></div>
  </div>;
}
