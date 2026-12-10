import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Save, Trash2, RefreshCw, ClipboardCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

type ChecklistItem = { id: string; label: string; required: boolean };
type ChecklistTemplate = { id: string; equipment_category: string; title: string; items: ChecklistItem[]; active: boolean; updated_at: string };

const table = () => (supabase as any).from("intervention_checklist_templates");

export function AdminChecklistsPage() {
  const { roles } = useRole();
  const canManage = roles.includes("admin") || roles.includes("secretaire");
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const selectedIdRef = useRef("");
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [active, setActive] = useState(true);
  const [items, setItems] = useState<ChecklistItem[]>([]);

  const chooseTemplate = useCallback((row: ChecklistTemplate) => {
    selectedIdRef.current = row.id;
    setSelectedId(row.id);
    setCategory(row.equipment_category);
    setTitle(row.title);
    setActive(row.active);
    setItems(row.items.map((item) => ({ ...item })));
  }, []);

  const loadTemplates = useCallback(async (keepSelection = true) => {
    setLoading(true);
    const { data, error } = await table().select("id,equipment_category,title,items,active,updated_at").order("equipment_category");
    if (error) toast.error("Impossible de charger les checklists.");
    else {
      const rows = (data ?? []) as ChecklistTemplate[];
      setTemplates(rows);
      const selected = keepSelection ? rows.find((row) => row.id === selectedIdRef.current) : undefined;
      if (selected) chooseTemplate(selected);
      else if (rows.length && !selectedIdRef.current) chooseTemplate(rows[0]);
    }
    setLoading(false);
  }, [chooseTemplate]);

  useEffect(() => { void loadTemplates(false); }, [loadTemplates]);

  function addTemplate() {
    selectedIdRef.current = "";
    setSelectedId("");
    setCategory("");
    setTitle("Nouvelle checklist");
    setActive(true);
    setItems([{ id: crypto.randomUUID(), label: "", required: true }]);
  }

  function updateItem(index: number, patch: Partial<ChecklistItem>) {
    setItems((current) => current.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  async function saveTemplate() {
    const normalizedCategory = category.trim();
    const normalizedTitle = title.trim();
    const normalizedItems = items.map((item) => ({ ...item, label: item.label.trim() })).filter((item) => item.label);
    if (!normalizedCategory || normalizedCategory.length > 80) return toast.error("Renseignez une catégorie (80 caractères maximum).");
    if (!normalizedTitle || normalizedTitle.length > 120) return toast.error("Renseignez un titre (120 caractères maximum).");
    if (normalizedItems.length < 1 || normalizedItems.length > 40) return toast.error("Une checklist doit contenir entre 1 et 40 contrôles renseignés.");
    if (normalizedItems.some((item) => item.label.length < 3 || item.label.length > 240)) return toast.error("Chaque contrôle doit contenir entre 3 et 240 caractères.");
    if (new Set(normalizedItems.map((item) => item.id)).size !== normalizedItems.length) return toast.error("Chaque contrôle doit avoir un identifiant unique.");
    const duplicate = templates.find((row) => row.equipment_category.toLocaleLowerCase() === normalizedCategory.toLocaleLowerCase() && row.id !== selectedId);
    if (duplicate) return toast.error("Une checklist existe déjà pour cette catégorie.");
    setSaving(true);
    const values = { equipment_category: normalizedCategory, title: normalizedTitle, items: normalizedItems, active, updated_at: new Date().toISOString() };
    const result = selectedId
      ? await table().update(values).eq("id", selectedId).select("id").single()
      : await table().insert(values).select("id").single();
    if (result.error) {
      toast.error(result.error.code === "23505" ? "Cette catégorie possède déjà une checklist." : "Enregistrement refusé. Vérifiez vos droits et les données.");
    } else {
      toast.success(selectedId ? "Checklist mise à jour." : "Checklist créée.");
      setSelectedId(result.data.id);
      await loadTemplates();
    }
    setSaving(false);
  }

  async function deleteTemplate() {
    if (!selectedId || !window.confirm("Supprimer définitivement cette checklist ? Les rapports déjà enregistrés conserveront leur copie des contrôles.")) return;
    setSaving(true);
    const { error } = await table().delete().eq("id", selectedId);
    if (error) toast.error("Suppression impossible.");
    else {
      toast.success("Checklist supprimée.");
      setSelectedId("");
      await loadTemplates(false);
    }
    setSaving(false);
  }

  if (!canManage) return <div className="rounded-xl border p-8 text-center"><h1 className="text-xl font-bold">Accès réservé</h1><p className="mt-2 text-sm text-muted-foreground">La gestion des checklists est réservée à l’administration et au secrétariat.</p></div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Checklists techniques</h1><p className="mt-1 text-sm text-muted-foreground">Configurez les contrôles affichés dans les rapports selon la catégorie d’équipement.</p></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => void loadTemplates()} disabled={loading || saving}><RefreshCw className="mr-2 h-4 w-4"/>Actualiser</Button><Button onClick={addTemplate} disabled={saving}><Plus className="mr-2 h-4 w-4"/>Nouvelle checklist</Button></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Card><CardContent className="space-y-2 p-3">
          <h2 className="px-2 py-1 text-sm font-semibold">Catégories ({templates.length})</h2>
          {loading ? <p className="p-2 text-sm text-muted-foreground">Chargement…</p> : templates.map((row) => <button key={row.id} type="button" onClick={() => chooseTemplate(row)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted ${selectedId === row.id ? "bg-muted font-semibold" : ""}`}><span className="truncate">{row.equipment_category}</span><Badge variant={row.active ? "default" : "secondary"}>{row.active ? "Active" : "Inactive"}</Badge></button>)}
          {!loading && templates.length === 0 && <p className="p-2 text-sm text-muted-foreground">Aucun modèle.</p>}
        </CardContent></Card>
        <Card><CardContent className="space-y-5 p-4 sm:p-6">
          <div className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-primary"/><h2 className="text-lg font-semibold">{selectedId ? "Modifier la checklist" : "Créer une checklist"}</h2></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Catégorie d’équipement *</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={80} placeholder="Ex. Climatisation"/></div>
            <div className="space-y-1.5"><Label>Titre affiché *</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120}/></div>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3"><div><p className="text-sm font-medium">Checklist active</p><p className="text-xs text-muted-foreground">Les modèles inactifs ne sont plus proposés pour les nouveaux rapports.</p></div><Switch checked={active} onCheckedChange={setActive}/></div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Points de contrôle ({items.length}/40)</h3><p className="text-xs text-muted-foreground">Les points obligatoires bloquent la soumission tant qu’ils ne sont pas cochés.</p></div><Button type="button" size="sm" variant="outline" onClick={() => setItems((current) => current.length >= 40 ? current : [...current, { id: crypto.randomUUID(), label: "", required: true }])} disabled={items.length >= 40}><Plus className="mr-1 h-4 w-4"/>Ajouter un contrôle</Button></div>
            {items.map((item,index) => <div key={item.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center"><div className="space-y-1"><Label className="text-xs">Contrôle {index+1}</Label><Input value={item.label} maxLength={240} onChange={(e) => updateItem(index,{label:e.target.value})} placeholder="Décrire le contrôle à effectuer"/></div><label className="flex items-center gap-2 text-sm"><Switch checked={item.required} onCheckedChange={(value) => updateItem(index,{required:value})}/>Obligatoire</label><Button type="button" variant="ghost" size="icon" aria-label="Supprimer le contrôle" onClick={() => setItems((current) => current.filter((_,i) => i !== index))}><Trash2 className="h-4 w-4 text-destructive"/></Button></div>)}
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-t pt-4"><div>{selectedId && <Button type="button" variant="destructive" onClick={() => void deleteTemplate()} disabled={saving}>Supprimer la checklist</Button>}</div><Button onClick={() => void saveTemplate()} disabled={saving || loading}><Save className="mr-2 h-4 w-4"/>{saving ? "Enregistrement…" : "Enregistrer la checklist"}</Button></div>
          <p className="text-xs text-muted-foreground">Les rapports déjà créés conservent leur propre copie de la checklist. Modifier ce modèle ne change pas les anciens rapports.</p>
        </CardContent></Card>
      </div>
    </div>
  );
}
