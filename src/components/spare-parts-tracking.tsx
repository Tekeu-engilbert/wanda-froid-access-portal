import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Package, Plus, RefreshCw, ArrowDownToLine, Pencil, Ban } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

const db = supabase as any;
const money = (value: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(Number(value || 0));
const qty = (value: number) => Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 3 });
type Part = { id: string; reference: string; designation: string; category: string; unit: string; unit_cost_ht: number; unit_sale_price_ht: number; currency: string; current_stock: number; minimum_stock: number; active: boolean; notes: string | null };
const emptyForm = { reference: "", designation: "", category: "Autre", unit: "piece", unit_cost_ht: "0", unit_sale_price_ht: "0", currency: "", minimum_stock: "0", notes: "", active: true };

export function SparePartsManagementPage() {
  useCompanyTimezone();
  const { roles } = useRole();
  const canManage = roles.includes("admin") || roles.includes("secretaire");
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [stockPartId, setStockPartId] = useState("");
  const [stockType, setStockType] = useState("entree");
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockReason, setStockReason] = useState("");
  const companyCurrencyQuery = useQuery({ queryKey: ["business", "company-currency"], queryFn: async () => { const { data, error } = await db.from("company_document_profile").select("currency").maybeSingle(); if (error) throw error; return String(data?.currency ?? "").trim().toUpperCase(); } });
  const partsQuery = useQuery({ queryKey: ["business", "spare-parts"], queryFn: async () => { const { data, error } = await db.from("spare_parts").select("*").order("designation"); if (error) throw error; return data as Part[]; } });
  const movementsQuery = useQuery({ queryKey: ["business", "spare-part-movements"], queryFn: async () => { const { data, error } = await db.from("spare_part_stock_movements").select("id,spare_part_id,movement_type,quantity_delta,reason,created_at,spare_parts(reference,designation)").order("created_at", { ascending: false }).limit(100); if (error) throw error; return data ?? []; } });
  const savePart = useMutation({
    mutationFn: async () => {
      const values = { reference: form.reference.trim(), designation: form.designation.trim(), category: form.category.trim(), unit: form.unit, unit_cost_ht: Number(form.unit_cost_ht), unit_sale_price_ht: Number(form.unit_sale_price_ht), currency: form.currency.trim().toUpperCase(), minimum_stock: Number(form.minimum_stock), notes: form.notes.trim() || null, active: form.active };
      const { currency: _existingCurrency, ...editableValues } = values;
      const result = selectedId
        ? await db.from("spare_parts").update(editableValues).eq("id", selectedId)
        : await db.from("spare_parts").insert(values);
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "spare-parts"] }); setShowForm(false); setSelectedId(""); setForm(emptyForm); toast.success("Référence de pièce enregistrée."); },
    onError: (e: any) => toast.error(e.code === "23505" ? "Cette référence existe déjà." : e.message || "Enregistrement impossible."),
  });
  const addMovement = useMutation({
    mutationFn: async () => {
      const amount = Number(stockQuantity);
      if (!stockPartId || !Number.isFinite(amount) || amount === 0 || (stockType === "entree" && amount < 0) || stockReason.trim().length < 5) throw new Error("Saisissez une quantité valide et un motif d’au moins 5 caractères.");
      const { error } = await db.from("spare_part_stock_movements").insert({ spare_part_id: stockPartId, movement_type: stockType, quantity_delta: stockType === "entree" ? amount : amount, reason: stockReason.trim() });
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "spare-parts"] }); await qc.invalidateQueries({ queryKey: ["business", "spare-part-movements"] }); setStockQuantity(""); setStockReason(""); toast.success("Mouvement de stock enregistré."); },
    onError: (e: any) => toast.error(e.message || "Mouvement impossible. Vérifiez le stock disponible."),
  });
  function editPart(part: Part) {
    setSelectedId(part.id);
    setForm({ reference: part.reference, designation: part.designation, category: part.category, unit: part.unit, unit_cost_ht: String(part.unit_cost_ht), unit_sale_price_ht: String(part.unit_sale_price_ht ?? 0), currency: part.currency, minimum_stock: String(part.minimum_stock), notes: part.notes ?? "", active: part.active });
    setShowForm(true);
  }
  if (!canManage) return <Card><CardContent className="p-8 text-center">Accès réservé à l’administration et au secrétariat.</CardContent></Card>;
  const parts = partsQuery.data ?? [];
  const selectedStockPart = parts.find((part) => part.id === stockPartId);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Pièces détachées</h1><p className="mt-1 text-sm text-muted-foreground">Référentiel, coûts d’achat HT et niveaux de stock du magasin.</p></div><div className="flex gap-2"><Button variant="outline" onClick={() => { void partsQuery.refetch(); void movementsQuery.refetch(); }}><RefreshCw className="mr-2 h-4 w-4"/>Actualiser</Button><Button onClick={() => { setSelectedId(""); setForm({ ...emptyForm, currency: companyCurrencyQuery.data ?? "" }); setShowForm(true); }}><Plus className="mr-2 h-4 w-4"/>Ajouter une pièce</Button></div></div>
    {showForm && <Card><CardHeader><CardTitle>{selectedId ? "Modifier la référence" : "Nouvelle pièce détachée"}</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (!form.reference.trim() || form.designation.trim().length < 2 || !/^[A-Z]{3}$/.test(form.currency.trim().toUpperCase()) || !Number.isFinite(Number(form.unit_cost_ht)) || Number(form.unit_cost_ht) < 0 || !Number.isFinite(Number(form.minimum_stock)) || Number(form.minimum_stock) < 0 || !Number.isFinite(Number(form.unit_sale_price_ht)) || Number(form.unit_sale_price_ht) < 0) { toast.error("Vérifiez la référence, la désignation, le coût et le seuil de stock."); return; } savePart.mutate(); }}>
      <div className="space-y-1"><Label>Référence / SKU *</Label><Input required maxLength={60} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })}/></div>
      <div className="space-y-1"><Label>Désignation *</Label><Input required maxLength={180} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })}/></div>
      <div className="space-y-1"><Label>Famille</Label><Input maxLength={80} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}/></div>
      <div className="space-y-1"><Label>Unité</Label><Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="piece">Pièce</SelectItem><SelectItem value="m">Mètre</SelectItem><SelectItem value="kg">Kilogramme</SelectItem><SelectItem value="l">Litre</SelectItem><SelectItem value="lot">Lot</SelectItem></SelectContent></Select></div>
      <div className="space-y-1"><Label>Coût unitaire HT ({form.currency || "devise à configurer"}) *</Label><Input type="number" min="0" step="0.01" value={form.unit_cost_ht} onChange={(e) => setForm({ ...form, unit_cost_ht: e.target.value })}/></div>
      <div className="space-y-1"><Label>Devise ISO 4217 *</Label><Input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} placeholder="EUR, XAF…"/></div>
      <div className="space-y-1"><Label>Prix de vente unitaire HT ({form.currency || "devise à configurer"}) *</Label><Input type="number" min="0" step="0.01" value={form.unit_sale_price_ht} onChange={(e) => setForm({ ...form, unit_sale_price_ht: e.target.value })}/></div>
      <div className="space-y-1"><Label>Seuil d’alerte stock</Label><Input type="number" min="0" step="0.001" value={form.minimum_stock} onChange={(e) => setForm({ ...form, minimum_stock: e.target.value })}/></div>
      <div className="flex items-center gap-2 sm:col-span-2"><input id="part-active" type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })}/><Label htmlFor="part-active">Référence active et disponible aux techniciens</Label></div>
      <div className="space-y-1 sm:col-span-2"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}/></div>
      <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={savePart.isPending}>{savePart.isPending ? "Enregistrement…" : "Enregistrer"}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Annuler</Button></div>
    </form></CardContent></Card>}
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5"/>Catalogue et disponibilité</CardTitle></CardHeader><CardContent>
      {partsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement…</p> : partsQuery.isError ? <p className="text-sm text-destructive">Impossible de charger le catalogue.</p> : parts.length === 0 ? <p className="text-sm text-muted-foreground">Aucune pièce enregistrée. Créez votre première référence.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Référence</th><th className="p-2">Désignation</th><th className="p-2">Coût HT</th><th className="p-2">Vente HT</th><th className="p-2">Marge HT</th><th className="p-2">Stock</th><th className="p-2">État</th><th className="p-2"></th></tr></thead><tbody>{parts.map((part) => <tr key={part.id} className="border-b last:border-0"><td className="p-2 font-medium">{part.reference}</td><td className="p-2">{part.designation}<p className="text-xs text-muted-foreground">{part.category}</p></td><td className="p-2">{money(part.unit_cost_ht, part.currency)} / {part.unit}</td><td className="p-2">{money(part.unit_sale_price_ht, part.currency)} / {part.unit}</td><td className={`p-2 ${Number(part.unit_sale_price_ht)-Number(part.unit_cost_ht)<0 ? "text-destructive" : "text-emerald-700"}`}>{money(Number(part.unit_sale_price_ht)-Number(part.unit_cost_ht), part.currency)} / {part.unit}</td><td className="p-2"><span className={part.current_stock <= part.minimum_stock ? "font-semibold text-destructive" : ""}>{qty(part.current_stock)} {part.unit}</span><p className="text-xs text-muted-foreground">Alerte à {qty(part.minimum_stock)}</p></td><td className="p-2"><Badge variant={!part.active ? "secondary" : part.current_stock <= part.minimum_stock ? "destructive" : "default"}>{!part.active ? "Inactive" : part.current_stock <= part.minimum_stock ? "Stock bas" : "Disponible"}</Badge></td><td className="p-2 text-right"><Button size="sm" variant="outline" onClick={() => editPart(part)}><Pencil className="mr-1 h-3 w-3"/>Modifier</Button></td></tr>)}</tbody></table></div>}
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><ArrowDownToLine className="h-5 w-5"/>Entrée ou ajustement de stock</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); addMovement.mutate(); }}>
      <div className="space-y-1 lg:col-span-2"><Label>Pièce *</Label><Select value={stockPartId} onValueChange={setStockPartId}><SelectTrigger><SelectValue placeholder="Choisir une pièce"/></SelectTrigger><SelectContent>{parts.map((part) => <SelectItem key={part.id} value={part.id}>{part.reference} — {part.designation} (stock {qty(part.current_stock)})</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1"><Label>Type de mouvement</Label><Select value={stockType} onValueChange={setStockType}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="entree">Entrée de stock (+)</SelectItem><SelectItem value="ajustement">Ajustement (+ ou -)</SelectItem></SelectContent></Select></div>
      <div className="space-y-1"><Label>Quantité {stockType === "ajustement" ? "(négative ou positive)" : "(positive)"}</Label><Input type="number" required step="0.001" value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} placeholder="Ex. 10 ou -2"/></div>
      <div className="space-y-1 sm:col-span-2 lg:col-span-3"><Label>Motif obligatoire</Label><Input required minLength={5} maxLength={500} value={stockReason} onChange={(e) => setStockReason(e.target.value)} placeholder="Réception fournisseur, inventaire, correction…"/></div>
      <div className="flex items-end"><Button type="submit" disabled={addMovement.isPending || !stockPartId || !stockReason.trim()}>{addMovement.isPending ? "Enregistrement…" : "Valider le mouvement"}</Button></div>
      {selectedStockPart && <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">Stock actuel : {qty(selectedStockPart.current_stock)} {selectedStockPart.unit}. Toute sortie qui rendrait le stock négatif sera refusée par la base.</p>}
    </form></CardContent></Card>
    <Card><CardHeader><CardTitle>Journal des mouvements récents</CardTitle></CardHeader><CardContent>{movementsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement…</p> : movementsQuery.isError ? <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-destructive">Impossible de charger le journal des mouvements.</p><Button size="sm" variant="outline" onClick={() => void movementsQuery.refetch()}>Réessayer</Button></div> : movementsQuery.data?.length ? <div className="space-y-3">{movementsQuery.data.map((movement: any) => <div key={movement.id} className="flex flex-wrap items-start justify-between gap-2 border-b pb-2 last:border-0"><div><p className="text-sm font-medium">{movement.spare_parts?.reference} — {movement.spare_parts?.designation}</p><p className="text-xs text-muted-foreground">{movement.reason || movement.movement_type} · {new Date(movement.created_at).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })}</p></div><Badge variant={Number(movement.quantity_delta) < 0 ? "destructive" : "secondary"}>{Number(movement.quantity_delta) > 0 ? "+" : ""}{qty(movement.quantity_delta)}</Badge></div>)}</div> : <p className="text-sm text-muted-foreground">Aucun mouvement enregistré.</p>}</CardContent></Card>
  </div>;
}

export function InterventionPartsPanel({ interventionId, equipmentId, canRecord, canCancel }: { interventionId: string; equipmentId: string | null; canRecord: boolean; canCancel: boolean }) {
  useCompanyTimezone();
  const qc = useQueryClient();
  const [partId, setPartId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const partsQuery = useQuery({ queryKey: ["business", "spare-parts", "active"], queryFn: async () => { const { data, error } = await db.from("spare_parts").select("id,reference,designation,unit,current_stock,unit_cost_ht,currency").eq("active", true).order("designation"); if (error) throw error; return data ?? []; } });
  const usagesQuery = useQuery({ queryKey: ["business", "interventions", interventionId, "parts"], queryFn: async () => { const { data, error } = await db.from("intervention_part_usages").select("id,spare_part_id,quantity,unit_cost_ht,total_cost_ht,currency,note,status,created_at,cancellation_reason,cancelled_at,spare_parts(reference,designation,unit)").eq("intervention_id", interventionId).order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  const addUsage = useMutation({
    mutationFn: async () => { const amount = Number(quantity); if (!equipmentId) throw new Error("Associez un équipement à cette intervention avant d’enregistrer une pièce."); if (!partId || !Number.isFinite(amount) || amount <= 0) throw new Error("Choisissez une pièce et une quantité positive."); const { data: auth } = await supabase.auth.getUser(); if (!auth.user) throw new Error("Session expirée."); const { error } = await db.from("intervention_part_usages").insert({ intervention_id: interventionId, spare_part_id: partId, quantity: amount, note: note.trim() || null, created_by: auth.user.id }); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "spare-parts"] }); await qc.invalidateQueries({ queryKey: ["business", "spare-part-movements"] }); await qc.invalidateQueries({ queryKey: ["business", "interventions", interventionId, "parts"] }); setPartId(""); setQuantity("1"); setNote(""); toast.success("Pièce utilisée enregistrée et stock décrémenté."); },
    onError: (e: any) => toast.error(e.message || "Impossible d’enregistrer cette consommation."),
  });
  async function cancelUsage(id: string) {
    const reason = window.prompt("Motif de l’annulation (5 caractères minimum) :");
    if (reason === null) return;
    const { error } = await db.rpc("cancel_intervention_part_usage", { p_usage_id: id, p_reason: reason });
    if (error) toast.error(error.message || "Annulation impossible.");
    else { await qc.invalidateQueries({ queryKey: ["business", "spare-parts"] }); await qc.invalidateQueries({ queryKey: ["business", "spare-part-movements"] }); await qc.invalidateQueries({ queryKey: ["business", "interventions", interventionId, "parts"] }); toast.success("Consommation annulée et stock restitué."); }
  }
  const selected = (partsQuery.data ?? []).find((part: any) => part.id === partId);
  const activeUsages = (usagesQuery.data ?? []).filter((usage: any) => usage.status === "active");
  const totalsByCurrency = activeUsages.reduce((totals: Record<string, number>, usage: any) => { const currency = String(usage.currency ?? "").toUpperCase(); if (currency) totals[currency] = (totals[currency] ?? 0) + Number(usage.total_cost_ht); return totals; }, {});
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5"/>Pièces utilisées</CardTitle></CardHeader><CardContent className="space-y-4">
    {canRecord && <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); addUsage.mutate(); }}>
      <div className="space-y-1 sm:col-span-2"><Label>Pièce détachée *</Label><Select value={partId} onValueChange={setPartId}><SelectTrigger><SelectValue placeholder="Sélectionner une pièce"/></SelectTrigger><SelectContent>{(partsQuery.data ?? []).map((part: any) => <SelectItem key={part.id} value={part.id} disabled={Number(part.current_stock) <= 0}>{part.reference} — {part.designation} · stock {qty(part.current_stock)} {part.unit}</SelectItem>)}</SelectContent></Select>{partsQuery.isError && <p className="text-xs text-destructive">Impossible de charger les pièces. Actualisez la page avant de saisir une consommation.</p>}</div>
      <div className="space-y-1"><Label>Quantité *</Label><Input type="number" min="0.001" step="0.001" value={quantity} onChange={(e) => setQuantity(e.target.value)}/></div>
      <div className="space-y-1"><Label>Observation</Label><Input maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Facultatif"/></div>
      {selected && <p className="text-xs text-muted-foreground sm:col-span-2">Coût enregistré : {money(selected.unit_cost_ht, selected.currency)} HT / {selected.unit}. Stock disponible : {qty(selected.current_stock)} {selected.unit}. Le coût est figé dans l’historique au moment de l’utilisation.</p>}
      {!equipmentId && <p className="text-sm text-destructive sm:col-span-2">Associez un équipement à l’intervention pour assurer l’historique des pièces par appareil.</p>}
      <div className="sm:col-span-2"><Button type="submit" disabled={addUsage.isPending || !equipmentId || !partId}>{addUsage.isPending ? "Enregistrement…" : "Enregistrer la pièce utilisée"}</Button></div>
    </form>}
    {usagesQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement de l’historique…</p> : usagesQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les pièces utilisées.</p> : usagesQuery.data?.length ? <div className="space-y-3">{usagesQuery.data.map((usage: any) => <div key={usage.id} className={`rounded-lg border p-3 ${usage.status === "annulee" ? "opacity-70" : ""}`}><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{usage.spare_parts?.reference} — {usage.spare_parts?.designation}</p><p className="text-xs text-muted-foreground">{qty(usage.quantity)} {usage.spare_parts?.unit} × {money(usage.unit_cost_ht, usage.currency)} HT = {money(usage.total_cost_ht, usage.currency)} HT</p><p className="text-xs text-muted-foreground">{new Date(usage.created_at).toLocaleString("fr-FR", { timeZone: getBusinessTimeZone() })}{usage.note ? " · " + usage.note : ""}</p>{usage.status === "annulee" && <p className="mt-1 text-xs text-destructive">Annulée : {usage.cancellation_reason}</p>}</div><div className="flex items-center gap-2"><Badge variant={usage.status === "active" ? "default" : "secondary"}>{usage.status === "active" ? "Utilisée" : "Annulée"}</Badge>{canCancel && usage.status === "active" && <Button type="button" size="sm" variant="outline" onClick={() => void cancelUsage(usage.id)}><Ban className="mr-1 h-3 w-3"/>Annuler</Button>}</div></div></div>)}<div className="flex justify-between border-t pt-3 text-sm font-semibold"><span>Coût des pièces actives (HT)</span><span>{Object.entries(totalsByCurrency).map(([currency, amount]) => money(Number(amount), currency)).join(" · ") || "—"}</span></div></div> : <p className="text-sm text-muted-foreground">Aucune pièce enregistrée pour cette intervention.</p>}
  </CardContent></Card>;
}

