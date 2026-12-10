import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type TaxRate = {
  id: string;
  label: string;
  tax_type: string;
  tax_code: string | null;
  rate: number;
  is_default: boolean;
  is_active: boolean;
  valid_from: string | null;
  valid_until: string | null;
};


export function CompanyTaxRatesSettings() {
  const qc = useQueryClient();
  const [label, setLabel] = useState("");
  const [taxType, setTaxType] = useState("Taxe sur vente");
  const [taxCode, setTaxCode] = useState("");
  const [rate, setRate] = useState("");
  const rates = useQuery({
    queryKey: ["company", "tax-rates", "admin"],
    queryFn: async () => {
      const { data, error } = await supabase.from("company_tax_rates").select("*").order("rate").order("label");
      if (error) throw error;
      return data as TaxRate[];
    },
  });
  const addRate = useMutation({
    mutationFn: async () => {
      const numericRate = Number(rate);
      if (label.trim().length < 2 || !Number.isFinite(numericRate) || numericRate < 0 || numericRate > 100) {
        throw new Error("Renseignez un libellé et un taux compris entre 0 et 100.");
      }
      const { error } = await supabase.from("company_tax_rates").insert({
        label: label.trim(),
        tax_type: taxType.trim() || "Taxe sur vente",
        tax_code: taxCode.trim() || null,
        rate: numericRate,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["company", "tax-rates"] });
      setLabel(""); setTaxCode(""); setRate("");
      toast.success("Taux ajouté. Il reste à le définir comme taux par défaut si nécessaire.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Ajout du taux impossible."),
  });
  const setDefault = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("set_company_tax_rate_default", { p_tax_rate_id: id });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["company", "tax-rates"] });
      toast.success("Taux par défaut mis à jour.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Modification du taux par défaut impossible."),
  });
  const toggleActive = useMutation({
    mutationFn: async (item: TaxRate) => {
      const { error } = await supabase.from("company_tax_rates").update({ is_active: !item.is_active, is_default: false }).eq("id", item.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["company", "tax-rates"] });
      toast.success("Statut du taux mis à jour.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Modification impossible."),
  });

  return <Card>
    <CardHeader>
      <CardTitle>Barème de taxes de l’entreprise</CardTitle>
      <CardDescription>
        Ajoutez uniquement les taux vérifiés pour le pays et le régime de votre entreprise. Aucun taux légal n’est prérempli par le logiciel.
        Les taux déjà enregistrés sur les documents restent des instantanés et ne sont pas modifiés ici.
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); addRate.mutate(); }}>
        <div className="space-y-1"><Label htmlFor="tax-rate-label">Libellé</Label><Input id="tax-rate-label" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Ex. Taux normal"/></div>
        <div className="space-y-1"><Label htmlFor="tax-rate-type">Type de taxe</Label><Input id="tax-rate-type" value={taxType} onChange={(event) => setTaxType(event.target.value)} placeholder="Taxe sur vente, TVA…"/></div>
        <div className="space-y-1"><Label htmlFor="tax-rate-code">Code (facultatif)</Label><Input id="tax-rate-code" value={taxCode} onChange={(event) => setTaxCode(event.target.value)} placeholder="Code officiel"/></div>
        <div className="space-y-1"><Label htmlFor="tax-rate-value">Taux (%)</Label><Input id="tax-rate-value" type="number" min="0" max="100" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} placeholder="À vérifier"/></div>
        <div className="sm:col-span-2 lg:col-span-4"><Button type="submit" disabled={addRate.isPending}>{addRate.isPending ? "Ajout…" : "Ajouter ce taux"}</Button></div>
      </form>
      {rates.isPending ? <p className="text-sm text-muted-foreground">Chargement du barème…</p> :
        rates.isError ? <p role="alert" className="text-sm text-destructive">Impossible de charger les taux : {rates.error.message}</p> :
        (rates.data ?? []).length === 0 ? <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Aucun taux configuré. Les devis et projets de facture resteront hors taxes tant qu’aucun taux n’aura été défini et affecté.</p> :
        <div className="divide-y rounded-md border">{(rates.data ?? []).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0">
            <p className="font-medium">{item.label} · {item.rate}%</p>
            <p className="text-xs text-muted-foreground">{item.tax_type}{item.tax_code ? " · " + item.tax_code : ""}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {item.is_default && <Badge>Taux par défaut</Badge>}
            {!item.is_active && <Badge variant="outline">Inactif</Badge>}
            {item.is_active && !item.is_default && <Button size="sm" variant="outline" disabled={setDefault.isPending} onClick={() => setDefault.mutate(item.id)}>Définir par défaut</Button>}
            <Button size="sm" variant="ghost" disabled={toggleActive.isPending} onClick={() => toggleActive.mutate(item)}>{item.is_active ? "Désactiver" : "Réactiver"}</Button>
          </div>
        </div>)}</div>}
    </CardContent>
  </Card>;
}
