import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { clients as seedClients, euro, type Client } from "@/lib/mock-data";
import { useDemoCollection } from "@/lib/demo-store";
import { interventions as seedInterventions, type Intervention } from "@/lib/mock-interventions";
import { type InterventionReport } from "@/lib/mock-intervention-reports";

type Quote = { id: string; client: string; clientId?: string; subject: string; date: string; amount: number; status: "Brouillon" | "Envoyé" | "Accepté" | "Refusé"; interventionId?: string; };
type Payment = { id: string; date: string; amount: number; method?: string; reference?: string; };
type Invoice = { id: string; client: string; clientId?: string; subject: string; date: string; due: string; amount: number; status: "Payée" | "En attente" | "En retard" | "Partiellement payée"; quoteId?: string; payments?: Payment[]; paidAmount?: number; };
function parseFrenchDate(value: string): Date | null {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return Number.isNaN(date.getTime()) ? null : date;
}
function invoicePaidAmount(invoice: Invoice): number {
  if (invoice.payments?.length) return invoice.payments.reduce((sum, payment) => sum + Math.max(0, Number(payment.amount) || 0), 0);
  if (typeof invoice.paidAmount === "number") return Math.max(0, invoice.paidAmount);
  return invoice.status === "Payée" ? invoice.amount : 0;
}
function invoiceBalance(invoice: Invoice): number { return Math.max(0, invoice.amount - invoicePaidAmount(invoice)); }
function invoiceStatus(invoice: Invoice): Invoice["status"] {
  const paid = invoicePaidAmount(invoice), balance = invoiceBalance(invoice);
  if (balance <= 0) return "Payée";
  if (paid > 0) return "Partiellement payée";
  const due = parseFrenchDate(invoice.due), today = new Date(); today.setHours(0,0,0,0);
  return due && due < today ? "En retard" : "En attente";
}

const quoteSeed: Quote[] = [
  { id: "DEV-2026-121", client: "Boulangerie Au Bon Pain Doré", subject: "Remplacement ventilateur", date: "05/12/2026", amount: 485, status: "Envoyé" },
  { id: "DEV-2026-120", client: "Restaurant La Table de Léon", subject: "Remplacement compresseur", date: "04/12/2026", amount: 1850, status: "Accepté" },
  { id: "DEV-2026-119", client: "Jean Martin", subject: "Installation climatisation", date: "02/12/2026", amount: 1450, status: "Brouillon" },
];
const invoiceSeed: Invoice[] = [
  { id: "FAC-2026-321", client: "Jean Martin", subject: "Entretien annuel climatisation", date: "02/12/2026", due: "01/01/2027", amount: 180, status: "En attente" },
  { id: "FAC-2026-320", client: "Boucherie Renard", subject: "Dépannage vitrine", date: "28/11/2026", due: "28/12/2026", amount: 620, status: "Payée" },
  { id: "FAC-2026-298", client: "Restaurant La Table de Léon", subject: "Entretien chambre froide", date: "10/11/2026", due: "10/12/2026", amount: 340, status: "En retard" },
];
const initialUsers = [
  { id: 1, name: "Wanda", email: "direction@wandafroid.fr", role: "Administrateur", active: true },
  { id: 2, name: "Karim Benali", email: "karim@wandafroid.fr", role: "Technicien", active: true },
  { id: 3, name: "Sophie", email: "sophie@wandafroid.fr", role: "Secrétaire", active: true },
  { id: 4, name: "Lucas", email: "lucas@wandafroid.fr", role: "Employé", active: false },
];
const initialRequests = [
  { id: "DEM-2026-024", client: "Jean Martin", subject: "Climatiseur qui ne refroidit plus", date: "05/12/2026", priority: "Urgente", status: "Nouvelle" },
  { id: "DEM-2026-023", client: "Boucherie Renard", subject: "Demande d'entretien", date: "04/12/2026", priority: "Normale", status: "En cours" },
  { id: "DEM-2026-022", client: "EHPAD Les Glycines", subject: "Question sur une facture", date: "03/12/2026", priority: "Normale", status: "Traitée" },
];

