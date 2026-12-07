import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Search, Plus } from "lucide-react";
import { useState } from "react";
import { useRole } from "@/lib/role-context";
import { RealEquipmentsList } from "@/components/real-equipments-list";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { equipments, type Equipment } from "@/lib/mock-equipments";
import { clients as seedClients, type Client } from "@/lib/mock-data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDemoCollection } from "@/lib/demo-store";

export const Route = createFileRoute("/app/equipements/")({
  head: () => ({ meta: [{ title: "Équipements — Wanda Froid" }] }),
  component: EquipmentList,
});

function EquipmentList() {
  const { isDemo } = useRole();
  return isDemo ? <DemoEquipmentList /> : <RealEquipmentsList />;
}

function DemoEquipmentList() {
  const [q, setQ] = useState("");
  const [items, setItems] = useDemoCollection<Equipment>("wanda-froid:equipments", equipments);
  const [clientItems] = useDemoCollection<Client>("wanda-froid:clients", seedClients);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({label:"",category:"Climatisation",brand:"",model:"",serial:"",clientId:"",site:"",fluid:"R-32",chargeKg:"",power:"",installDate:""});
  const selectedClient = clientItems.find((client) => client.id === form.clientId);
  const n = q.trim().toLowerCase();
  const list = items.filter((e) => !n || `${e.id} ${e.label} ${e.brand} ${e.clientName} ${e.fluid}`.toLowerCase().includes(n));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-navy sm:text-3xl">Équipements</h1><Button onClick={()=>setShowForm(v=>!v)}><Plus className="mr-2 h-4 w-4"/>{showForm?"Fermer":"Ajouter un équipement"}</Button></div>
      {showForm && <Card className="p-4"><form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();if(!form.label.trim()||!form.brand.trim()||!selectedClient){toast.error("Complétez la désignation, la marque et sélectionnez un client existant.");return;}const id="EQ-"+String(Date.now()).slice(-8);const item:Equipment={id,label:form.label,category:form.category,brand:form.brand,model:form.model,serial:form.serial,clientId:selectedClient.id,clientName:selectedClient.name,site:form.site,fluid:form.fluid,chargeKg:Number(form.chargeKg)||0,leakDetection:false,installDate:form.installDate,power:form.power,nextCheck:"À planifier",history:[]};setItems(p=>[item,...p]);setShowForm(false);toast.success("Équipement enregistré dans le dossier du client.");}}>{([["Désignation","label"],["Marque","brand"],["Modèle","model"],["N° de série","serial"],["Site","site"],["Charge (kg)","chargeKg"],["Puissance","power"],["Mise en service","installDate"]] as const).map(([label,key])=><div key={key} className="space-y-1"><Label>{label}</Label><Input required={["label","brand"].includes(key)} type={key==="installDate"?"date":key==="chargeKg"?"number":"text"} min={key==="chargeKg"?"0":undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></div>)}<div className="space-y-1"><Label>Client *</Label><Select value={form.clientId} onValueChange={clientId=>setForm({...form,clientId,site:""})}><SelectTrigger><SelectValue placeholder="Sélectionner un client"/></SelectTrigger><SelectContent>{clientItems.map(client=><SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>)}</SelectContent></Select></div><div className="sm:col-span-2"><Button type="submit">Enregistrer</Button><Button type="button" variant="outline" className="ml-2" onClick={()=>setShowForm(false)}>Annuler</Button></div></form><p className="mt-2 text-xs text-muted-foreground">Enregistrement temporaire dans cette session de maquette.</p></Card>}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher (identifiant, marque, client, fluide)…" aria-label="Rechercher un équipement" className="bg-card pl-8" />
      </div>
      <p className="text-sm text-muted-foreground">{list.length} équipement{list.length > 1 ? "s" : ""}</p>
      <Card className="hidden overflow-hidden p-0 md:block">
        <Table>
          <TableHeader><TableRow><TableHead>Identifiant</TableHead><TableHead>Catégorie</TableHead><TableHead>Marque</TableHead><TableHead>Site</TableHead><TableHead>Fluide</TableHead><TableHead>Prochain contrôle</TableHead></TableRow></TableHeader>
          <TableBody>
            {list.map((e) => (
              <TableRow key={e.id}>
                <TableCell><Link to="/app/equipements/$id" params={{ id: e.id }} className="font-medium text-primary hover:underline">{e.id}</Link><p className="text-xs text-muted-foreground">{e.label}</p></TableCell>
                <TableCell>{e.category}</TableCell>
                <TableCell>{e.brand}</TableCell>
                <TableCell>{e.site}<p className="text-xs text-muted-foreground">{e.clientName}</p></TableCell>
                <TableCell>{e.fluid}</TableCell>
                <TableCell>{e.nextCheck}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="divide-y p-0 md:hidden">
        {list.map((e) => (
          <Link key={e.id} to="/app/equipements/$id" params={{ id: e.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
            <div className="min-w-0">
              <p className="font-medium text-navy">{e.id} · {e.label}</p>
              <p className="truncate text-sm text-muted-foreground">{e.brand} · {e.fluid} · {e.clientName}</p>
              <p className="text-sm text-muted-foreground">Prochain contrôle : {e.nextCheck}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        ))}
      </Card>
    </div>
  );
}
