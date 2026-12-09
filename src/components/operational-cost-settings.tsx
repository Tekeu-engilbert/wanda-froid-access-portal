import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Technician = { id: string; prenom: string | null; nom: string | null };
type Rate = { technician_id: string; hourly_cost_ht: number; currency: string; effective_from: string };
type RateHistory = { id: string; technician_id: string; hourly_cost_ht: number; currency: string; effective_from: string; effective_to: string | null };
type OvertimePremium = { id: string; technician_id: string; premium_percent: number; effective_from: string; effective_to: string | null };
type Intervention = { id: string; reference: string; status: string };
type TravelCost = { intervention_id: string; currency: string; travel_minutes: number; travel_cost_ht: number; other_cost_ht: number; note: string | null };

type PagedQuery<T> = {
  range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>;
};

async function fetchAllRows<T>(queryFactory: () => PagedQuery<T>): Promise<T[]> {
  const pageSize = 500;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryFactory().range(from, from + pageSize - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

const businessToday = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const currencyLabel = (value: number, currency: string) => {
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
  } catch {
    return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + " " + currency;
  }
};

export function OperationalCostSettings() {
  const [rates, setRates] = useState<Record<string,string>>({});
  const [rateDates, setRateDates] = useState<Record<string,string>>({});
  const [overtimePremiums, setOvertimePremiums] = useState<Record<string,string>>({});
  const [overtimeDates, setOvertimeDates] = useState<Record<string,string>>({});
  const [travel, setTravel] = useState<Record<string,{minutes:string;cost:string;other:string;note:string;currency?:string}>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const companySettings = useQuery({
    queryKey: ["company", "operational-cost-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("company_settings").select("currency,timezone").eq("id", 1).maybeSingle();
      if (error) throw error;
      return { currency: data?.currency?.trim() || "", timezone: data?.timezone || "UTC" };
    },
    staleTime: 60_000,
  });
  const currency = companySettings.data?.currency || "";
  const timeZone = companySettings.data?.timezone || "UTC";
  const today = businessToday(timeZone);
  const technicians = useQuery({ queryKey:["profitability","technicians"], queryFn:async()=>{const {data,error}=await supabase.rpc("list_active_technicians");if(error)throw error;return (data??[]) as Technician[];} });
  const savedRates = useQuery({ queryKey:["profitability","technician-rates"], queryFn:()=>fetchAllRows<Rate>(()=>supabase.from("technician_cost_rates").select("technician_id,hourly_cost_ht,currency,effective_from")) });
  const rateHistory = useQuery({ queryKey:["profitability","technician-rate-history"], queryFn:()=>fetchAllRows<RateHistory>(()=>supabase.from("technician_cost_rate_history").select("id,technician_id,hourly_cost_ht,currency,effective_from,effective_to").order("effective_from",{ascending:false})) });
  const overtimeHistory = useQuery({ queryKey:["profitability","technician-overtime-premiums"], queryFn:()=>fetchAllRows<OvertimePremium>(()=>supabase.from("technician_overtime_premium_history").select("id,technician_id,premium_percent,effective_from,effective_to").order("effective_from",{ascending:false})) });
  const interventions = useQuery({ queryKey:["profitability","interventions"], queryFn:()=>fetchAllRows<Intervention>(()=>supabase.from("interventions").select("id,reference,status").order("created_at",{ascending:false})) });
  const savedTravel = useQuery({ queryKey:["profitability","travel-costs"], queryFn:async()=>{
    try {
      return await fetchAllRows<TravelCost>(()=>supabase.from("intervention_operational_costs").select("intervention_id,currency,travel_minutes,travel_cost_ht,other_cost_ht,note"));
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error ? String(error.message) : "";
      if (!/currency|schema cache|column/i.test(message)) throw error;
      const legacyRows = await fetchAllRows<Omit<TravelCost,"currency">>(()=>supabase.from("intervention_operational_costs").select("intervention_id,travel_minutes,travel_cost_ht,other_cost_ht,note"));
      return legacyRows.map(row=>({...row,currency:companySettings.data?.currency || ""}));
    }
  } });
  useEffect(()=>{if(savedRates.data){setRates(Object.fromEntries(savedRates.data.map(r=>[r.technician_id,String(r.hourly_cost_ht)])));setRateDates(Object.fromEntries(savedRates.data.map(r=>[r.technician_id,r.effective_from])));}},[savedRates.data]);
  useEffect(()=>{if(savedTravel.data){setTravel(Object.fromEntries(savedTravel.data.map(r=>[r.intervention_id,{minutes:String(r.travel_minutes),cost:String(r.travel_cost_ht),other:String(r.other_cost_ht),note:r.note??"",currency:r.currency}])));}},[savedTravel.data]);
  const saveRate=async(id:string)=>{if(!currency){toast.error("Configurez d’abord la devise de l’entreprise dans les paramètres généraux.");return;}const value=Number(rates[id]);if(!Number.isFinite(value)||value<0){toast.error("Saisissez un coût horaire HT positif ou nul.");return;}setSaving(id);const {data:auth}=await supabase.auth.getUser();const {error}=await supabase.from("technician_cost_rates").upsert({technician_id:id,hourly_cost_ht:value,currency,effective_from:rateDates[id]||today,updated_by:auth.user?.id},{onConflict:"technician_id"});setSaving(null);if(error)toast.error(error.message);else{toast.success("Coût horaire enregistré.");void savedRates.refetch();void rateHistory.refetch();}};
  const saveOvertimePremium=async(id:string)=>{const value=Number(overtimePremiums[id]);const effectiveFrom=overtimeDates[id]||today;if(!Number.isFinite(value)||value<0||value>500){toast.error("Saisissez une majoration comprise entre 0 et 500 %.");return;}setSaving("overtime-"+id);const {data:auth}=await supabase.auth.getUser();const {error}=await supabase.from("technician_overtime_premium_history").insert({technician_id:id,premium_percent:value,effective_from:effectiveFrom,created_by:auth.user?.id});setSaving(null);if(error)toast.error(error.message);else{toast.success("Taux de majoration enregistré et historisé.");setOvertimePremiums(p=>({...p,[id]:""}));void overtimeHistory.refetch();}};
  const saveTravel=async(id:string)=>{if(!currency){toast.error("Configurez d’abord la devise de l’entreprise dans les paramètres généraux.");return;}const v=travel[id]??{minutes:"0",cost:"0",other:"0",note:""};const minutes=Number(v.minutes),cost=Number(v.cost),other=Number(v.other);if(!Number.isInteger(minutes)||minutes<0||!Number.isFinite(cost)||cost<0||!Number.isFinite(other)||other<0){toast.error("Vérifiez les durées et montants saisis.");return;}setSaving(id);const {data:auth}=await supabase.auth.getUser();const {error}=await supabase.from("intervention_operational_costs").upsert({intervention_id:id,currency:v.currency??currency,travel_minutes:minutes,travel_cost_ht:cost,other_cost_ht:other,note:v.note.trim()||null,updated_by:auth.user?.id},{onConflict:"intervention_id"});setSaving(null);if(error)toast.error(error.message);else{toast.success("Frais d’intervention enregistrés.");void savedTravel.refetch();}};
  const technicianNames = new Map((technicians.data??[]).map(t=>[t.id,[t.prenom,t.nom].filter(Boolean).join(" ")||"Technicien"]));
  return <div className="space-y-4">
    <Card><CardHeader><CardTitle>Coût horaire des techniciens</CardTitle><p className="text-sm text-muted-foreground">Renseignez le coût interne horaire HT en {currency} et sa date d’application. Chaque changement conserve les périodes tarifaires précédentes. Un changement de devise ne convertit pas les anciens montants : leur devise historique reste affichée.</p></CardHeader><CardContent className="space-y-3">{technicians.isPending||savedRates.isPending?<p className="text-sm text-muted-foreground">Chargement…</p>:technicians.data?.length?technicians.data.map(t=><div key={t.id} className="flex flex-wrap items-center gap-2 border-b pb-3 last:border-0"><div className="min-w-40 flex-1 text-sm font-medium">{[t.prenom,t.nom].filter(Boolean).join(" ")||"Technicien"}</div><div className="w-36"><Input type="number" min="0" step="0.01" placeholder={`Coût /h HT (${currency})`} value={rates[t.id]??""} onChange={e=>setRates(p=>({...p,[t.id]:e.target.value}))}/></div><div className="w-40"><Input aria-label="Date d’application du tarif" type="date" value={rateDates[t.id]??today} onChange={e=>setRateDates(p=>({...p,[t.id]:e.target.value}))}/></div><Button size="sm" variant="outline" disabled={saving===t.id} onClick={()=>void saveRate(t.id)}>{saving===t.id?"Enregistrement…":"Enregistrer"}</Button></div>):<p className="text-sm text-muted-foreground">Aucun technicien actif.</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Majoration des heures supplémentaires</CardTitle><p className="text-sm text-muted-foreground">Saisissez le pourcentage validé pour chaque technicien. Aucun taux n’est prérempli. Chaque changement prend effet à la date choisie et conserve l’ancien taux.</p></CardHeader><CardContent className="space-y-3">{technicians.data?.length?technicians.data.map(t=><div key={t.id} className="flex flex-wrap items-center gap-2 border-b pb-3 last:border-0"><div className="min-w-40 flex-1 text-sm font-medium">{[t.prenom,t.nom].filter(Boolean).join(" ")||"Technicien"}</div><div className="w-36"><Input type="number" min="0" max="500" step="0.001" placeholder="Majoration %" value={overtimePremiums[t.id]??""} onChange={e=>setOvertimePremiums(p=>({...p,[t.id]:e.target.value}))}/></div><div className="w-40"><Input aria-label="Date d’application de la majoration" type="date" min={today} value={overtimeDates[t.id]??today} onChange={e=>setOvertimeDates(p=>({...p,[t.id]:e.target.value}))}/></div><Button size="sm" variant="outline" disabled={saving==="overtime-"+t.id} onClick={()=>void saveOvertimePremium(t.id)}>{saving==="overtime-"+t.id?"Enregistrement…":"Enregistrer"}</Button></div>):<p className="text-sm text-muted-foreground">Aucun technicien actif.</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Historique des majorations</CardTitle><p className="text-sm text-muted-foreground">Les périodes précédentes restent consultables et ne sont pas modifiables.</p></CardHeader><CardContent>{overtimeHistory.isPending?<p className="text-sm text-muted-foreground">Chargement…</p>:overtimeHistory.data?.length?<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Technicien</th><th className="p-2">Majoration</th><th className="p-2">Début</th><th className="p-2">Fin</th></tr></thead><tbody>{overtimeHistory.data.map(r=><tr key={r.id} className="border-b"><td className="p-2">{technicianNames.get(r.technician_id)??"Technicien"}</td><td className="p-2">{Number(r.premium_percent).toLocaleString("fr-FR",{maximumFractionDigits:3})} %</td><td className="p-2">{r.effective_from}</td><td className="p-2">{r.effective_to??"En cours / futur"}</td></tr>)}</tbody></table></div>:<p className="text-sm text-muted-foreground">Aucune majoration configurée.</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Historique des coûts horaires</CardTitle><p className="text-sm text-muted-foreground">Chaque tarif est conservé avec sa période d’application. Les modifications à la même date remplacent le tarif de cette journée.</p></CardHeader><CardContent>{rateHistory.isPending?<p className="text-sm text-muted-foreground">Chargement…</p>:rateHistory.data?.length?<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Technicien</th><th className="p-2">Coût horaire HT</th><th className="p-2">Début</th><th className="p-2">Fin</th></tr></thead><tbody>{rateHistory.data.map(r=><tr key={r.id} className="border-b"><td className="p-2">{technicianNames.get(r.technician_id)??"Technicien"}</td><td className="p-2">{currencyLabel(Number(r.hourly_cost_ht), r.currency)}</td><td className="p-2">{r.effective_from}</td><td className="p-2">{r.effective_to??"En cours / futur"}</td></tr>)}</tbody></table></div>:<p className="text-sm text-muted-foreground">Aucun historique tarifaire pour le moment.</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Frais par intervention</CardTitle><p className="text-sm text-muted-foreground">Saisissez le temps de déplacement, son coût HT et les autres frais directs HT. Les montants restent internes.</p></CardHeader><CardContent className="space-y-4">{interventions.isPending||savedTravel.isPending?<p className="text-sm text-muted-foreground">Chargement…</p>:interventions.data?.length?interventions.data.map(i=>{const v=travel[i.id]??{minutes:"0",cost:"0",other:"0",note:"",currency};return <div key={i.id} className="space-y-2 border-b pb-4 last:border-0"><div className="text-sm font-semibold">{i.reference} <span className="font-normal text-muted-foreground">· {i.status}</span></div>{v.currency && currency && v.currency!==currency&&<p className="text-xs text-amber-700">Ces frais restent enregistrés en {v.currency}. Le changement de devise de l’entreprise ne les convertit pas.</p>}<div className="grid gap-2 sm:grid-cols-3"><label className="text-xs text-muted-foreground">Déplacement (minutes)<Input type="number" min="0" step="1" value={v.minutes} onChange={e=>setTravel(p=>({...p,[i.id]:{...v,minutes:e.target.value}}))}/></label><label className="text-xs text-muted-foreground">Coût déplacement HT ({v.currency ?? currency})<Input type="number" min="0" step="0.01" value={v.cost} onChange={e=>setTravel(p=>({...p,[i.id]:{...v,cost:e.target.value}}))}/></label><label className="text-xs text-muted-foreground">Autres frais directs HT ({v.currency ?? currency})<Input type="number" min="0" step="0.01" value={v.other} onChange={e=>setTravel(p=>({...p,[i.id]:{...v,other:e.target.value}}))}/></label></div><div className="flex flex-wrap gap-2"><Input className="min-w-48 flex-1" maxLength={1000} placeholder="Note interne (facultatif)" value={v.note} onChange={e=>setTravel(p=>({...p,[i.id]:{...v,note:e.target.value}}))}/><Button size="sm" variant="outline" disabled={saving===i.id} onClick={()=>void saveTravel(i.id)}>{saving===i.id?"Enregistrement…":"Enregistrer les frais"}</Button></div></div>}):<p className="text-sm text-muted-foreground">Aucune intervention enregistrée.</p>}</CardContent></Card>
  </div>;
}