function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>{action}</div>;
}
function Empty({ children }: { children: ReactNode }) { return <p className="p-8 text-center text-sm text-muted-foreground">{children}</p>; }

export function WorkspacePage({ page }: { page: string }) {
  const [quotes, setQuotes] = useDemoCollection<Quote>("wanda-froid:quotes", quoteSeed);
  const [invoices, setInvoices] = useDemoCollection<Invoice>("wanda-froid:invoices", invoiceSeed);
  const [interventions] = useDemoCollection<Intervention>("wanda-froid:interventions", seedInterventions);
  const [reports] = useDemoCollection<InterventionReport>("wanda-froid:intervention-reports", []);
  const [clientOptions] = useDemoCollection<Client>("wanda-froid:clients", seedClients);
  const [showInvoiceForm,setShowInvoiceForm]=useState(false);
  const [paymentInvoiceId,setPaymentInvoiceId]=useState<string|null>(null);
  const [paymentForm,setPaymentForm]=useState({amount:"",date:new Date().toISOString().slice(0,10),method:"Virement",reference:""});
  const [invoiceForm,setInvoiceForm]=useState({client:"",subject:"",amount:"",due:"2027-01-05"});
  const [users, setUsers] = useDemoCollection<(typeof initialUsers)[number]>("wanda-froid:users", initialUsers);
  const [requests, setRequests] = useDemoCollection<(typeof initialRequests)[number]>("wanda-froid:requests", initialRequests);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Tous");
  const [showForm, setShowForm] = useState(false);
  const [quoteForm, setQuoteForm] = useState({ client: "", subject: "", amount: "", interventionId: "" });
  const [userForm, setUserForm] = useState({ name: "", email: "", role: "Technicien" });
  const [settings, setSettings] = useDemoCollection("wanda-froid:company-settings", [{ company: "Wanda Froid", phone: "", email: "", address: "", reminders: true, clientPortal: true }]);
  const companySettings = settings[0] ?? { company: "Wanda Froid", phone: "", email: "", address: "", reminders: true, clientPortal: true };
  const updateCompanySettings = (patch: Partial<typeof companySettings>) => setSettings((previous) => [{ ...(previous[0] ?? companySettings), ...patch }, ...previous.slice(1)]);
  const [profileList, setProfileList] = useDemoCollection("wanda-froid:user-profile", [{ name: "Karim Benali", email: "", phone: "" }]);
  const profile = profileList[0] ?? { name: "Karim Benali", email: "", phone: "" };
  const updateProfile = (patch: Partial<typeof profile>) => setProfileList((previous) => [{ ...(previous[0] ?? profile), ...patch }, ...previous.slice(1)]);
  const [template, setTemplate] = useState("Confirmation de rendez-vous");
  const [recipient, setRecipient] = useState("");
  const [message, setMessage] = useState("Bonjour, nous vous confirmons votre rendez-vous avec l'équipe Wanda Froid.");
  const [sentMessages, setSentMessages] = useDemoCollection<string>("wanda-froid:sent-messages", []);

  const clientIdentity = (name: string): { clientId?: string } => {
    const id = clientOptions.find(client => client.name.trim().toLocaleLowerCase("fr-FR") === name.trim().toLocaleLowerCase("fr-FR"))?.id;
    return id ? { clientId: id } : {};
  };
  const normalized = search.trim().toLowerCase();
  const visibleQuotes = useMemo(() => quotes.filter(q => (filter === "Tous" || q.status === filter) && (!normalized || [q.id,q.client,q.subject].join(" ").toLowerCase().includes(normalized))), [quotes,filter,normalized]);
  const visibleInvoices = useMemo(() => invoices.filter(i => (filter === "Tous" || invoiceStatus(i) === filter) && (!normalized || [i.id,i.client,i.subject].join(" ").toLowerCase().includes(normalized))), [invoices,filter,normalized]);
  const visibleRequests = requests.filter(r => (filter === "Tous" || r.status === filter) && (!normalized || [r.id,r.client,r.subject].join(" ").toLowerCase().includes(normalized)));

  if (page === "devis") return <div className="space-y-5">
    <PageHeading title="Devis" description="Préparez vos propositions, suivez les réponses et relancez vos clients." action={<Button onClick={() => { setShowForm(v => !v); setQuoteForm({client:"",subject:"",amount:"",interventionId:""}); }} >{showForm ? "Fermer" : "Nouveau devis"}</Button>} />
    <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Liste de démonstration conservée localement sur ce navigateur. Ces devis ne sont pas des documents commerciaux définitifs et ne sont pas transmis au client.</p>
    {reports.filter(r => r.status === "valide" && r.followUp === "Devis à établir" && !quotes.some(q => q.interventionId === r.interventionId)).map(report => { const intervention = interventions.find(i => i.id === report.interventionId); return intervention ? <Card key={report.interventionId}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-xs text-muted-foreground">{intervention.id} · {intervention.client} · {intervention.equipment}</p><p className="font-semibold text-navy">Bon validé — devis à préparer</p><p className="text-sm text-muted-foreground">{intervention.reason}</p></div><Button onClick={() => { setQuoteForm({client:intervention.client,subject:`Suite à intervention ${intervention.id} — ${intervention.equipment}`,amount:"",interventionId:intervention.id}); setShowForm(true); }}>Préparer le devis</Button></CardContent></Card> : null; })}
    {showForm && <Card><CardHeader><CardTitle>Nouveau devis</CardTitle></CardHeader><CardContent><form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); if (!quoteForm.client.trim() || !quoteForm.subject.trim() || Number(quoteForm.amount) <= 0) { toast.error("Complétez tous les champs avec un montant valide."); return; } setQuotes(prev => [{id:`DEV-${new Date().getFullYear()}-${Date.now()}`,client:quoteForm.client,...clientIdentity(quoteForm.client),subject:quoteForm.subject,date:new Date().toLocaleDateString("fr-FR"),amount:Number(quoteForm.amount),status:"Brouillon",...(quoteForm.interventionId?{interventionId:quoteForm.interventionId}:{})},...prev]); setShowForm(false); toast.success("Devis ajouté à la maquette."); }}><div className="space-y-2"><Label>Client</Label><Select value={quoteForm.client} onValueChange={value=>setQuoteForm({...quoteForm,client:value})}><SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger><SelectContent>{clientOptions.map(client=><SelectItem key={client.id} value={client.name}>{client.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Objet</Label><Input required value={quoteForm.subject} onChange={e=>setQuoteForm({...quoteForm,subject:e.target.value})} placeholder="Objet du devis" /></div><div className="space-y-2"><Label>Montant TTC (€)</Label><Input required type="number" min="1" step="0.01" value={quoteForm.amount} onChange={e=>setQuoteForm({...quoteForm,amount:e.target.value})} /></div>
      {quoteForm.interventionId && <div className="sm:col-span-2 rounded-md bg-muted p-3 text-sm">Devis rattaché à l’intervention <strong>{quoteForm.interventionId}</strong>.</div>}<div className="flex items-end"><Button type="submit">Enregistrer le devis</Button></div></form></CardContent></Card>}
    <div className="flex flex-col gap-3 sm:flex-row"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un devis, un client…" /><Select value={filter} onValueChange={setFilter}><SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger><SelectContent>{["Tous","Brouillon","Envoyé","Accepté","Refusé"].map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div>
    <Card className="divide-y p-0">{visibleQuotes.length===0 ? <Empty>Aucun devis trouvé.</Empty> : visibleQuotes.map(q=><div key={q.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0"><p className="text-xs text-muted-foreground">{q.id} · {q.date} · {q.client}{q.interventionId?` · Intervention ${q.interventionId}`:""}</p><p className="font-semibold text-navy">{q.subject}</p><p className="font-bold">{euro(q.amount)}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={q.status==="Accepté"?"default":q.status==="Refusé"?"destructive":"secondary"}>{q.status}</Badge>{q.status==="Brouillon" && <Button size="sm" variant="outline" onClick={()=>{setQuotes(p=>p.map(x=>x.id===q.id?{...x,status:"Envoyé"}:x));toast.success("Devis marqué comme envoyé.");}}>Marquer envoyé</Button>}{q.status==="Envoyé" && <><Button size="sm" onClick={()=>{setQuotes(p=>p.map(x=>x.id===q.id?{...x,status:"Accepté"}:x));toast.success("Devis accepté.");}}>Accepter</Button><Button size="sm" variant="outline" onClick={()=>setQuotes(p=>p.map(x=>x.id===q.id?{...x,status:"Refusé"}:x))}>Refuser</Button></>}{q.status==="Accepté" && (()=>{const linked=invoices.find(i=>i.quoteId===q.id);return linked?<Badge variant="outline">Facture {linked.id}</Badge>:<Button size="sm" onClick={()=>{const dueDate=new Date();dueDate.setDate(dueDate.getDate()+30);const invoiceId=`FAC-${new Date().getFullYear()}-${Date.now()}`;setInvoices(p=>[{id:invoiceId,client:q.client,...(q.clientId?{clientId:q.clientId}:{}),subject:q.subject,date:new Date().toLocaleDateString("fr-FR"),due:dueDate.toLocaleDateString("fr-FR"),amount:q.amount,status:"En attente",quoteId:q.id},...p]);toast.success("Facture brouillon créée à partir du devis accepté.");}}>Créer la facture</Button>;})()}</div></div>)}</Card>
  </div>;

  if (page === "factures") return <div className="space-y-5">
    <PageHeading title="Factures" description="Suivez les règlements et identifiez les factures à relancer." action={<Button onClick={()=>setShowInvoiceForm(v=>!v)}>{showInvoiceForm?"Fermer":"Nouvelle facture"}</Button>} />
    <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Liste de démonstration conservée localement sur ce navigateur. La création ci-dessous ne génère pas une facture légale et aucun envoi ou archivage serveur n’est effectué.</p>
    {showInvoiceForm&&<Card><CardHeader><CardTitle>Créer une facture</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();if(!invoiceForm.client.trim()||!invoiceForm.subject.trim()||Number(invoiceForm.amount)<=0){toast.error("Renseignez le client, l'objet et un montant valide.");return;}const id=`FAC-${new Date().getFullYear()}-${Date.now()}`;setInvoices(p=>[{id,client:invoiceForm.client,...clientIdentity(invoiceForm.client),subject:invoiceForm.subject,date:new Date().toLocaleDateString("fr-FR"),due:new Date(invoiceForm.due+"T00:00:00").toLocaleDateString("fr-FR"),amount:Number(invoiceForm.amount),status:"En attente"},...p]);setInvoiceForm({client:"",subject:"",amount:"",due:"2027-01-05"});setShowInvoiceForm(false);toast.success("Facture créée dans la maquette.");}}><div className="space-y-2"><Label>Client *</Label><Select value={invoiceForm.client} onValueChange={value=>setInvoiceForm({...invoiceForm,client:value})}><SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger><SelectContent>{clientOptions.map(client=><SelectItem key={client.id} value={client.name}>{client.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Objet *</Label><Input required value={invoiceForm.subject} onChange={e=>setInvoiceForm({...invoiceForm,subject:e.target.value})}/></div><div className="space-y-2"><Label>Montant TTC *</Label><Input required type="number" min="1" step="0.01" value={invoiceForm.amount} onChange={e=>setInvoiceForm({...invoiceForm,amount:e.target.value})}/></div><div className="space-y-2"><Label>Date d'échéance *</Label><Input required type="date" value={invoiceForm.due} onChange={e=>setInvoiceForm({...invoiceForm,due:e.target.value})}/></div><div className="sm:col-span-2"><Button type="submit">Enregistrer la facture</Button></div></form><p className="mt-2 text-xs text-muted-foreground">Création locale de démonstration ; aucun envoi ou archivage serveur n'est effectué.</p></CardContent></Card>}
    <div className="grid gap-3 sm:grid-cols-3">{[{label:"Total facturé",value:euro(invoices.reduce((s,i)=>s+i.amount,0))},{label:"Reste à encaisser",value:euro(invoices.reduce((s,i)=>s+invoiceBalance(i),0))},{label:"Factures à relancer",value:String(invoices.filter(i=>invoiceStatus(i)==="En retard").length)}].map(x=><Card key={x.label}><CardContent className="p-4"><p className="text-sm text-muted-foreground">{x.label}</p><p className="mt-1 text-2xl font-bold text-navy">{x.value}</p></CardContent></Card>)}</div>
    <div className="flex flex-col gap-3 sm:flex-row"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une facture, un client…" /><Select value={filter} onValueChange={setFilter}><SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger><SelectContent>{["Tous","Payée","Partiellement payée","En attente","En retard"].map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div>
    <Card className="divide-y p-0">{visibleInvoices.length===0 ? <Empty>Aucune facture trouvée.</Empty> : visibleInvoices.map(i=>{const paid=invoicePaidAmount(i),balance=invoiceBalance(i),status=invoiceStatus(i);return <div key={i.id} className="space-y-3 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-muted-foreground">{i.id} · {i.date} · {i.client}</p><p className="font-semibold text-navy">{i.subject}</p><p className="text-sm text-muted-foreground">Échéance : {i.due}</p></div><div className="flex items-center gap-3"><div className="text-right"><p className="font-bold">{euro(i.amount)}</p><Badge variant={status==="Payée"?"default":status==="En retard"?"destructive":"secondary"}>{status}</Badge></div>{balance>0&&<Button size="sm" onClick={()=>{setPaymentInvoiceId(paymentInvoiceId===i.id?null:i.id);setPaymentForm({amount:balance.toFixed(2),date:new Date().toISOString().slice(0,10),method:"Virement",reference:""});}}>Enregistrer un règlement</Button>}<Button size="sm" variant="outline" onClick={()=>window.print()}>Imprimer</Button></div></div><div className="grid gap-2 rounded-md bg-muted/50 p-3 text-sm sm:grid-cols-3"><p>Montant facturé : <strong>{euro(i.amount)}</strong></p><p>Déjà réglé : <strong>{euro(paid)}</strong></p><p>Reste à payer : <strong>{euro(balance)}</strong></p></div>{paymentInvoiceId===i.id&&<form className="grid gap-3 rounded-md border p-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();const amount=Number(paymentForm.amount);if(!Number.isFinite(amount)||amount<=0||amount>balance+0.000001){toast.error("Le montant doit être positif et ne pas dépasser le solde restant.");return;}const date=new Date(paymentForm.date+"T00:00:00");if(Number.isNaN(date.getTime())){toast.error("Sélectionnez une date de règlement valide.");return;}const payment:Payment={id:"PAY-"+Date.now(),date:date.toLocaleDateString("fr-FR"),amount,...(paymentForm.method?{method:paymentForm.method}:{}),...(paymentForm.reference.trim()?{reference:paymentForm.reference.trim()}:{})};setInvoices(previous=>previous.map(invoice=>invoice.id===i.id?{...invoice,payments:[...(invoice.payments??[]),payment]}:invoice));setPaymentInvoiceId(null);toast.success("Règlement enregistré dans la maquette.");}}><div className="space-y-2"><Label>Montant reçu (€) *</Label><Input required type="number" min="0.01" max={balance} step="0.01" value={paymentForm.amount} onChange={e=>setPaymentForm({...paymentForm,amount:e.target.value})}/></div><div className="space-y-2"><Label>Date du règlement *</Label><Input required type="date" value={paymentForm.date} onChange={e=>setPaymentForm({...paymentForm,date:e.target.value})}/></div><div className="space-y-2"><Label>Moyen de paiement</Label><Select value={paymentForm.method} onValueChange={value=>setPaymentForm({...paymentForm,method:value})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["Virement","Espèces","Carte bancaire","Chèque","Mobile money","Autre"].map(method=><SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Référence (facultatif)</Label><Input value={paymentForm.reference} onChange={e=>setPaymentForm({...paymentForm,reference:e.target.value})} placeholder="N° de transaction, reçu…"/></div><div className="flex gap-2 sm:col-span-2"><Button type="submit">Valider le règlement</Button><Button type="button" variant="outline" onClick={()=>setPaymentInvoiceId(null)}>Annuler</Button></div></form>}{(i.payments?.length??0)>0&&<div className="space-y-2"><p className="text-sm font-semibold">Historique des règlements</p>{i.payments?.map(payment=><div key={payment.id} className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"><span>{payment.date} · {payment.method??"Moyen non précisé"}{payment.reference?" · Réf. "+payment.reference:""}</span><strong className="text-foreground">{euro(payment.amount)}</strong></div>)}</div>}</div>;})}</Card>
  </div>;

  if (page === "demandes") return <div className="space-y-5">
    <PageHeading title="Demandes clients" description="Centralisez les demandes reçues depuis le portail ou par téléphone." />
    <div className="flex flex-col gap-3 sm:flex-row"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une demande…" /><Select value={filter} onValueChange={setFilter}><SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger><SelectContent>{["Tous","Nouvelle","En cours","Traitée"].map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div>
    <Card className="divide-y p-0">{visibleRequests.length===0?<Empty>Aucune demande trouvée.</Empty>:visibleRequests.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-xs text-muted-foreground">{r.id} · {r.date} · {r.client}</p><p className="font-semibold text-navy">{r.subject}</p><Badge variant={r.priority==="Urgente"?"destructive":"secondary"}>{r.priority}</Badge></div><div className="flex items-center gap-2"><Badge variant="outline">{r.status}</Badge>{r.status!=="Traitée" && <Button size="sm" onClick={()=>{setRequests(p=>p.map(x=>x.id===r.id?{...x,status:x.status==="Nouvelle"?"En cours":"Traitée"}:x));toast.success("Statut de la demande mis à jour.");}}> {r.status==="Nouvelle"?"Prendre en charge":"Marquer traitée"} </Button>}</div></div>)}</Card>
  </div>;

  if (page === "utilisateurs") return <div className="space-y-5">
    <PageHeading title="Utilisateurs et accès" description="Gérez les comptes de l'équipe et leurs rôles." action={<Button onClick={()=>setShowForm(v=>!v)}>{showForm?"Fermer":"Ajouter un utilisateur"}</Button>} />
    {showForm && <Card><CardHeader><CardTitle>Nouvel utilisateur</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-3" onSubmit={e=>{e.preventDefault();if(!userForm.name.trim()||!userForm.email.includes("@")){toast.error("Saisissez un nom et une adresse e-mail valide.");return;}setUsers(p=>[...p,{id:Math.max(0,...p.map(x=>x.id))+1,...userForm,active:true}]);setUserForm({name:"",email:"",role:"Technicien"});setShowForm(false);toast.success("Utilisateur ajouté à la maquette.");}}><div className="space-y-2"><Label>Nom complet</Label><Input required value={userForm.name} onChange={e=>setUserForm({...userForm,name:e.target.value})}/></div><div className="space-y-2"><Label>E-mail</Label><Input required type="email" value={userForm.email} onChange={e=>setUserForm({...userForm,email:e.target.value})}/></div><div className="space-y-2"><Label>Rôle</Label><Select value={userForm.role} onValueChange={v=>setUserForm({...userForm,role:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["Administrateur","Technicien","Secrétaire","Employé"].map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div><div className="sm:col-span-3"><Button type="submit">Créer l'utilisateur</Button></div></form></CardContent></Card>}
    <Card className="divide-y p-0">{users.map(u=><div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold text-navy">{u.name}</p><p className="text-sm text-muted-foreground">{u.email} · {u.role}</p></div><div className="flex items-center gap-3"><Badge variant={u.active?"default":"secondary"}>{u.active?"Actif":"Désactivé"}</Badge><Button size="sm" variant="outline" onClick={()=>setUsers(p=>p.map(x=>x.id===u.id?{...x,active:!x.active}:x))}>{u.active?"Désactiver":"Activer"}</Button></div></div>)}</Card>
  </div>;

  if (page === "rentabilite") {
    const totalInvoiced = invoices.reduce((sum, invoice) => sum + Math.max(0, invoice.amount), 0);
    const totalCollected = invoices.reduce((sum, invoice) => sum + invoicePaidAmount(invoice), 0);
    const totalOutstanding = invoices.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
    const overdueInvoices = invoices.filter(invoice => invoiceStatus(invoice) === "En retard");
    const overdueBalance = overdueInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
    const metrics = [
      { label: "Total facturé", value: euro(totalInvoiced), detail: invoices.length + " facture(s)" },
      { label: "Total encaissé", value: euro(totalCollected), detail: "Règlements enregistrés" },
      { label: "Reste à encaisser", value: euro(totalOutstanding), detail: "Toutes les factures non soldées" },
      { label: "Retards de paiement", value: euro(overdueBalance), detail: overdueInvoices.length + " facture(s) échue(s)" },
    ];
    return <div className="space-y-5">
      <PageHeading title="Suivi financier" description="Synthèse calculée à partir des factures et règlements enregistrés." />
      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Ces indicateurs reflètent uniquement les données de démonstration enregistrées dans ce navigateur. Ils ne constituent pas une comptabilité certifiée.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(metric => <Card key={metric.label}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{metric.label}</p><p className="mt-2 text-2xl font-bold text-navy">{metric.value}</p><p className="mt-1 text-xs text-muted-foreground">{metric.detail}</p></CardContent></Card>)}</div>
      <Card><CardHeader><CardTitle>État des factures</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(["Payée", "Partiellement payée", "En attente", "En retard"] as const).map(status => { const matching = invoices.filter(invoice => invoiceStatus(invoice) === status); const amount = matching.reduce((sum, invoice) => sum + (status === "Payée" ? invoice.amount : invoiceBalance(invoice)), 0); return <div key={status} className="rounded-md border p-3"><p className="text-sm text-muted-foreground">{status}</p><p className="mt-1 text-xl font-semibold">{matching.length}</p><p className="text-sm">{euro(amount)}</p></div>; })}</CardContent></Card>
    </div>;
  }

  if (page === "parametres") return <div className="space-y-5">
    <PageHeading title="Paramètres" description="Informations générales et préférences de fonctionnement." />
    <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Ces paramètres sont conservés dans ce navigateur uniquement. Le régime fiscal reste à configurer et ces coordonnées ne remplacent pas encore les mentions légales des documents.</p>
    <Card><CardHeader><CardTitle>Informations de l'entreprise</CardTitle></CardHeader><CardContent><form className="grid gap-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();toast.success("Paramètres enregistrés sur ce navigateur.");}}><div className="space-y-2"><Label>Nom de l'entreprise</Label><Input value={companySettings.company} onChange={e=>updateCompanySettings({company:e.target.value})}/></div><div className="space-y-2"><Label>Téléphone</Label><Input value={companySettings.phone} onChange={e=>updateCompanySettings({phone:e.target.value})}/></div><div className="space-y-2"><Label>E-mail</Label><Input type="email" value={companySettings.email} onChange={e=>updateCompanySettings({email:e.target.value})}/></div><div className="space-y-2"><Label>Adresse</Label><Input value={companySettings.address} onChange={e=>updateCompanySettings({address:e.target.value})}/></div><div className="flex items-center justify-between border-t pt-3"><Label>Rappels automatiques</Label><Switch checked={companySettings.reminders} onCheckedChange={v=>updateCompanySettings({reminders:v})}/></div><div className="flex items-center justify-between border-t pt-3"><Label>Portail client activé</Label><Switch checked={companySettings.clientPortal} onCheckedChange={v=>updateCompanySettings({clientPortal:v})}/></div><div className="sm:col-span-2"><Button type="submit">Enregistrer les paramètres</Button></div></form></CardContent></Card>
  </div>;

  if (page === "envois") return <div className="space-y-5">
    <PageHeading title="Envois et messages" description="Préparez un message destiné à un client et simulez son envoi." />
    <Card><CardHeader><CardTitle>Nouveau message</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={e=>{e.preventDefault();if(!recipient.trim()||!message.trim()){toast.error("Indiquez un destinataire et un message.");return;}setSentMessages(p=>[`${new Date().toLocaleString("fr-FR")} · ${recipient} · ${template}`,...p]);toast.success("Message ajouté à l'historique de démonstration.");}}><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label>Destinataire</Label><Input value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Nom ou adresse e-mail du client"/></div><div className="space-y-2"><Label>Type de message</Label><Select value={template} onValueChange={v=>{setTemplate(v);setMessage(v==="Relance de facture"?"Bonjour, nous vous rappelons qu'une facture reste à régler. Contactez-nous si besoin.":"Bonjour, nous vous confirmons votre rendez-vous avec l'équipe Wanda Froid.");}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["Confirmation de rendez-vous","Relance de facture","Rapport d'intervention disponible","Message libre"].map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div></div><div className="space-y-2"><Label>Message</Label><Textarea rows={5} value={message} onChange={e=>setMessage(e.target.value)}/></div><Button type="submit">Ajouter à l'historique d'envoi</Button></form></CardContent></Card>
    <Card><CardHeader><CardTitle>Historique des envois simulés</CardTitle></CardHeader><CardContent>{sentMessages.length? <ul className="space-y-2">{sentMessages.map((x,i)=><li key={i} className="rounded-lg border p-3 text-sm">{x}</li>)}</ul>:<Empty>Aucun envoi pendant cette session.</Empty>}</CardContent></Card>
    <p className="text-xs text-muted-foreground">Aucun e-mail ou SMS réel n'est envoyé dans cette maquette.</p>
  </div>;

  if (page === "mon-profil") return <div className="space-y-5">
    <PageHeading title="Mon profil" description="Consultez et modifiez vos coordonnées professionnelles." />
    <Card><CardHeader><CardTitle>Mes informations</CardTitle></CardHeader><CardContent><form className="grid gap-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();toast.success("Profil enregistré sur ce navigateur.");}}><div className="space-y-2"><Label>Nom complet</Label><Input value={profile.name} onChange={e=>updateProfile({name:e.target.value})}/></div><div className="space-y-2"><Label>E-mail</Label><Input type="email" value={profile.email} onChange={e=>updateProfile({email:e.target.value})}/></div><div className="space-y-2"><Label>Téléphone</Label><Input value={profile.phone} onChange={e=>updateProfile({phone:e.target.value})}/></div><div className="flex items-end"><Button type="submit">Enregistrer mon profil</Button></div></form></CardContent></Card>
  </div>;

  return <div className="rounded-xl border border-dashed bg-card p-8 text-center"><h1 className="text-xl font-bold text-navy">Page en préparation</h1><p className="mt-2 text-sm text-muted-foreground">Cette rubrique sera complétée dans la prochaine étape.</p></div>;
}
