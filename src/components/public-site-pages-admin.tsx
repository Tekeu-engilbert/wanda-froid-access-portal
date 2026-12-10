import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type BlockType = "heading" | "paragraph" | "list" | "callout" | "image";
type ContentBlock = {
  type: BlockType;
  title?: string;
  text?: string;
  items?: string[];
  link_label?: string;
  link_url?: string;
  image_url?: string;
  image_alt?: string;
  caption?: string;
};
type Page = {
  id: string; slug: string; navigation_label: string; eyebrow: string; hero_title: string;
  hero_text: string; meta_title: string; meta_description: string; content_blocks: import("@/integrations/supabase/types").Json;
  is_published: boolean; display_order: number;
};
const empty = { slug: "accueil", navigation_label: "Accueil", eyebrow: "", hero_title: "", hero_text: "", meta_title: "", meta_description: "", is_published: true, display_order: 10 };
const pageLabels: Record<string,string> = { accueil:"Accueil", services:"Services", professionnels:"Professionnels", particuliers:"Particuliers", realisations:"Réalisations", conseils:"Conseils", "a-propos":"À propos", contact:"Contact", "mentions-legales":"Mentions légales", confidentialite:"Confidentialité" };
const templates: Record<BlockType, ContentBlock> = {
  heading: { type:"heading", title:"Nouveau titre de section" },
  paragraph: { type:"paragraph", text:"Votre texte de présentation." },
  list: { type:"list", title:"Points importants", items:["Premier point","Deuxième point"] },
  callout: { type:"callout", title:"Un besoin particulier ?", text:"Présentez votre demande à notre équipe.", link_label:"Nous contacter", link_url:"/contact" },
  image: { type:"image", image_url:"", image_alt:"Description de l’image", caption:"" },
};
const blockNames: Record<BlockType,string> = { heading:"Titre de section", paragraph:"Paragraphe", list:"Liste", callout:"Encadré / appel à l’action", image:"Image" };

function parseBlocks(value: unknown): ContentBlock[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is ContentBlock => !!item && typeof item === "object" && ["heading","paragraph","list","callout","image"].includes(String((item as {type?:unknown}).type)));
}

