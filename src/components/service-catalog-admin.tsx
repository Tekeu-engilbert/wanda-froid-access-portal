import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Offer = {
  id: string; slug: string; name: string; category: string; audience: string[];
  short_description: string; description: string; pricing_mode: "prix_fixe" | "a_partir_de" | "sur_devis";
  price_amount: number | null; currency: string; price_unit: string | null; duration_label: string | null;
  is_featured: boolean; is_published: boolean; display_order: number;
};
const empty = {
  name: "", category: "Froid commercial", audience: ["particuliers", "professionnels"],
  short_description: "", description: "", pricing_mode: "sur_devis" as "a_partir_de" | "prix_fixe" | "sur_devis",
  price_amount: "", price_unit: "", duration_label: "", is_featured: false, is_published: false, display_order: 100,
};
export function ServiceCatalogAdminPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [form, setForm] = useState({ ...empty });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [companyCurrency, setCompanyCurrency] = useState("EUR");
  async function load() {
    setLoading(true);
    const [{ data, error }, { data: companyProfile }] = await Promise.all([
      supabase.from("service_catalog").select("id,slug,name,category,audience,short_description,description,pricing_mode,price_amount,currency,price_unit,duration_label,is_featured,is_published,display_order,created_at,updated_at").order("display_order").order("name"),
      supabase.from("company_document_profile").select("currency").maybeSingle(),
    ]);
    if (error) setFeedback(error.message);
    else setOffers((data ?? []) as Offer[]);
    setCompanyCurrency(String(companyProfile?.currency ?? "EUR").trim().toUpperCase() || "EUR");
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);
  function reset() { setEditingId(null); setForm({ ...empty }); }
  function edit(offer: Offer) {
    setEditingId(offer.id);
    setForm({
      name: offer.name, category: offer.category, audience: offer.audience,
      short_description: offer.short_description, description: offer.description,
      pricing_mode: offer.pricing_mode, price_amount: offer.price_amount === null ? "" : String(offer.price_amount),
      price_unit: offer.price_unit ?? "", duration_label: offer.duration_label ?? "",
      is_featured: offer.is_featured, is_published: offer.is_published, display_order: offer.display_order,
    });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setFeedback(null);
    const slug = (form.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    const amount = form.pricing_mode === "sur_devis" ? null : Number(form.price_amount);
    if (!slug || !form.short_description.trim() || !form.description.trim() || (form.pricing_mode !== "sur_devis" && (!Number.isFinite(amount) || amount! < 0))) {
      setFeedback("Complétez le nom, les descriptions et un prix valide si le tarif n’est pas « sur devis ».");
      setSaving(false); return;
    }
    const payload = {
      slug, name: form.name.trim(), category: form.category, audience: form.audience,
      short_description: form.short_description.trim(), description: form.description.trim(),
      pricing_mode: form.pricing_mode, price_amount: amount, currency: companyCurrency,
      price_unit: form.price_unit.trim() || null, duration_label: form.duration_label.trim() || null,
      is_featured: form.is_featured, is_published: form.is_published, display_order: Number(form.display_order),
    };
    const result = editingId
      ? await supabase.from("service_catalog").update(payload).eq("id", editingId)
      : await supabase.from("service_catalog").insert(payload);
    if (result.error) setFeedback(result.error.message);
    else { setFeedback(editingId ? "Prestation mise à jour." : "Prestation créée."); reset(); await load(); }
    setSaving(false);
  }
  async function remove(offer: Offer) {
    if (!window.confirm(`Supprimer la prestation « ${offer.name} » ?`)) return;
    const { error } = await supabase.from("service_catalog").delete().eq("id", offer.id);
    setFeedback(error ? error.message : "Prestation supprimée.");
    if (!error) await load();
  }
  return <div className="mx-auto max-w-6xl space-y-6">
    <div><h1 className="text-2xl font-bold text-navy">Catalogue des prestations</h1><p className="mt-1 text-sm text-muted-foreground">Gérez les offres visibles dans l’espace client. Les prix peuvent être fixes, indicatifs ou établis sur devis.</p></div>
    <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
      <Card><CardHeader><CardTitle>{editingId ? "Modifier la prestation" : "Ajouter une prestation"}</CardTitle></CardHeader><CardContent>
        <form className="space-y-3" onSubmit={save}>
          <label className="block text-sm">Nom<input required className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
          <label className="block text-sm">Catégorie<input required className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label>
          <label className="block text-sm">Description courte<input required maxLength={240} className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.short_description} onChange={e=>setForm({...form,short_description:e.target.value})}/></label>
          <label className="block text-sm">Description détaillée<textarea required rows={4} className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
          <label className="block text-sm">Tarification<select className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.pricing_mode} onChange={e=>setForm({...form,pricing_mode:e.target.value as typeof form.pricing_mode})}><option value="sur_devis">Sur devis</option><option value="a_partir_de">À partir de</option><option value="prix_fixe">Prix fixe</option></select></label>
          {form.pricing_mode !== "sur_devis" && <label className="block text-sm">Montant HT ({companyCurrency})<input required type="number" min="0" step="0.01" className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.price_amount} onChange={e=>setForm({...form,price_amount:e.target.value})}/></label>}
          <label className="block text-sm">Unité tarifaire (facultatif)<input className="mt-1 w-full rounded-md border bg-background px-3 py-2" placeholder="par équipement, par visite…" value={form.price_unit} onChange={e=>setForm({...form,price_unit:e.target.value})}/></label>
          <label className="block text-sm">Durée indicative<input className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.duration_label} onChange={e=>setForm({...form,duration_label:e.target.value})}/></label>
          <label className="block text-sm">Ordre d’affichage<input type="number" className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={form.display_order} onChange={e=>setForm({...form,display_order:Number(e.target.value)})}/></label>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.audience.includes("particuliers")} onChange={e=>setForm({...form,audience:e.target.checked?[...new Set([...form.audience,"particuliers"])]:form.audience.filter(x=>x!=="particuliers")})}/>Particuliers</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.audience.includes("professionnels")} onChange={e=>setForm({...form,audience:e.target.checked?[...new Set([...form.audience,"professionnels"])]:form.audience.filter(x=>x!=="professionnels")})}/>Professionnels</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_featured} onChange={e=>setForm({...form,is_featured:e.target.checked})}/>Mise en avant</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/>Publiée</label>
          </div>
          <div className="flex gap-2"><Button type="submit" disabled={saving}>{saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Créer la prestation"}</Button>{editingId && <Button type="button" variant="outline" onClick={reset}>Annuler</Button>}</div>
          {feedback && <p className="text-sm text-muted-foreground" role="status">{feedback}</p>}
        </form>
      </CardContent></Card>
      <div className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold text-navy">Prestations enregistrées</h2><Button size="sm" variant="outline" onClick={()=>void load()}>Actualiser</Button></div>
        {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : offers.map(offer=><Card key={offer.id}><CardContent className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-navy">{offer.name}</p><Badge variant={offer.is_published?"default":"secondary"}>{offer.is_published?"Publiée":"Brouillon"}</Badge>{offer.is_featured&&<Badge variant="outline">En avant</Badge>}</div><p className="mt-1 text-xs text-muted-foreground">{offer.category} · {offer.pricing_mode==="sur_devis"?"Sur devis":offer.pricing_mode==="a_partir_de"?"À partir de":"Prix fixe"}</p><p className="mt-2 text-sm">{offer.short_description}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>edit(offer)}>Modifier</Button><Button size="sm" variant="destructive" onClick={()=>void remove(offer)}>Supprimer</Button></div></CardContent></Card>)}
        {!loading && offers.length===0 && <p className="text-sm text-muted-foreground">Aucune prestation enregistrée.</p>}
      </div>
    </div>
  </div>;
}
