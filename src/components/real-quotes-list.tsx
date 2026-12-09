import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus2, Search, ChevronRight, CalendarClock, AlertTriangle, Clock3 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useRole } from "@/lib/role-context";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type Quote = Tables<"quotes">;
type QuoteWithFollowUp = Quote & { archived_at: string | null; next_reminder_at: string | null; };
type Client = Tables<"clients">;
const statusLabels: Record<string,string> = { brouillon:"Brouillon", envoye:"Envoyé", accepte:"Accepté", refuse:"Refusé", expire:"Expiré", annule:"Annulé" };
const money = (value:number,currency:string) => new Intl.NumberFormat("fr-FR",{style:"currency",currency,maximumFractionDigits:2}).format(value);

export function RealQuotesList() {
 useCompanyTimezone();
 const { roles } = useRole();
 const allowed = roles.includes("admin") || roles.includes("secretaire");
 const qc = useQueryClient();
 const [search,setSearch] = useState("");
 const [status,setStatus] = useState("tous");
 const [showArchived,setShowArchived] = useState(false);
 const [showReminders,setShowReminders] = useState(false);
 const [showForm,setShowForm] = useState(false);
 const [form,setForm] = useState({client_id:"",intervention_id:"",subject:"",description:"",valid_until:"",currency:"",payment_terms:"",delivery_terms:""});
 const companyCurrency = useQuery({queryKey:["company","document-profile","quote-currency"],queryFn:async()=>{const {data,error}=await supabase.from("company_document_profile").select("currency").maybeSingle();if(error)throw error;return data?.currency?.trim()?.toUpperCase() || ""; }});
 useEffect(()=>{if(companyCurrency.data && !form.currency)setForm(current=>({...current,currency:companyCurrency.data}));},[companyCurrency.data,form.currency]);

 const clients = useQuery({queryKey:["business","quotes","clients"],queryFn:async()=>{const {data,error}=await supabase.from("clients").select("id,display_name").eq("status","actif").order("display_name");if(error)throw error;return data as Pick<Client,"id"|"display_name">[]}});
 const interventions = useQuery({queryKey:["business","quotes","interventions",form.client_id],enabled:!!form.client_id,queryFn:async()=>{const {data,error}=await supabase.from("interventions").select("id,reference,title,status").eq("client_id",form.client_id).order("planned_start",{ascending:false}).limit(100);if(error)throw error;return data;}});
 const quotes = useQuery({queryKey:["business","quotes"],queryFn:async()=>{const {data,error}=await supabase.from("quotes").select("*").order("created_at",{ascending:false});if(error)throw error;return data as QuoteWithFollowUp[]}});
 const create = useMutation({mutationFn:async()=>{if(!allowed)throw new Error("Accès réservé à l’administration et au secrétariat.");if(!form.client_id)throw new Error("Sélectionnez un client.");if(form.subject.trim().length<3)throw new Error("L’objet du devis doit contenir au moins 3 caractères.");if(!/^[A-Z]{3}$/.test(form.currency.trim().toUpperCase()))throw new Error("Renseignez une devise valide au format ISO 4217 (ex. EUR, XAF, USD).");const {data,error}=await supabase.from("quotes").insert({client_id:form.client_id,intervention_id:form.intervention_id||null,subject:form.subject.trim(),description:form.description.trim()||null,valid_until:form.valid_until||null,currency:form.currency.trim().toUpperCase(),payment_terms:form.payment_terms.trim()||null,delivery_terms:form.delivery_terms.trim()||null}).select("id").single();if(error)throw error;return data;},onSuccess:async(data)=>{await qc.invalidateQueries({queryKey:["business","quotes"]});setShowForm(false);toast.success("Devis brouillon créé.");window.location.assign("/app/documents/devis/"+data.id);},onError:e=>toast.error(e instanceof Error?e.message:"Création impossible.")});
 const clientsMap = useMemo(()=>new Map((clients.data??[]).map(c=>[c.id,c.display_name])),[clients.data]);
 const businessToday = new Intl.DateTimeFormat("sv-SE",{timeZone:getBusinessTimeZone(),year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const activeQuotes = (quotes.data??[]).filter(q=>!q.archived_at);
 const awaitingResponse = activeQuotes.filter(q=>q.status==="envoye");
 const dueReminders = awaitingResponse.filter(q=>!!q.next_reminder_at&&q.next_reminder_at<=businessToday);
 const expiredValidity = awaitingResponse.filter(q=>!!q.valid_until&&q.valid_until<businessToday);
 const needsAction = (q:QuoteWithFollowUp)=>q.status==="envoye"&&(
  (!!q.next_reminder_at&&q.next_reminder_at<=businessToday)||
  (!!q.valid_until&&q.valid_until<businessToday)
 );
 const rows = (quotes.data??[]).filter(q=>Boolean(q.archived_at)===showArchived&&(status==="tous"||q.status===status)&&(!showReminders||needsAction(q))&&[q.reference,q.subject,clientsMap.get(q.client_id)??""].some(v=>v.toLowerCase().includes(search.toLowerCase())));
 return <div className="space-y-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-navy">Devis</h1><p className="text-sm text-muted-foreground">Création, chiffrage et suivi des propositions commerciales.</p></div>{allowed&&<Button onClick={()=>setShowForm(v=>!v)}><FilePlus2 className="mr-2 h-4 w-4"/>Nouveau devis</Button>}</div>
  {!showArchived&&allowed&&<div className="grid gap-3 sm:grid-cols-3">
   <Card><CardContent className="flex items-center gap-3 p-4"><div className="rounded-lg bg-primary/10 p-2"><Clock3 className="h-5 w-5 text-primary"/></div><div><p className="text-2xl font-bold">{awaitingResponse.length}</p><p className="text-xs text-muted-foreground">Devis en attente de réponse</p></div></CardContent></Card>
   <Card><CardContent className="flex items-center gap-3 p-4"><div className="rounded-lg bg-amber-500/10 p-2"><CalendarClock className="h-5 w-5 text-amber-700"/></div><div><p className="text-2xl font-bold">{dueReminders.length}</p><p className="text-xs text-muted-foreground">Relances à effectuer</p></div></CardContent></Card>
   <Card><CardContent className="flex items-center gap-3 p-4"><div className="rounded-lg bg-destructive/10 p-2"><AlertTriangle className="h-5 w-5 text-destructive"/></div><div><p className="text-2xl font-bold">{expiredValidity.length}</p><p className="text-xs text-muted-foreground">Devis envoyés hors validité</p></div></CardContent></Card>
  </div>}
  {showForm&&<Card><CardContent className="space-y-4 p-5"><h2 className="font-semibold">Créer un devis brouillon</h2>
   {clients.isError?<p className="text-sm text-destructive">Impossible de charger les clients : {clients.error.message}</p>:<div className="grid gap-3 sm:grid-cols-2">
    <div className="space-y-1 sm:col-span-2"><Label>Client *</Label><Select value={form.client_id} onValueChange={v=>setForm(p=>({...p,client_id:v,intervention_id:""}))}><SelectTrigger><SelectValue placeholder="Sélectionner un client actif"/></SelectTrigger><SelectContent>{(clients.data??[]).map(c=><SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-1 sm:col-span-2"><Label>Intervention associée (facultatif)</Label><Select value={form.intervention_id||"aucune"} onValueChange={v=>setForm(p=>({...p,intervention_id:v==="aucune"?"":v}))} disabled={!form.client_id||interventions.isPending}><SelectTrigger><SelectValue placeholder="Associer à une intervention"/></SelectTrigger><SelectContent><SelectItem value="aucune">Aucune intervention</SelectItem>{(interventions.data??[]).map(i=><SelectItem key={i.id} value={i.id}>{i.reference} · {i.title}</SelectItem>)}</SelectContent></Select>{interventions.isError&&<p className="text-xs text-destructive">Impossible de charger les interventions du client.</p>}</div><div className="space-y-1 sm:col-span-2"><Label>Objet du devis *</Label><Input maxLength={220} value={form.subject} onChange={e=>setForm(p=>({...p,subject:e.target.value}))} placeholder="Ex. Installation d’une chambre froide"/></div>
    <div className="space-y-1 sm:col-span-2"><Label>Description</Label><Input value={form.description} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Détails de la demande"/></div>
    <div className="space-y-1"><Label>Date limite de validité</Label><Input type="date" value={form.valid_until} onChange={e=>setForm(p=>({...p,valid_until:e.target.value}))}/></div>
    <div className="space-y-1"><Label>Devise (code ISO 4217)</Label><Input value={form.currency} maxLength={3} onChange={e=>setForm(p=>({...p,currency:e.target.value.toUpperCase()}))} placeholder={companyCurrency.data || "Ex. EUR, XAF, USD"}/>{companyCurrency.isError&&<p className="text-xs text-amber-700">Devise de l’entreprise indisponible ; saisissez le code de devise manuellement.</p>}</div>
    <div className="space-y-1"><Label>Conditions de règlement</Label><Input value={form.payment_terms} onChange={e=>setForm(p=>({...p,payment_terms:e.target.value}))}/></div>
    <div className="space-y-1"><Label>Conditions / délai d’exécution</Label><Input value={form.delivery_terms} onChange={e=>setForm(p=>({...p,delivery_terms:e.target.value}))}/></div>
   </div>}
   <div className="flex gap-2"><Button disabled={create.isPending||clients.isPending||clients.isError||!clients.data?.length} onClick={()=>create.mutate()}>{create.isPending?"Création…":"Créer le brouillon"}</Button><Button variant="outline" disabled={create.isPending} onClick={()=>setShowForm(false)}>Annuler</Button></div>
   {!clients.isPending&&!clients.isError&&!clients.data?.length&&<p className="text-sm text-muted-foreground">Ajoutez d’abord un client actif pour créer un devis.</p>}
  </CardContent></Card>}
  <div className="flex flex-col gap-3 sm:flex-row"><Button type="button" variant="outline" onClick={()=>setShowArchived(v=>!v)}>{showArchived?"Voir les devis actifs":"Voir les archives"}</Button><Button type="button" variant={showReminders?"default":"outline"} onClick={()=>setShowReminders(v=>!v)}>{showReminders?"Tous les devis":"Actions à traiter"}</Button><div className="relative flex-1"><Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input className="bg-card pl-8" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher par référence, objet ou client…"/></div><Select value={status} onValueChange={setStatus}><SelectTrigger className="sm:w-52"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="tous">Tous les statuts</SelectItem>{Object.entries(statusLabels).map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
  {quotes.isPending?<Card><CardContent className="p-8 text-center text-muted-foreground">Chargement des devis…</CardContent></Card>:quotes.isError?<Card><CardContent className="space-y-3 p-8 text-center"><p>Impossible de charger les devis : {quotes.error.message}</p><Button variant="outline" onClick={()=>void quotes.refetch()}>Réessayer</Button></CardContent></Card>:<Card className="divide-y p-0"><p className="p-3 text-sm text-muted-foreground">{rows.length} devis · données synchronisées</p>{rows.length===0?<p className="p-8 text-center text-muted-foreground">Aucun devis ne correspond à la recherche.</p>:rows.map(q=><Link key={q.id} to="/app/documents/devis/$id" params={{id:q.id}} className="flex items-center justify-between gap-3 p-4 hover:bg-muted/50"><div className="min-w-0"><p className="font-semibold text-navy">{q.reference} · {q.subject}</p><p className="truncate text-sm text-muted-foreground">{clientsMap.get(q.client_id)??"Client"} · {new Date(q.issue_date+"T00:00:00").toLocaleDateString("fr-FR")} · {q.currency}{q.next_reminder_at?" · Relance prévue le "+new Date(q.next_reminder_at+"T00:00:00").toLocaleDateString("fr-FR"):""}{q.status==="envoye"&&q.valid_until&&q.valid_until<businessToday?" · Validité dépassée":""}</p></div><div className="flex items-center gap-2"><span className="rounded-full border px-2 py-1 text-xs">{q.archived_at?"Archivé":statusLabels[q.status]??q.status}</span>{!showArchived&&needsAction(q)&&<span className="rounded-full border border-amber-500/50 bg-amber-500/10 px-2 py-1 text-xs text-amber-800">Action requise</span>}<ChevronRight className="h-4 w-4 shrink-0"/></div></Link>)}</Card>}
 </div>;
}
