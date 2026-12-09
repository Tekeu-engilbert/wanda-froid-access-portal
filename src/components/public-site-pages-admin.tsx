import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Page = {
  id: string; slug: string; navigation_label: string; eyebrow: string; hero_title: string;
  hero_text: string; meta_title: string; meta_description: string; content_blocks: import("@/integrations/supabase/types").Json;
  is_published: boolean; display_order: number;
};
const empty = { slug: "accueil", navigation_label: "Accueil", eyebrow: "", hero_title: "", hero_text: "", meta_title: "", meta_description: "", content_blocks: "[]", is_published: true, display_order: 10 };
const pageLabels: Record<string,string> = { accueil:"Accueil", services:"Services", professionnels:"Professionnels", particuliers:"Particuliers", realisations:"Réalisations", conseils:"Conseils", "a-propos":"À propos", contact:"Contact", "mentions-legales":"Mentions légales", confidentialite:"Confidentialité" };

export function PublicSitePagesAdmin() {
  const [pages,setPages] = useState<Page[]>([]);
  const [form,setForm] = useState({...empty});
  const [editingId,setEditingId] = useState<string|null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [feedback,setFeedback] = useState("");
  async function load() {
    setLoading(true);
    const {data,error} = await supabase.from("public_site_pages").select("*").order("display_order").order("slug");
    if(error) setFeedback("Impossible de charger les pages. Vérifiez vos droits administrateur.");
    else setPages((data ?? []) as Page[]);
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);
  function addContentBlock(type:"heading"|"paragraph"|"list"|"callout"|"image"){
    let blocks:unknown[]=[];
    try { const parsed=JSON.parse(form.content_blocks); if(Array.isArray(parsed)) blocks=parsed; } catch { setFeedback("Corrigez le JSON actuel avant d’ajouter un bloc."); return; }
    const templates:Record<typeof type,unknown> = {
      heading:{type:"heading",title:"Nouveau titre de section",text:""},
      paragraph:{type:"paragraph",text:"Votre texte de présentation."},
      list:{type:"list",title:"Points importants",items:["Premier point","Deuxième point"]},
      callout:{type:"callout",title:"Un besoin particulier ?",text:"Présentez votre demande à notre équipe.",link_label:"Nous contacter",link_url:"/contact"},
      image:{type:"image",image_url:"https://",image_alt:"Description de l’image",caption:""}
    };
    setForm({...form,content_blocks:JSON.stringify([...blocks,templates[type]],null,2)});
  }
  function reset(){setEditingId(null);setForm({...empty});}
  function edit(page:Page){
    setEditingId(page.id);
    setForm({...page,content_blocks:JSON.stringify(page.content_blocks ?? [],null,2)});
  }
  async function save(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault(); if(saving)return;
    let blocks:unknown[];
    try { const parsed=JSON.parse(form.content_blocks); if(!Array.isArray(parsed)) throw new Error(); blocks=parsed; }
    catch { setFeedback("Les blocs de contenu doivent être un tableau JSON valide."); return; }
    if(!form.navigation_label.trim() || !form.hero_title.trim() || !form.meta_title.trim()){
      setFeedback("Le libellé, le titre principal et le titre SEO sont obligatoires."); return;
    }
    setSaving(true);setFeedback("");
    const payload={navigation_label:form.navigation_label.trim(),eyebrow:form.eyebrow.trim(),hero_title:form.hero_title.trim(),hero_text:form.hero_text.trim(),meta_title:form.meta_title.trim(),meta_description:form.meta_description.trim(),content_blocks:blocks as import("@/integrations/supabase/types").Json,is_published:form.is_published,display_order:Number(form.display_order),updated_at:new Date().toISOString()};
    const result=editingId
      ? await supabase.from("public_site_pages").update(payload).eq("id",editingId)
      : await supabase.from("public_site_pages").upsert({...payload,slug:form.slug},{onConflict:"slug"});
    if(result.error)setFeedback("Enregistrement impossible : vérifiez les champs et vos droits.");
    else {setFeedback("Page enregistrée.");reset();await load();}
    setSaving(false);
  }
  return <div className="mx-auto max-w-6xl space-y-6">
    <div><h1 className="text-2xl font-bold text-navy">Contenu des pages du site</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Modifiez les titres, textes principaux et métadonnées SEO sans changer le code. Une page non publiée est retirée de la sortie publique de configuration.</p></div>
    {feedback && <p role="status" className="rounded-lg border p-3 text-sm">{feedback}</p>}
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Card><CardHeader><CardTitle>{editingId?"Modifier une page":"Configurer une page"}</CardTitle><CardDescription>Les blocs JSON sont réservés aux sections structurées supplémentaires ; laissez [] si vous ne les utilisez pas.</CardDescription></CardHeader><CardContent>
        <form className="space-y-3" onSubmit={save}>
          <div className="space-y-1"><Label>Page</Label><select disabled={!!editingId} className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.slug} onChange={e=>setForm({...form,slug:e.target.value,navigation_label:pageLabels[e.target.value]??e.target.value})}>{Object.entries(pageLabels).map(([slug,label])=><option key={slug} value={slug}>{label}</option>)}</select></div>
          <div className="space-y-1"><Label>Libellé de navigation</Label><Input value={form.navigation_label} onChange={e=>setForm({...form,navigation_label:e.target.value})}/></div>
          <div className="space-y-1"><Label>Surtitre</Label><Input value={form.eyebrow} onChange={e=>setForm({...form,eyebrow:e.target.value})}/></div>
          <div className="space-y-1"><Label>Titre principal</Label><Input required value={form.hero_title} onChange={e=>setForm({...form,hero_title:e.target.value})}/></div>
          <div className="space-y-1"><Label>Texte principal</Label><Textarea rows={4} value={form.hero_text} onChange={e=>setForm({...form,hero_text:e.target.value})}/></div>
          <div className="space-y-1"><Label>Titre SEO</Label><Input required value={form.meta_title} onChange={e=>setForm({...form,meta_title:e.target.value})}/></div>
          <div className="space-y-1"><Label>Description SEO</Label><Textarea rows={3} maxLength={320} value={form.meta_description} onChange={e=>setForm({...form,meta_description:e.target.value})}/></div>
          <div className="space-y-2"><Label>Sections complémentaires de la page</Label><p className="text-xs text-muted-foreground">Ajoutez des sections prêtes à remplir : titre, paragraphe, liste, encadré d’appel ou image. Vous pouvez aussi ajuster leur contenu dans le JSON.</p><div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={()=>addContentBlock("heading")}>+ Titre</Button><Button type="button" size="sm" variant="outline" onClick={()=>addContentBlock("paragraph")}>+ Texte</Button><Button type="button" size="sm" variant="outline" onClick={()=>addContentBlock("list")}>+ Liste</Button><Button type="button" size="sm" variant="outline" onClick={()=>addContentBlock("callout")}>+ Encadré</Button><Button type="button" size="sm" variant="outline" onClick={()=>addContentBlock("image")}>+ Image</Button></div><Textarea rows={8} className="font-mono text-xs" value={form.content_blocks} onChange={e=>setForm({...form,content_blocks:e.target.value})}/></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Ordre d’affichage</Label><Input type="number" value={form.display_order} onChange={e=>setForm({...form,display_order:Number(e.target.value)})}/></div><label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/>Page publiée</label></div>
          <div className="flex gap-2"><Button type="submit" disabled={saving}>{saving?"Enregistrement…":editingId?"Enregistrer":"Enregistrer la page"}</Button>{editingId&&<Button type="button" variant="outline" onClick={reset}>Annuler</Button>}</div>
        </form>
      </CardContent></Card>
      <div className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold">Pages configurées</h2><Button size="sm" variant="outline" onClick={()=>void load()}>Actualiser</Button></div>
        {loading?<p className="text-sm text-muted-foreground">Chargement…</p>:pages.map(page=><Card key={page.id}><CardContent className="flex items-start justify-between gap-3 p-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong>{page.navigation_label}</strong><Badge variant={page.is_published?"default":"secondary"}>{page.is_published?"Publiée":"Masquée"}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{page.hero_title}</p><p className="mt-1 text-xs text-muted-foreground">/{page.slug} · ordre {page.display_order}</p></div><Button size="sm" variant="outline" onClick={()=>edit(page)}>Modifier</Button></CardContent></Card>)}
      </div>
    </div>
  </div>;
}