export function EquipmentPartUsageHistory({ equipmentId }: { equipmentId: string }) {
  useCompanyTimezone();
  const history = useQuery({ queryKey: ["business", "equipments", equipmentId, "part-history"], queryFn: async () => { const { data, error } = await db.from("intervention_part_usages").select("id,quantity,unit_cost_ht,total_cost_ht,currency,status,created_at,cancellation_reason,spare_parts(reference,designation,unit),interventions(reference)").eq("equipment_id", equipmentId).order("created_at", { ascending: false }).limit(100); if (error) throw error; return data ?? []; } });
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5"/>Historique des pièces utilisées</CardTitle></CardHeader><CardContent>{history.isPending ? <p className="text-sm text-muted-foreground">Chargement…</p> : history.isError ? <p className="text-sm text-destructive">Impossible de charger l’historique.</p> : history.data?.length ? <div className="space-y-3">{history.data.map((row: any) => <div key={row.id} className="flex flex-wrap justify-between gap-2 border-b pb-2 last:border-0"><div><p className="text-sm font-medium">{row.spare_parts?.reference} — {row.spare_parts?.designation}</p><p className="text-xs text-muted-foreground">Intervention {row.interventions?.reference} · {qty(row.quantity)} {row.spare_parts?.unit} · {new Date(row.created_at).toLocaleDateString("fr-FR", { timeZone: getBusinessTimeZone() })}</p>{row.status === "annulee" && <p className="text-xs text-destructive">Annulée : {row.cancellation_reason}</p>}</div><div className="text-right text-sm font-medium">{money(row.total_cost_ht, row.currency)} HT</div></div>)}</div> : <p className="text-sm text-muted-foreground">Aucune pièce utilisée sur cet équipement.</p>}</CardContent></Card>;
}
