import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useRole } from "@/lib/role-context";
import { RealContractsList } from "@/components/real-contracts-page";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { contracts, frDate, type Contract } from "@/lib/mock-contracts";
import { equipments } from "@/lib/mock-equipments";
import { clients as seedClients, euro, type Client } from "@/lib/mock-data";
import { useDemoCollection } from "@/lib/demo-store";

export const Route = createFileRoute("/app/contrats/")({
  head: () => ({ meta: [{ title: "Contrats — Wanda Froid" }] }),
  component: ContractsList,
});



function ContractsList() {\n  const { isDemo } = useRole();\n  return isDemo ? <DemoContractsList /> : <RealContractsList />;\n}\n\nfunction DemoContractsList() {
  const [items,setItems]=useDemoCollection<Contract>("wanda-froid:contracts", contracts);
  const [clientItems] = useDemoCollection<Client>("wanda-froid:clients", seedClients);
  const [equipmentItems] = useDemoCollection<import("@/lib/mock-equipments").Equipment>("wanda-froid:equipments", equipments);
  const eqNames = (ids: string[]) => ids.map((id) => equipmentItems.find((e) => e.id === id)?.label ?? id).join(", ") || "—";
  const [showForm,setShowForm]=useState(false);
  const [equipmentIds,setEquipmentIds]=useState<string[]>([]);
  const [form,setForm]=useState({clientId:"",start:"2026-12-05",end:"2027-12-05",frequency:"trimestrielle" as Contract["frequency"],amount:""});
  const selectedClient = clientItems.find((client) => client.id === form.clientId);
  const clientEquipmentItems = selectedClient ? equipmentItems.filter((equipment) => equipment.clientId === selectedClient.id) : [];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-navy sm:text-3xl">Contrats d'entretien</h1><Button onClick={()=>setShowForm(v=>!v)}><Plus className="mr-2 h-4 w-4"/>{showForm?"Fermer":"Nouveau contrat"}</Button></div>
      {showForm&&<Card className="p-4"><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={e=>{e.preventDefault();if(!selectedClient||Number(form.amount)<=0||form.end<=form.start){toast.error("Sélectionnez un client et vérifiez les dates et le montant.");return;}const id="CTR-"+form.start.slice(0,4)+"-"+String(Date.now()).slice(-6);setItems(p=>[{id,clientId:selectedClient.id,client:selectedClient.name,equipmentIds,frequency:form.frequency,start:form.start,end:form.end,amount:Number(form.amount),done:[]},...p]);setShowForm(false);setEquipmentIds([]);toast.success("Contrat enregistré dans le dossier du client.");}}><div className="space-y-1"><Label>Client *</Label><Select value={form.clientId} onValueChange={clientId=>{setForm({...form,clientId});setEquipmentIds([]);}}><SelectTrigger><SelectValue placeholder="Sélectionner un client"/></SelectTrigger><SelectContent>{clientItems.map(client=><SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Fréquence</Label><Select value={form.frequency} onValueChange={v=>setForm({...form,frequency:v as Contract["frequency"]})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["mensuelle","trimestrielle","semestrielle","annuelle"].map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Montant annuel *</Label><Input required type="number" min="1" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></div><div className="space-y-1"><Label>Date de début *</Label><Input required type="date" value={form.start} onChange={e=>setForm({...form,start:e.target.value})}/></div><div className="space-y-1"><Label>Date de fin *</Label><Input required type="date" value={form.end} onChange={e=>setForm({...form,end:e.target.value})}/></div><div className="space-y-2 sm:col-span-2 lg:col-span-3"><Label>Équipements couverts</Label>{!selectedClient ? <p className="text-sm text-muted-foreground">Sélectionnez d’abord un client.</p> : clientEquipmentItems.length === 0 ? <p className="text-sm text-muted-foreground">Aucun équipement enregistré pour ce client.</p> : <div className="grid gap-2 sm:grid-cols-2">{clientEquipmentItems.map((equipment) => <label key={equipment.id} className="flex items-center gap-2 rounded-md border p-2 text-sm"><Checkbox checked={equipmentIds.includes(equipment.id)} onCheckedChange={(checked) => setEquipmentIds((current) => checked ? [...current, equipment.id] : current.filter((id) => id !== equipment.id))}/><span>{equipment.label} <span className="text-muted-foreground">({equipment.id})</span></span></label>)}</div>}</div><div className="sm:col-span-2 lg:col-span-3"><Button type="submit">Créer le contrat</Button></div></form><p className="mt-2 text-xs text-muted-foreground">Création locale de démonstration, sans signature ni archivage serveur.</p></Card>}
      <Card className="hidden overflow-hidden p-0 md:block">
        <Table>
          <TableHeader><TableRow><TableHead>Contrat</TableHead><TableHead>Client</TableHead><TableHead>Équipements couverts</TableHead><TableHead>Fréquence</TableHead><TableHead>Début</TableHead><TableHead>Fin</TableHead><TableHead className="text-right">Montant annuel</TableHead></TableRow></TableHeader>
          <TableBody>
            {items.map((c) => (
              <TableRow key={c.id}>
                <TableCell><Link to="/app/contrats/$id" params={{ id: c.id }} className="font-medium text-primary hover:underline">{c.id}</Link></TableCell>
                <TableCell>{c.client}</TableCell>
                <TableCell className="max-w-64 text-sm">{eqNames(c.equipmentIds)}</TableCell>
                <TableCell><Badge variant="outline" className="capitalize">{c.frequency}</Badge></TableCell>
                <TableCell>{frDate(c.start)}</TableCell>
                <TableCell>{frDate(c.end)}</TableCell>
                <TableCell className="text-right font-medium">{euro(c.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="divide-y p-0 md:hidden">
        {items.map((c) => (
          <Link key={c.id} to="/app/contrats/$id" params={{ id: c.id }} className="block space-y-1 p-4">
            <p className="font-medium text-navy">{c.client}</p>
            <p className="text-sm text-muted-foreground">{c.id} · {c.frequency} · {euro(c.amount)}</p>
            <p className="text-sm text-muted-foreground">Du {frDate(c.start)} au {frDate(c.end)}</p>
          </Link>
        ))}
      </Card>
    </div>
  );
}
