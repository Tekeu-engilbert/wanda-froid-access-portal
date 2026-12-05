import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { jobs as seedJobs, statusClasses, statusDot, statusLabels, technicians, weekDays, type Job, type Status } from "@/lib/mock-planning";

export const Route = createFileRoute("/app/planning")({
  head: () => ({ meta: [{ title: "Planning — Wanda Froid" }] }),
  component: Planning,
});

function JobCard({ j }: { j: Job }) {
  return <div className={cn("rounded-md border-l-4 p-2 text-xs", statusClasses[j.status])}>
    <p className="font-semibold">{j.start}–{j.end}</p><p className="font-medium">{j.label}</p>
    <p className="text-muted-foreground">{j.client}</p><p className="mt-1 text-[11px] font-medium">{statusLabels[j.status]}</p>
  </div>;
}
function Grid({ days, items }: { days: typeof weekDays; items: Job[] }) {
  return <Card className="overflow-x-auto p-0"><div className="grid min-w-[720px] grid-cols-[90px_repeat(3,minmax(0,1fr))]">
    <div className="border-b p-3" />{technicians.map(t => <div key={t} className="border-b border-l p-3 text-sm font-semibold text-navy">{t}</div>)}
    {days.map(d => <div key={d.key} className="contents"><div className="border-b p-3 text-sm font-medium text-muted-foreground">{d.label}</div>
      {technicians.map(t => <div key={t} className="min-h-24 space-y-2 border-b border-l p-2">
        {items.filter(j => j.day === d.key && j.tech === t).sort((a,b)=>a.start.localeCompare(b.start)).map(j=><JobCard key={j.id} j={j}/>)}
      </div>)}</div>)}
  </div></Card>;
}
function Month({ items }: { items: Job[] }) {
  const cells: (number|null)[] = [null,...Array.from({length:31},(_,i)=>i+1)]; while(cells.length%7) cells.push(null);
  return <Card className="overflow-x-auto p-0"><div className="grid min-w-[640px] grid-cols-7">
    {["Lun.","Mar.","Mer.","Jeu.","Ven.","Sam.","Dim."].map(d=><div key={d} className="border-b p-2 text-xs font-semibold text-muted-foreground">{d}</div>)}
    {cells.map((n,i)=>{const key=n?`2026-12-${String(n).padStart(2,"0")}`:"";return <div key={i} className="min-h-24 border-b border-l p-1.5">{n&&<p className="text-xs font-medium">{n}</p>}<div className="mt-1 space-y-1">{items.filter(j=>j.day===key).map(j=><p key={j.id} className="truncate text-[11px]">{j.start} · {j.client}</p>)}</div></div>;})}
  </div></Card>;
}
function Planning() {
  const [view,setView]=useState("semaine");
  const [items,setItems]=useState<Job[]>(seedJobs);
  const [showForm,setShowForm]=useState(false);
  const [form,setForm]=useState({client:"",label:"",day:"2026-12-07",start:"09:00",end:"10:00",tech:technicians[0],status:"planifie" as Status});
  const firstDay=weekDays.slice(0,1);
  const createJob=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();
    if(!form.client.trim()||!form.label.trim()||form.end<=form.start){toast.error("Vérifiez le client, l'objet et les horaires.");return;}
    const job:Job={...form,id:`INT-${String(Date.now()).slice(-6)}`};
    setItems(prev=>[...prev,job]);setShowForm(false);setForm({...form,client:"",label:""});toast.success("Intervention ajoutée au planning de démonstration.");
  };
  return <div className="space-y-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><h1 className="truncate text-2xl font-bold text-navy sm:text-3xl">Planning</h1><p className="text-sm text-muted-foreground">{view==="jour"?"Lundi 7 décembre 2026":view==="semaine"?"Semaine du 7 au 11 décembre 2026":"Décembre 2026"}</p></div>
      <Button onClick={()=>setShowForm(v=>!v)}><Plus className="h-4 w-4"/><span className="hidden sm:inline">Nouvelle intervention</span><span className="sm:hidden">Nouvelle</span></Button>
    </div>
    {showForm&&<Card className="p-4 sm:p-5"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-navy">Créer une intervention</h2><Button size="icon" variant="ghost" aria-label="Fermer le formulaire" onClick={()=>setShowForm(false)}><X className="h-4 w-4"/></Button></div>
      <form onSubmit={createJob} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2"><Label>Client *</Label><Input required value={form.client} onChange={e=>setForm({...form,client:e.target.value})} placeholder="Nom du client"/></div>
        <div className="space-y-2"><Label>Objet de l'intervention *</Label><Input required value={form.label} onChange={e=>setForm({...form,label:e.target.value})} placeholder="Ex. entretien climatisation"/></div>
        <div className="space-y-2"><Label>Date *</Label><Input required type="date" min="2026-12-07" max="2026-12-31" value={form.day} onChange={e=>setForm({...form,day:e.target.value})}/></div>
        <div className="space-y-2"><Label>Heure de début *</Label><Input required type="time" value={form.start} onChange={e=>setForm({...form,start:e.target.value})}/></div>
        <div className="space-y-2"><Label>Heure de fin *</Label><Input required type="time" value={form.end} onChange={e=>setForm({...form,end:e.target.value})}/></div>
        <div className="space-y-2"><Label>Technicien *</Label><Select value={form.tech} onValueChange={v=>setForm({...form,tech:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{technicians.map(t=><SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Statut</Label><Select value={form.status} onValueChange={v=>setForm({...form,status:v as Status})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{Object.entries(statusLabels).map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3"><Button type="submit">Enregistrer l'intervention</Button><Button type="button" variant="outline" onClick={()=>setShowForm(false)}>Annuler</Button></div>
      </form>
      <p className="mt-3 text-xs text-muted-foreground">Les interventions créées sont conservées dans l'état local de cette maquette et disparaissent au rechargement.</p>
    </Card>}
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><Tabs value={view} onValueChange={setView}><TabsList><TabsTrigger value="jour">Jour</TabsTrigger><TabsTrigger value="semaine">Semaine</TabsTrigger><TabsTrigger value="mois">Mois</TabsTrigger></TabsList></Tabs>
      <div className="flex flex-wrap gap-3">{(Object.keys(statusLabels) as Status[]).map(s=><span key={s} className="flex items-center gap-1.5 text-xs"><span className={cn("h-2.5 w-2.5 rounded-full",statusDot[s])}/>{statusLabels[s]}</span>)}</div>
    </div>
    {view==="jour"&&<Grid days={firstDay} items={items}/ >}{view==="semaine"&&<Grid days={weekDays} items={items}/ >}{view==="mois"&&<Month items={items}/>}
  </div>;
}
