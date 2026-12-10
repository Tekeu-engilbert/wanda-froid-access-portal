import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Mail, MessageSquareText, Plus, Phone, Users, NotebookText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { businessDateTimeToUtc, formatBusinessDateTimeLocal, getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type EventType = "email" | "appel" | "sms" | "reunion" | "relance" | "note";
type Direction = "sortant" | "entrant" | "interne";
type EventStatus = "prepare" | "envoye" | "recu" | "effectue";

const typeLabels: Record<EventType,string> = { email:"E-mail", appel:"Appel téléphonique", sms:"SMS", reunion:"Rendez-vous", relance:"Relance", note:"Note interne" };
const directionLabels: Record<Direction,string> = { sortant:"Sortant", entrant:"Entrant", interne:"Interne" };
const statusLabels: Record<EventStatus,string> = { prepare:"Préparé", envoye:"Envoyé", recu:"Reçu", effectue:"Effectué" };
const eventIcons = { email:Mail, appel:Phone, sms:MessageSquareText, reunion:Users, relance:CalendarClock, note:NotebookText };

function parisDateTime(value: string) {
  return new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:getBusinessTimeZone()}).format(new Date(value));
}

export function QuoteCommunicationJournal({ quoteId, disabled=false }: { quoteId:string; disabled?:boolean }) {
  useCompanyTimezone();
  const qc=useQueryClient();
  const initial=useMemo(()=>formatBusinessDateTimeLocal(new Date()),[]);
  const [draft,setDraft]=useState<{event_type:EventType;direction:Direction;status:EventStatus;subject:string;details:string;date:string;time:string}>({
    event_type:"note",direction:"interne",status:"effectue",subject:"",details:"",date:initial.date,time:initial.time,
  });
  const history=useQuery({
    queryKey:["business","quotes",quoteId,"communications"],
    queryFn:async()=>{
      const {data,error}=await (supabase as any).from("quote_communications").select("id,event_type,direction,status,subject,details,occurred_at,created_at").eq("quote_id",quoteId).order("occurred_at",{ascending:false}).order("created_at",{ascending:false}).limit(100);
      if(error)throw error;
      return data as Array<{id:string;event_type:EventType;direction:Direction;status:EventStatus;subject:string|null;details:string;occurred_at:string;created_at:string}>;
    },
  });
  const add=useMutation({
    mutationFn:async()=>{
      if(disabled)throw new Error("Le devis est archivé ou vous n’avez pas les droits nécessaires.");
      if(draft.details.trim().length<2)throw new Error("Ajoutez un résumé de deux caractères minimum.");
      const occurredAt=businessDateTimeToUtc(draft.date,draft.time).toISOString();
      const {error}=await (supabase as any).from("quote_communications").insert({
        quote_id:quoteId,event_type:draft.event_type,direction:draft.direction,status:draft.status,
        subject:draft.subject.trim()||null,details:draft.details.trim(),occurred_at:occurredAt,
      });
      if(error)throw error;
    },
    onSuccess:async()=>{
      await qc.invalidateQueries({queryKey:["business","quotes",quoteId,"communications"]});
      setDraft(p=>({...p,subject:"",details:"",date:formatBusinessDateTimeLocal(new Date()).date,time:formatBusinessDateTimeLocal(new Date()).time}));
      toast.success("Échange ajouté au journal.");
    },
    onError:e=>toast.error(e instanceof Error?e.message:"Impossible d’ajouter cet échange."),
  });

  const availableStatuses: EventStatus[] = draft.event_type==="email" ? (draft.direction==="entrant"?["recu"]:draft.direction==="interne"?["prepare"]:["prepare","envoye"]) : draft.direction==="entrant"?["recu","effectue"]:draft.direction==="sortant"?["prepare","envoye","effectue"]:["prepare","effectue"];
  return <Card className="print:hidden">
    <CardContent className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><MessageSquareText className="h-5 w-5 text-primary"/><h2 className="font-semibold">Journal des communications</h2></div>
        <Badge variant="secondary">{history.data?.length??0} échange(s)</Badge>
      </div>
      <p className="text-sm text-muted-foreground">Conservez une trace des appels, e-mails, SMS, rendez-vous et relances. « Envoyé » ou « Reçu » doit correspondre à un échange réellement effectué. Le journal est consultable, mais les entrées enregistrées ne peuvent pas être modifiées ni supprimées.</p>
      {!disabled&&<div className="space-y-3 rounded-lg border p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1"><Label>Type d’échange</Label><Select value={draft.event_type} onValueChange={(v:EventType)=>setDraft(p=>{const direction:Direction=v==="email"?(p.direction==="entrant"?"entrant":"sortant"):v==="note"?"interne":p.direction;const status:EventStatus=v==="email"?(direction==="entrant"?"recu":"prepare"):direction==="entrant"?"recu":direction==="sortant"?"effectue":"effectue";return {...p,event_type:v,direction,status};})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{Object.entries(typeLabels).map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Sens</Label><Select value={draft.direction} onValueChange={(v:Direction)=>setDraft(p=>({...p,direction:v,status:p.event_type==="email"?(v==="entrant"?"recu":"prepare"):v==="entrant"?"recu":v==="interne"?"effectue":"effectue"}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{Object.entries(directionLabels).map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>État réel</Label><Select value={draft.status} onValueChange={(v:EventStatus)=>setDraft(p=>({...p,status:v}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{availableStatuses.map(v=><SelectItem key={v} value={v}>{statusLabels[v]}</SelectItem>)}</SelectContent></Select></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Date de l’échange (heure de Paris)</Label><Input type="date" value={draft.date} onChange={e=>setDraft(p=>({...p,date:e.target.value}))}/></div>
          <div className="space-y-1"><Label>Heure de l’échange (heure de Paris)</Label><Input type="time" value={draft.time} onChange={e=>setDraft(p=>({...p,time:e.target.value}))}/></div>
        </div>
        <div className="space-y-1"><Label>Objet (facultatif)</Label><Input maxLength={200} value={draft.subject} onChange={e=>setDraft(p=>({...p,subject:e.target.value}))} placeholder="Ex. Relance du devis DV-…"/></div>
        <div className="space-y-1"><Label>Résumé de l’échange *</Label><Textarea maxLength={5000} rows={3} value={draft.details} onChange={e=>setDraft(p=>({...p,details:e.target.value}))} placeholder="Résumez la demande du client, la réponse apportée ou la prochaine action…"/></div>
        <div className="flex justify-end"><Button onClick={()=>add.mutate()} disabled={add.isPending||draft.details.trim().length<2}><Plus className="mr-2 h-4 w-4"/>{add.isPending?"Enregistrement…":"Ajouter au journal"}</Button></div>
      </div>}
      {history.isPending?<p className="text-sm text-muted-foreground">Chargement de l’historique…</p>:history.isError?<p className="text-sm text-destructive">Impossible de charger le journal : {history.error.message}</p>:!history.data?.length?<p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">Aucun échange enregistré pour ce devis.</p>:<ol className="space-y-3">{history.data.map(item=>{const Icon=eventIcons[item.event_type];return <li key={item.id} className="flex gap-3 border-l-2 border-muted pl-3"><div className="mt-1 rounded-full bg-muted p-2"><Icon className="h-4 w-4"/></div><div className="min-w-0 flex-1 space-y-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{typeLabels[item.event_type]}</span><Badge variant="outline">{statusLabels[item.status]}</Badge><Badge variant="secondary">{directionLabels[item.direction]}</Badge></div>{item.subject&&<p className="text-sm font-medium">{item.subject}</p>}<p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.details}</p><p className="text-xs text-muted-foreground">{parisDateTime(item.occurred_at)} · Enregistré le {parisDateTime(item.created_at)}</p></div></li>})}</ol>}
    </CardContent>
  </Card>;
}