export function PublicSitePagesAdmin() {
  const [pages,setPages] = useState<Page[]>([]);
  const [form,setForm] = useState({...empty});
  const [blocks,setBlocks] = useState<ContentBlock[]>([]);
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
  function reset(){setEditingId(null);setForm({...empty});setBlocks([]);}
  function edit(page:Page){
    setEditingId(page.id);
    setForm({slug:page.slug,navigation_label:page.navigation_label,eyebrow:page.eyebrow??"",hero_title:page.hero_title,hero_text:page.hero_text??"",meta_title:page.meta_title,meta_description:page.meta_description??"",is_published:page.is_published,display_order:page.display_order});
    setBlocks(parseBlocks(page.content_blocks));
  }
  function addBlock(type:BlockType){setBlocks(current=>[...current,{...templates[type]}]);}
  function updateBlock(index:number, patch:Partial<ContentBlock>){
    setBlocks(current=>current.map((block,i)=>i===index?{...block,...patch}:block));
  }
  function moveBlock(index:number,direction:-1|1){
    setBlocks(current=>{const target=index+direction;if(target<0||target>=current.length)return current;const next=[...current];[next[index],next[target]]=[next[target],next[index]];return next;});
  }
  async function save(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault(); if(saving)return;
    if(!form.navigation_label.trim() || !form.hero_title.trim() || !form.meta_title.trim()){
      setFeedback("Le libellé, le titre principal et le titre SEO sont obligatoires."); return;
    }
    if(blocks.some(block=>block.type==="image" && block.image_url && !block.image_url.startsWith("https://"))){
      setFeedback("Les images doivent utiliser une adresse HTTPS sécurisée."); return;
    }
    if(blocks.some(block=>block.type==="callout" && block.link_url && (!block.link_url.startsWith("/") || block.link_url.startsWith("//")))){
      setFeedback("Les liens des encadrés doivent pointer vers une page interne du site (ex. /contact)."); return;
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
    <div><h1 className="text-2xl font-bold text-navy">Contenu des pages du site</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Gérez les titres, textes, sections et réglages SEO depuis l’administration, sans modifier le code source.</p></div>
    {feedback && <p role="status" className="rounded-lg border p-3 text-sm">{feedback}</p>}
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Card><CardHeader><CardTitle>{editingId?"Modifier une page":"Configurer une page"}</CardTitle><CardDescription>Les modifications sont enregistrées dans la base de données de cette installation.</CardDescription></CardHeader><CardContent>
        <form className="space-y-4" onSubmit={save}>
          <div className="space-y-1"><Label>Page</Label><select disabled={!!editingId} className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.slug} onChange={e=>setForm({...form,slug:e.target.value,navigation_label:pageLabels[e.target.value]??e.target.value})}>{Object.entries(pageLabels).map(([slug,label])=><option key={slug} value={slug}>{label}</option>)}</select></div>
          <div className="space-y-1"><Label>Libellé de navigation</Label><Input value={form.navigation_label} onChange={e=>setForm({...form,navigation_label:e.target.value})}/></div>
          <div className="space-y-1"><Label>Surtitre</Label><Input value={form.eyebrow} onChange={e=>setForm({...form,eyebrow:e.target.value})}/></div>
          <div className="space-y-1"><Label>Titre principal</Label><Input required value={form.hero_title} onChange={e=>setForm({...form,hero_title:e.target.value})}/></div>
          <div className="space-y-1"><Label>Texte principal</Label><Textarea rows={4} value={form.hero_text} onChange={e=>setForm({...form,hero_text:e.target.value})}/></div>
          <div className="space-y-1"><Label>Titre SEO</Label><Input required value={form.meta_title} onChange={e=>setForm({...form,meta_title:e.target.value})}/></div>
          <div className="space-y-1"><Label>Description SEO</Label><Textarea rows={3} maxLength={320} value={form.meta_description} onChange={e=>setForm({...form,meta_description:e.target.value})}/></div>
          <section className="space-y-3 rounded-lg border p-3">
            <div><h3 className="text-sm font-semibold">Sections complémentaires</h3><p className="text-xs text-muted-foreground">Ajoutez et modifiez les éléments visuellement. Aucun JSON à saisir.</p></div>
            <div className="flex flex-wrap gap-2">{(Object.keys(templates) as BlockType[]).map(type=><Button key={type} type="button" size="sm" variant="outline" onClick={()=>addBlock(type)}>+ {blockNames[type]}</Button>)}</div>
            {blocks.length===0&&<p className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">Aucune section complémentaire. Utilisez les boutons ci-dessus pour en ajouter.</p>}
            {blocks.map((block,index)=><div key={index} className="space-y-3 rounded-md border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><Badge variant="secondary">{index+1}. {blockNames[block.type]}</Badge><div className="flex gap-1"><Button type="button" size="sm" variant="ghost" disabled={index===0} onClick={()=>moveBlock(index,-1)} aria-label="Monter la section">↑</Button><Button type="button" size="sm" variant="ghost" disabled={index===blocks.length-1} onClick={()=>moveBlock(index,1)} aria-label="Descendre la section">↓</Button><Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={()=>setBlocks(current=>current.filter((_,i)=>i!==index))}>Supprimer</Button></div></div>
              {(block.type==="heading"||block.type==="list"||block.type==="callout")&&<div className="space-y-1"><Label>Titre</Label><Input value={block.title??""} onChange={e=>updateBlock(index,{title:e.target.value})}/></div>}
              {(block.type==="paragraph"||block.type==="callout")&&<div className="space-y-1"><Label>Texte</Label><Textarea rows={3} value={block.text??""} onChange={e=>updateBlock(index,{text:e.target.value})}/></div>}
              {block.type==="list"&&<div className="space-y-1"><Label>Éléments (un par ligne)</Label><Textarea rows={4} value={(block.items??[]).join("\n")} onChange={e=>updateBlock(index,{items:e.target.value.split("\n").filter(item=>item.trim())})}/></div>}
              {block.type==="callout"&&<div className="grid gap-2 sm:grid-cols-2"><div className="space-y-1"><Label>Texte du lien</Label><Input value={block.link_label??""} onChange={e=>updateBlock(index,{link_label:e.target.value})}/></div><div className="space-y-1"><Label>Destination interne</Label><Input placeholder="/contact" value={block.link_url??""} onChange={e=>updateBlock(index,{link_url:e.target.value})}/></div></div>}
              {block.type==="image"&&<><div className="space-y-1"><Label>Adresse HTTPS de l’image</Label><Input placeholder="https://…" value={block.image_url??""} onChange={e=>updateBlock(index,{image_url:e.target.value})}/></div><div className="space-y-1"><Label>Description accessible de l’image</Label><Input value={block.image_alt??""} onChange={e=>updateBlock(index,{image_alt:e.target.value})}/></div><div className="space-y-1"><Label>Légende (facultative)</Label><Input value={block.caption??""} onChange={e=>updateBlock(index,{caption:e.target.value})}/></div></>}
            </div>)}
          </section>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Ordre d’affichage</Label><Input type="number" value={form.display_order} onChange={e=>setForm({...form,display_order:Number(e.target.value)})}/></div><label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/>Page publiée</label></div>
          <div className="flex gap-2"><Button type="submit" disabled={saving}>{saving?"Enregistrement…":editingId?"Enregistrer":"Enregistrer la page"}</Button>{editingId&&<Button type="button" variant="outline" onClick={reset}>Annuler</Button>}</div>
        </form>
      </CardContent></Card>
      <div className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold">Pages configurées</h2><Button size="sm" variant="outline" onClick={()=>void load()}>Actualiser</Button></div>
        {loading?<p className="text-sm text-muted-foreground">Chargement…</p>:pages.map(page=><Card key={page.id}><CardContent className="flex items-start justify-between gap-3 p-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong>{page.navigation_label}</strong><Badge variant={page.is_published?"default":"secondary"}>{page.is_published?"Publiée":"Masquée"}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{page.hero_title}</p><p className="mt-1 text-xs text-muted-foreground">/{page.slug} · ordre {page.display_order} · {parseBlocks(page.content_blocks).length} section(s)</p></div><Button size="sm" variant="outline" onClick={()=>edit(page)}>Modifier</Button></CardContent></Card>)}
      </div>
    </div>
  </div>;
}
