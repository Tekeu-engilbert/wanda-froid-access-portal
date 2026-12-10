/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase nested relation rows are currently typed through the shared ungenerated client schema. */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, RefreshCw, Truck, ClipboardCheck, ArrowDownToLine, Trash2, Wallet, AlertTriangle, CalendarClock, BadgeEuro } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getBusinessTimeZone } from "@/lib/business-time";
import { useCompanyTimezone } from "@/lib/use-company-timezone";

const db = supabase as any;
const money = (value: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(value || 0));
const qty = (value: number) => Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 3 });
const today = () => new Date().toLocaleDateString("fr-CA", { timeZone: getBusinessTimeZone() });
const statusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  commandee: "Commandée",
  partiellement_recue: "Partiellement reçue",
  recue: "Réceptionnée",
  annulee: "Annulée",
};
const statusVariant = (status: string) => status === "recue" ? "default" : status === "partiellement_recue" ? "secondary" : status === "annulee" ? "destructive" : "outline";

export function PurchasesManagementPage() {
  useCompanyTimezone();
  const { roles } = useRole();
  const canManage = roles.includes("admin") || roles.includes("secretaire");
  const qc = useQueryClient();
  const [supplierForm, setSupplierForm] = useState({ name: "", contact_name: "", email: "", phone: "", vat_number: "", notes: "" });
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [orderForm, setOrderForm] = useState({ reference: "", supplier_id: "", order_date: today(), expected_date: "", notes: "" });
  const [orderLines, setOrderLines] = useState([{ id: "line-1", spare_part_id: "", quantity: "1", unit_cost_ht: "" }]);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, string>>({});
  const [receiptNotes, setReceiptNotes] = useState("");
  const [returnQuantities, setReturnQuantities] = useState<Record<string, string>>({});
  const [returnNotes, setReturnNotes] = useState("");
  const [invoiceForm, setInvoiceForm] = useState({ invoice_number: "", invoice_date: today(), due_date: "", notes: "" });
  const [invoiceLineValues, setInvoiceLineValues] = useState<Record<string, { quantity: string; unit_price_ht: string; vat_rate: string }>>({});
  const [paymentFormValues, setPaymentFormValues] = useState<Record<string, { amount: string; payment_date: string; payment_method: string; payment_reference: string; notes: string }>>({});
  const [paymentReversalReasons, setPaymentReversalReasons] = useState<Record<string, string>>({});
  const [creditNoteForms, setCreditNoteForms] = useState<Record<string, { number: string; date: string; reason: string; ht: string; vat: string; ttc: string; returnId: string }>>({});
  const [creditRefundForms, setCreditRefundForms] = useState<Record<string, { amount: string; date: string; method: string; reference: string; notes: string }>>({});
  const [financeFrom, setFinanceFrom] = useState("");
  const [financeTo, setFinanceTo] = useState("");
  const [financeSupplierId, setFinanceSupplierId] = useState("all");

  const suppliersQuery = useQuery({ queryKey: ["business", "suppliers"], enabled: canManage, queryFn: async () => {
    const { data, error } = await db.from("suppliers").select("id,name,contact_name,email,phone,vat_number,active").eq("active", true).order("name");
    if (error) throw error; return data ?? [];
  }});
  const partsQuery = useQuery({ queryKey: ["business", "spare-parts"], enabled: canManage, queryFn: async () => {
    const { data, error } = await db.from("spare_parts").select("id,reference,designation,unit,unit_cost_ht,current_stock,active").eq("active", true).order("designation");
    if (error) throw error; return data ?? [];
  }});
  const ordersQuery = useQuery({ queryKey: ["business", "purchase-orders"], enabled: canManage, queryFn: async () => {
    const { data, error } = await db.from("purchase_orders").select("id,reference,status,order_date,expected_date,created_at,supplier_id,suppliers(name)").order("created_at", { ascending: false }).limit(100);
    if (error) throw error; return data ?? [];
  }});
  const financeInvoicesQuery = useQuery({ queryKey: ["business", "supplier-invoice-finance"], enabled: canManage, queryFn: async () => {
    const { data, error } = await db.from("supplier_invoices").select("id,supplier_id,purchase_order_id,invoice_number,invoice_date,due_date,total_ht,total_vat,total_ttc,suppliers(name),supplier_invoice_items(id,description,purchase_order_item_id,billed_quantity,unit_price_ht,line_ht,line_vat,line_ttc,purchase_order_items(unit_cost_ht_snapshot,purchase_receipt_items(quantity_received,returned_quantity,supplier_return_items(quantity_returned)))),supplier_invoice_payments(id,amount,payment_date,supplier_invoice_payment_reversals(id,reversal_date,reason)),supplier_credit_notes(id,credit_note_number,credit_note_date,reason,total_ht,total_vat,total_ttc,supplier_credit_note_refunds(id,amount,refund_date,refund_method,refund_reference,notes))").order("invoice_date", { ascending: false }).limit(1000);
    if (error) throw error; return data ?? [];
  }});
  const itemsQuery = useQuery({ queryKey: ["business", "purchase-orders", selectedOrderId, "items"], enabled: canManage && !!selectedOrderId, queryFn: async () => {
    const { data, error } = await db.from("purchase_order_items").select("id,description,ordered_quantity,received_quantity,unit_cost_ht_snapshot,spare_parts(reference,designation,unit)").eq("purchase_order_id", selectedOrderId).order("created_at");
    if (error) throw error; return data ?? [];
  }});
  const receiptsQuery = useQuery({ queryKey: ["business", "purchase-orders", selectedOrderId, "receipts"], enabled: canManage && !!selectedOrderId, queryFn: async () => {
    const { data, error } = await db.from("purchase_receipts").select("id,reference,received_at,notes,purchase_receipt_items(quantity_received,unit_cost_ht_snapshot,purchase_order_items(description))").eq("purchase_order_id", selectedOrderId).order("received_at", { ascending: false });
    if (error) throw error; return data ?? [];
  }});
  const returnableItemsQuery = useQuery({ queryKey: ["business", "purchase-orders", selectedOrderId, "returnable-items"], enabled: canManage && !!selectedOrderId, queryFn: async () => {
    const { data, error } = await db.from("purchase_receipt_items")
      .select("id,quantity_received,returned_quantity,unit_cost_ht_snapshot,purchase_receipts!inner(purchase_order_id),purchase_order_items(description,spare_parts(reference,unit))")
      .eq("purchase_receipts.purchase_order_id", selectedOrderId)
      .order("created_at");
    if (error) throw error; return data ?? [];
  }});
  const invoiceItemsQuery = useQuery({ queryKey: ["business", "purchase-orders", selectedOrderId, "invoiced-items"], enabled: canManage && !!selectedOrderId, queryFn: async () => {
    const { data, error } = await db.from("supplier_invoice_items").select("purchase_order_item_id,billed_quantity,supplier_invoices!inner(purchase_order_id)").eq("supplier_invoices.purchase_order_id", selectedOrderId);
    if (error) throw error; return data ?? [];
  }});
  const invoicesQuery = useQuery({ queryKey: ["business", "purchase-orders", selectedOrderId, "supplier-invoices"], enabled: canManage && !!selectedOrderId, queryFn: async () => {
    const { data, error } = await db.from("supplier_invoices").select("id,invoice_number,invoice_date,due_date,total_ht,total_vat,total_ttc,notes,created_at,supplier_invoice_items(description,billed_quantity,unit_price_ht,vat_rate,line_ht,line_vat,line_ttc,purchase_order_items(unit_cost_ht_snapshot)),supplier_invoice_payments(id,amount,payment_date,payment_method,payment_reference,notes,created_at,supplier_invoice_payment_reversals(id,reversal_date,reason)),supplier_credit_notes(id,credit_note_number,credit_note_date,reason,total_ht,total_vat,total_ttc,supplier_credit_note_refunds(id,amount,refund_date,refund_method,refund_reference,notes))").eq("purchase_order_id", selectedOrderId).order("invoice_date", { ascending: false });
    if (error) throw error; return data ?? [];
  }});
  const returnsQuery = useQuery({ queryKey: ["business", "purchase-orders", selectedOrderId, "returns"], enabled: canManage && !!selectedOrderId, queryFn: async () => {
    const { data, error } = await db.from("supplier_returns")
      .select("id,reference,returned_at,notes,supplier_return_items(quantity_returned,unit_cost_ht_snapshot,purchase_receipt_items(purchase_order_items(description)))")
      .eq("purchase_order_id", selectedOrderId).order("returned_at", { ascending: false });
    if (error) throw error; return data ?? [];
  }});
  const selectedOrder = useMemo(() => (ordersQuery.data ?? []).find((order: any) => order.id === selectedOrderId), [ordersQuery.data, selectedOrderId]);
  const financeSummary = useMemo(() => {
    const rows = (financeInvoicesQuery.data ?? []).filter((invoice: any) =>
      (!financeFrom || invoice.invoice_date >= financeFrom) &&
      (!financeTo || invoice.invoice_date <= financeTo) &&
      (financeSupplierId === "all" || invoice.supplier_id === financeSupplierId)
    );
    const currentDate = today();
    return rows.reduce((summary: any, invoice: any) => {
      const paid = (invoice.supplier_invoice_payments ?? []).filter((payment: any) => !(payment.supplier_invoice_payment_reversals ?? []).length).reduce((sum: number, payment: any) => sum + Number(payment.amount), 0);
      const credits = (invoice.supplier_credit_notes ?? []).reduce((sum: number, note: any) => sum + Number(note.total_ttc), 0);
      const refunds = (invoice.supplier_credit_notes ?? []).flatMap((note: any) => note.supplier_credit_note_refunds ?? []).reduce((sum: number, refund: any) => sum + Number(refund.amount), 0);
      const total = Number(invoice.total_ttc);
      const balance = Math.max(0, total - credits - paid + refunds);
      summary.invoiceCount += 1; summary.total += total; summary.credits += credits; summary.refunds += refunds; summary.paid += paid - refunds; summary.balance += balance;
      if (balance > 0 && invoice.due_date && invoice.due_date < currentDate) summary.overdue += balance;
      if (balance > 0 && invoice.due_date && invoice.due_date >= currentDate && invoice.due_date <= new Date(Date.now() + 7 * 86400000).toLocaleDateString("fr-CA", { timeZone: getBusinessTimeZone() })) summary.dueSoon += balance;
      return summary;
    }, { invoiceCount: 0, total: 0, credits: 0, refunds: 0, paid: 0, balance: 0, overdue: 0, dueSoon: 0 });
  }, [financeInvoicesQuery.data, financeFrom, financeTo, financeSupplierId]);

  const reconciliation = useMemo(() => {
    const rows = (financeInvoicesQuery.data ?? []).filter((invoice: any) =>
      (!financeFrom || invoice.invoice_date >= financeFrom) &&
      (!financeTo || invoice.invoice_date <= financeTo) &&
      (financeSupplierId === "all" || invoice.supplier_id === financeSupplierId)
    );
    const issues = [];
    let priceVarianceCount = 0;
    let priceVarianceTotal = 0;
    let overpaidCount = 0;
    let totalsMismatchCount = 0;
    let missingLinesCount = 0;
    let quantityMismatchCount = 0;
    let unlinkedLinesCount = 0;
    let returnLedgerMismatchCount = 0;
    for (const invoice of rows) {
      const messages = [];
      const lines = invoice.supplier_invoice_items ?? [];
      const activePayments = (invoice.supplier_invoice_payments ?? []).filter((payment: any) => !(payment.supplier_invoice_payment_reversals ?? []).length);
      const paid = activePayments.reduce((sum: any, payment: any) => sum + Number(payment.amount), 0);
      const credits = (invoice.supplier_credit_notes ?? []).reduce((sum: any, note: any) => sum + Number(note.total_ttc), 0);
      const refunds = (invoice.supplier_credit_notes ?? []).flatMap((note: any) => note.supplier_credit_note_refunds ?? []).reduce((sum: any, refund: any) => sum + Number(refund.amount), 0);
      const total = Number(invoice.total_ttc);
      if (paid - refunds - (total - credits) > 0.01) { overpaidCount += 1; messages.push("Règlements nets supérieurs à la dette après avoirs (remboursement à vérifier)"); }
      if (!lines.length) { missingLinesCount += 1; messages.push("Aucune ligne de facture"); }
      const lineHt = lines.reduce((sum: any, line: any) => sum + Number(line.line_ht ?? 0), 0);
      const lineVat = lines.reduce((sum: any, line: any) => sum + Number(line.line_vat ?? 0), 0);
      const lineTtc = lines.reduce((sum: any, line: any) => sum + Number(line.line_ttc ?? 0), 0);
      if (lines.length && (Math.abs(lineHt - Number(invoice.total_ht)) > 0.02 || Math.abs(lineVat - Number(invoice.total_vat)) > 0.02 || Math.abs(lineTtc - total) > 0.02)) {
        totalsMismatchCount += 1; messages.push("Somme des lignes différente des totaux de facture");
      }
      let invoiceHasPriceVariance = false;
      let invoiceHasQuantityMismatch = false;
      let invoiceHasReturnLedgerMismatch = false;
      for (const line of lines) {
        if (!line.purchase_order_item_id || !line.purchase_order_items) { unlinkedLinesCount += 1; continue; }
        const receiptLines = line.purchase_order_items.purchase_receipt_items ?? [];
        const netReceived = receiptLines.reduce((sum: any, receiptLine: any) => {
          const returnEntries = receiptLine.supplier_return_items ?? [];
          const ledgerReturned = returnEntries.reduce((returnSum: any, entry: any) => returnSum + Number(entry.quantity_returned), 0);
          if (Math.abs(ledgerReturned - Number(receiptLine.returned_quantity ?? 0)) > 0.0001) invoiceHasReturnLedgerMismatch = true;
          return sum + Math.max(0, Number(receiptLine.quantity_received) - ledgerReturned);
        }, 0);
        if (Number(line.billed_quantity) - netReceived > 0.0001) invoiceHasQuantityMismatch = true;
        const snapshot = line.purchase_order_items?.unit_cost_ht_snapshot;
        if (snapshot === null || snapshot === undefined) continue;
        const difference = Number(line.unit_price_ht) - Number(snapshot);
        if (Math.abs(difference) > 0.01) {
          invoiceHasPriceVariance = true;
          priceVarianceTotal += Math.abs(difference * Number(line.billed_quantity));
        }
      }
      if (invoiceHasPriceVariance) { priceVarianceCount += 1; messages.push("Écart de prix avec le coût de commande"); }
      if (invoiceHasQuantityMismatch) { quantityMismatchCount += 1; messages.push("Quantité facturée supérieure à la quantité nette réceptionnée après retours"); }
      if (invoiceHasReturnLedgerMismatch) { returnLedgerMismatchCount += 1; messages.push("Historique des retours différent du cumul enregistré sur la réception"); }
      if (messages.length) issues.push({ id: invoice.id, invoice: invoice.invoice_number, supplier: invoice.suppliers?.name ?? "Fournisseur inconnu", messages });
    }
    return { issueCount: issues.length, issues, priceVarianceCount, priceVarianceTotal, overpaidCount, totalsMismatchCount, missingLinesCount, quantityMismatchCount, unlinkedLinesCount, returnLedgerMismatchCount };
  }, [financeInvoicesQuery.data, financeFrom, financeTo, financeSupplierId]);


  const createSupplier = useMutation({ mutationFn: async () => {
    if (supplierForm.name.trim().length < 2) throw new Error("Le nom du fournisseur est obligatoire.");
    const { error } = await db.from("suppliers").insert({ ...supplierForm, name: supplierForm.name.trim(), contact_name: supplierForm.contact_name.trim() || null, email: supplierForm.email.trim() || null, phone: supplierForm.phone.trim() || null, vat_number: supplierForm.vat_number.trim() || null, notes: supplierForm.notes.trim() || null });
    if (error) throw error;
  }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "suppliers"] }); setSupplierForm({ name: "", contact_name: "", email: "", phone: "", vat_number: "", notes: "" }); setShowSupplierForm(false); toast.success("Fournisseur enregistré."); }, onError: (e: any) => toast.error(e.message || "Création du fournisseur impossible.") });

  const createOrder = useMutation({ mutationFn: async () => {
    const lines = orderLines.map(line => ({ spare_part_id: line.spare_part_id, quantity: Number(line.quantity), unit_cost_ht: Number(line.unit_cost_ht) }));
    if (!orderForm.reference.trim() || !orderForm.supplier_id || !lines.length || lines.some(line => !line.spare_part_id || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unit_cost_ht) || line.unit_cost_ht < 0)) throw new Error("Complétez chaque ligne avec une pièce, une quantité et un coût unitaire valides.");
    if (new Set(lines.map(line => line.spare_part_id)).size !== lines.length) throw new Error("Une même pièce ne peut apparaître qu’une seule fois. Regroupez les quantités sur une seule ligne.");
    const { data, error } = await db.rpc("create_purchase_order", {
      p_reference: orderForm.reference.trim(), p_supplier_id: orderForm.supplier_id,
      p_order_date: orderForm.order_date || null, p_expected_date: orderForm.expected_date || null,
      p_notes: orderForm.notes.trim() || null,
      p_lines: lines,
    });
    if (error) throw error; return data as string;
  }, onSuccess: async (id) => {
    await qc.invalidateQueries({ queryKey: ["business", "purchase-orders"] });
    setSelectedOrderId(id);
    setOrderForm({ reference: "", supplier_id: "", order_date: today(), expected_date: "", notes: "" });
    setOrderLines([{ id: "line-1", spare_part_id: "", quantity: "1", unit_cost_ht: "" }]);
    toast.success("Commande fournisseur créée en brouillon.");
  }, onError: (e: any) => toast.error(e.message || "Création de la commande impossible.") });

  const submitOrder = useMutation({ mutationFn: async () => {
    const { error } = await db.rpc("submit_purchase_order", { p_order_id: selectedOrderId });
    if (error) throw error;
  }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["business", "purchase-orders"] }); toast.success("Commande validée et passée au statut commandée."); }, onError: (e: any) => toast.error(e.message || "Validation impossible.") });

  const receiveOrder = useMutation({ mutationFn: async () => {
    const lines = (itemsQuery.data ?? []).map((item: any) => ({ order_item_id: item.id, quantity: Number(receiveQuantities[item.id] || 0) })).filter((line: any) => Number.isFinite(line.quantity) && line.quantity > 0);
    if (!lines.length) throw new Error("Indiquez au moins une quantité reçue.");
    const { data, error } = await db.rpc("receive_purchase_order", { p_order_id: selectedOrderId, p_lines: lines, p_received_at: new Date().toISOString(), p_notes: receiptNotes.trim() || null });
    if (error) throw error; return data;
  }, onSuccess: async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders"] }),
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "items"] }),
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "receipts"] }),
      qc.invalidateQueries({ queryKey: ["business", "spare-parts"] }),
      qc.invalidateQueries({ queryKey: ["business", "spare-part-movements"] }),
    ]);
    setReceiveQuantities({}); setReceiptNotes(""); toast.success("Réception enregistrée. Le stock a été mis à jour.");
  }, onError: (e: any) => toast.error(e.message || "Réception impossible.") });

  const registerInvoice = useMutation({ mutationFn: async () => {
    const billedByItem = new Map<string, number>();
    for (const row of invoiceItemsQuery.data ?? []) billedByItem.set(row.purchase_order_item_id, (billedByItem.get(row.purchase_order_item_id) ?? 0) + Number(row.billed_quantity));
    const lines = (itemsQuery.data ?? []).map((item: any) => {
      const remaining = Math.max(0, Number(item.received_quantity) - (billedByItem.get(item.id) ?? 0));
      const values = invoiceLineValues[item.id] ?? { quantity: String(remaining), unit_price_ht: String(item.unit_cost_ht_snapshot), vat_rate: "20" };
      return { order_item_id: item.id, description: item.description, quantity: Number(values.quantity), unit_price_ht: Number(values.unit_price_ht), vat_rate: Number(values.vat_rate), remaining };
    }).filter((line: any) => line.quantity > 0);
    if (!invoiceForm.invoice_number.trim() || !lines.length || lines.some((line: any) => !Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > line.remaining || !Number.isFinite(line.unit_price_ht) || line.unit_price_ht < 0 || !Number.isFinite(line.vat_rate) || line.vat_rate < 0 || line.vat_rate > 100)) throw new Error("Vérifiez le numéro de facture et les quantités, prix HT et taux de TVA saisis.");
    const { error } = await db.rpc("register_supplier_invoice", {
      p_supplier_id: (selectedOrder as any).supplier_id,
      p_purchase_order_id: selectedOrderId,
      p_invoice_number: invoiceForm.invoice_number.trim(),
      p_invoice_date: invoiceForm.invoice_date,
      p_due_date: invoiceForm.due_date || null,
      p_lines: lines.map(({ remaining, ...line }: any) => line),
      p_notes: invoiceForm.notes.trim() || null,
    });
    if (error) throw error;
  }, onSuccess: async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "invoiced-items"] }),
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "supplier-invoices"] }),
    ]);
    setInvoiceForm({ invoice_number: "", invoice_date: today(), due_date: "", notes: "" }); setInvoiceLineValues({});
    toast.success("Facture fournisseur enregistrée et rapprochée.");
  }, onError: (e: any) => toast.error(e.message || "Enregistrement de la facture fournisseur impossible.") });

  const registerPayment = useMutation({ mutationFn: async (invoiceId: string) => {
    const values = paymentFormValues[invoiceId] ?? { amount: "", payment_date: today(), payment_method: "virement", payment_reference: "", notes: "" };
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !values.payment_date) throw new Error("Saisissez un montant positif et une date de règlement.");
    const { error } = await db.rpc("register_supplier_invoice_payment", {
      p_invoice_id: invoiceId,
      p_amount: amount,
      p_payment_date: values.payment_date,
      p_payment_method: values.payment_method,
      p_payment_reference: values.payment_reference.trim() || null,
      p_notes: values.notes.trim() || null,
    });
    if (error) throw error;
  }, onSuccess: async (_data, invoiceId) => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "supplier-invoices"] }),
      qc.invalidateQueries({ queryKey: ["business", "supplier-invoice-finance"] }),
    ]);
    setPaymentFormValues(prev => ({...prev,[invoiceId]:{ amount: "", payment_date: today(), payment_method: "virement", payment_reference: "", notes: "" }}));
    toast.success("Règlement fournisseur enregistré.");
  }, onError: (e: any) => toast.error(e.message || "Enregistrement du règlement impossible.") });

  const registerCreditNote = useMutation({ mutationFn: async (invoiceId: string) => {
    const values = creditNoteForms[invoiceId] ?? { number: "", date: today(), reason: "", ht: "", vat: "", ttc: "", returnId: "none" };
    const amounts = [values.ht, values.vat, values.ttc].map(Number);
    if (!values.number.trim() || values.reason.trim().length < 5 || !values.date || amounts.some(value => !Number.isFinite(value) || value < 0) || amounts[2] <= 0 || Math.abs(amounts[2] - amounts[0] - amounts[1]) > 0.02) throw new Error("Vérifiez la référence, le motif et les montants HT, TVA et TTC de l’avoir.");
    const { error } = await db.rpc("register_supplier_credit_note", { p_invoice_id: invoiceId, p_credit_note_number: values.number.trim(), p_credit_note_date: values.date, p_reason: values.reason.trim(), p_total_ht: amounts[0], p_total_vat: amounts[1], p_total_ttc: amounts[2], p_supplier_return_id: values.returnId !== "none" ? values.returnId : null });
    if (error) throw error;
  }, onSuccess: async (_data, invoiceId) => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "supplier-invoices"] }), qc.invalidateQueries({ queryKey: ["business", "supplier-invoice-finance"] })]);
    setCreditNoteForms(prev => ({ ...prev, [invoiceId]: { number: "", date: today(), reason: "", ht: "", vat: "", ttc: "", returnId: "none" } }));
    toast.success("Avoir fournisseur enregistré. La facture d’origine reste inchangée.");
  }, onError: (e: any) => toast.error(e.message || "Enregistrement de l’avoir impossible.") });

  const registerCreditRefund = useMutation({ mutationFn: async (creditNoteId: string) => {
    const values = creditRefundForms[creditNoteId] ?? { amount: "", date: today(), method: "virement", reference: "", notes: "" };
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !values.date) throw new Error("Saisissez un montant positif et une date de remboursement.");
    const { error } = await db.rpc("register_supplier_credit_note_refund", { p_credit_note_id: creditNoteId, p_amount: amount, p_refund_date: values.date, p_refund_method: values.method, p_refund_reference: values.reference.trim() || null, p_notes: values.notes.trim() || null });
    if (error) throw error;
  }, onSuccess: async (_data, creditNoteId) => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "supplier-invoices"] }), qc.invalidateQueries({ queryKey: ["business", "supplier-invoice-finance"] })]);
    setCreditRefundForms(prev => ({ ...prev, [creditNoteId]: { amount: "", date: today(), method: "virement", reference: "", notes: "" } }));
    toast.success("Remboursement fournisseur enregistré.");
  }, onError: (e: any) => toast.error(e.message || "Enregistrement du remboursement impossible.") });

  const reversePayment = useMutation({ mutationFn: async (paymentId: string) => {
    const reason = (paymentReversalReasons[paymentId] ?? "").trim();
    if (reason.length < 5) throw new Error("Indiquez un motif d’au moins 5 caractères.");
    const { error } = await db.rpc("reverse_supplier_invoice_payment", {
      p_payment_id: paymentId,
      p_reason: reason,
    });
    if (error) throw error;
  }, onSuccess: async (_data, paymentId) => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "supplier-invoices"] }),
      qc.invalidateQueries({ queryKey: ["business", "supplier-invoice-finance"] }),
    ]);
    setPaymentReversalReasons(prev => ({...prev, [paymentId]: ""}));
    toast.success("Règlement annulé. L’opération initiale reste conservée dans l’historique.");
  }, onError: (e: any) => toast.error(e.message || "Annulation du règlement impossible.") });

  const returnGoods = useMutation({ mutationFn: async () => {
    const lines = (returnableItemsQuery.data ?? []).map((item: any) => ({
      receipt_item_id: item.id,
      quantity: Number(returnQuantities[item.id] || 0),
    })).filter((line: any) => Number.isFinite(line.quantity) && line.quantity > 0);
    if (!lines.length) throw new Error("Indiquez au moins une quantité à retourner.");
    const { data, error } = await db.rpc("return_supplier_goods", {
      p_order_id: selectedOrderId,
      p_lines: lines,
      p_returned_at: new Date().toISOString(),
      p_notes: returnNotes.trim() || null,
    });
    if (error) throw error; return data;
  }, onSuccess: async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders"] }),
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "returnable-items"] }),
      qc.invalidateQueries({ queryKey: ["business", "purchase-orders", selectedOrderId, "returns"] }),
      qc.invalidateQueries({ queryKey: ["business", "spare-parts"] }),
      qc.invalidateQueries({ queryKey: ["business", "spare-part-movements"] }),
    ]);
    setReturnQuantities({}); setReturnNotes("");
    toast.success("Retour fournisseur enregistré. Le stock a été décrémenté.");
  }, onError: (e: any) => toast.error(e.message || "Retour fournisseur impossible.") });

  if (!canManage) return <Card><CardContent className="p-8 text-center">Accès réservé à l’administration et au secrétariat.</CardContent></Card>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy sm:text-3xl">Achats & fournisseurs</h1><p className="mt-1 text-sm text-muted-foreground">Commandes, réceptions partielles, retours fournisseurs et valorisation du stock.</p></div>
      <Button variant="outline" onClick={() => { void suppliersQuery.refetch(); void partsQuery.refetch(); void ordersQuery.refetch(); }}><RefreshCw className="mr-2 h-4 w-4"/>Actualiser</Button>
    </div>

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5"/>Situation financière fournisseurs</CardTitle><p className="text-sm text-muted-foreground">Suivi des factures, avoirs, règlements et remboursements enregistrés. Les soldes tiennent compte des crédits fournisseurs.</p></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1"><Label>Du (date de facture)</Label><Input type="date" value={financeFrom} max={financeTo || undefined} onChange={e => setFinanceFrom(e.target.value)}/></div>
        <div className="space-y-1"><Label>Au (date de facture)</Label><Input type="date" value={financeTo} min={financeFrom || undefined} onChange={e => setFinanceTo(e.target.value)}/></div>
        <div className="space-y-1"><Label>Fournisseur</Label><Select value={financeSupplierId} onValueChange={setFinanceSupplierId}><SelectTrigger><SelectValue placeholder="Tous les fournisseurs"/></SelectTrigger><SelectContent><SelectItem value="all">Tous les fournisseurs</SelectItem>{(suppliersQuery.data ?? []).map((supplier: any) => <SelectItem key={supplier.id} value={supplier.id}>{supplier.name}</SelectItem>)}</SelectContent></Select></div>
      </div>
      {financeInvoicesQuery.isPending ? <p className="text-sm text-muted-foreground">Calcul de la situation financière…</p> : financeInvoicesQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les factures fournisseurs pour le tableau financier.</p> : <>
        <p className="text-xs text-muted-foreground">{financeSummary.invoiceCount} facture(s) dans le périmètre sélectionné. Les retards et échéances sont évalués à la date du jour, sur ces factures.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-lg border p-3"><div className="flex items-center gap-2 text-sm text-muted-foreground"><BadgeEuro className="h-4 w-4"/>Total facturé TTC</div><p className="mt-2 text-xl font-semibold">{money(financeSummary.total)}</p></div>
          <div className="rounded-lg border p-3"><div className="flex items-center gap-2 text-sm text-muted-foreground">Avoirs fournisseurs</div><p className="mt-2 text-xl font-semibold">{money(financeSummary.credits)}</p><p className="text-xs text-muted-foreground">Remboursé : {money(financeSummary.refunds)}</p></div>\n          <div className="rounded-lg border p-3"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Wallet className="h-4 w-4"/>Total réglé net</div><p className="mt-2 text-xl font-semibold">{money(financeSummary.paid)}</p></div>
          <div className="rounded-lg border p-3"><div className="flex items-center gap-2 text-sm text-muted-foreground"><AlertTriangle className="h-4 w-4"/>Dette restante</div><p className="mt-2 text-xl font-semibold">{money(financeSummary.balance)}</p></div>
          <div className="rounded-lg border p-3"><div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="h-4 w-4"/>En retard / à échéance sous 7 j</div><p className="mt-2 text-xl font-semibold">{money(financeSummary.overdue + financeSummary.dueSoon)}</p><p className="text-xs text-muted-foreground">{money(financeSummary.overdue)} en retard · {money(financeSummary.dueSoon)} à échéance sous 7 jours</p></div>
        </div>
        <div className="rounded-lg border p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-semibold">Contrôle de rapprochement</p><p className="text-xs text-muted-foreground">Vérification des montants enregistrés, des règlements et des prix comparés aux commandes.</p></div>
            <Badge variant={reconciliation.issueCount ? "destructive" : "secondary"}>{reconciliation.issueCount} facture(s) à vérifier</Badge>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5 text-sm">
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Écarts de prix</p><p className="font-semibold">{reconciliation.priceVarianceCount} facture(s)</p><p className="text-xs text-muted-foreground">Écart absolu cumulé : {money(reconciliation.priceVarianceTotal)} HT</p></div>
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Règlements excédentaires</p><p className="font-semibold">{reconciliation.overpaidCount}</p></div>
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Totaux incohérents</p><p className="font-semibold">{reconciliation.totalsMismatchCount}</p></div>
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Factures sans lignes</p><p className="font-semibold">{reconciliation.missingLinesCount}</p></div>
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Quantités facturées supérieures au net réceptionné</p><p className="font-semibold">{reconciliation.quantityMismatchCount}</p></div>
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Lignes non rattachées à une commande</p><p className="font-semibold">{reconciliation.unlinkedLinesCount}</p></div>
            <div className="rounded-md bg-muted/40 p-2"><p className="text-muted-foreground">Écarts dans le registre des retours</p><p className="font-semibold">{reconciliation.returnLedgerMismatchCount}</p></div>
          </div>
          {reconciliation.issues.length > 0 ? <ul className="space-y-2">{reconciliation.issues.slice(0, 8).map(issue => <li key={issue.id} className="rounded-md border p-2 text-sm"><p className="font-medium">{issue.invoice} · {issue.supplier}</p><p className="text-xs text-muted-foreground">{issue.messages.join(" · ")}</p></li>)}</ul> : <p className="text-sm text-muted-foreground">Aucune anomalie détectée dans les factures de ce périmètre.</p>}
          {financeInvoicesQuery.data?.length === 1000 && <p className="text-xs text-amber-700">Attention : 1 000 factures chargées. Le contrôle peut être incomplet si votre historique dépasse cette limite.</p>}
        </div>
      </>}
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Truck className="h-5 w-5"/>Fournisseurs</CardTitle></CardHeader><CardContent className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{suppliersQuery.data?.length ?? 0} fournisseur(s) actif(s)</p><Button size="sm" variant="outline" onClick={() => setShowSupplierForm(v => !v)}><Plus className="mr-1 h-4 w-4"/>Nouveau fournisseur</Button></div>
      {showSupplierForm && <form className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); createSupplier.mutate(); }}>
        <div className="space-y-1"><Label>Raison sociale / nom *</Label><Input required minLength={2} maxLength={180} value={supplierForm.name} onChange={e => setSupplierForm({...supplierForm,name:e.target.value})}/></div>
        <div className="space-y-1"><Label>Contact</Label><Input maxLength={120} value={supplierForm.contact_name} onChange={e => setSupplierForm({...supplierForm,contact_name:e.target.value})}/></div>
        <div className="space-y-1"><Label>E-mail</Label><Input type="email" maxLength={254} value={supplierForm.email} onChange={e => setSupplierForm({...supplierForm,email:e.target.value})}/></div>
        <div className="space-y-1"><Label>Téléphone</Label><Input maxLength={40} value={supplierForm.phone} onChange={e => setSupplierForm({...supplierForm,phone:e.target.value})}/></div>
        <div className="space-y-1"><Label>N° TVA intracommunautaire</Label><Input maxLength={40} value={supplierForm.vat_number} onChange={e => setSupplierForm({...supplierForm,vat_number:e.target.value})}/></div>
        <div className="space-y-1 sm:col-span-2"><Label>Notes</Label><Textarea rows={2} maxLength={1000} value={supplierForm.notes} onChange={e => setSupplierForm({...supplierForm,notes:e.target.value})}/></div>
        <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={createSupplier.isPending}>{createSupplier.isPending ? "Enregistrement…" : "Enregistrer le fournisseur"}</Button><Button type="button" variant="outline" onClick={() => setShowSupplierForm(false)}>Annuler</Button></div>
      </form>}
      {suppliersQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les fournisseurs.</p> : <div className="flex flex-wrap gap-2">{(suppliersQuery.data ?? []).map((supplier: any) => <Badge key={supplier.id} variant="secondary" className="px-3 py-1">{supplier.name}</Badge>)}</div>}
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5"/>Nouvelle commande fournisseur</CardTitle></CardHeader><CardContent>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={e => { e.preventDefault(); createOrder.mutate(); }}>
        <div className="space-y-1"><Label>Référence de commande *</Label><Input required minLength={3} maxLength={60} value={orderForm.reference} onChange={e => setOrderForm({...orderForm,reference:e.target.value})} placeholder="Ex. CMD-2026-001"/></div>
        <div className="space-y-1"><Label>Fournisseur *</Label><Select value={orderForm.supplier_id} onValueChange={v => setOrderForm({...orderForm,supplier_id:v})}><SelectTrigger><SelectValue placeholder="Choisir un fournisseur"/></SelectTrigger><SelectContent>{(suppliersQuery.data ?? []).map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Date de commande</Label><Input type="date" value={orderForm.order_date} onChange={e => setOrderForm({...orderForm,order_date:e.target.value})}/></div>
        <div className="space-y-1"><Label>Livraison prévue</Label><Input type="date" min={orderForm.order_date} value={orderForm.expected_date} onChange={e => setOrderForm({...orderForm,expected_date:e.target.value})}/></div>
        <div className="space-y-3 sm:col-span-2 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><Label>Articles à commander *</Label><Button type="button" size="sm" variant="outline" onClick={() => setOrderLines(lines => [...lines, { id: `line-${Date.now()}-${lines.length}`, spare_part_id: "", quantity: "1", unit_cost_ht: "" }])}><Plus className="mr-1 h-4 w-4"/>Ajouter une ligne</Button></div>
          {orderLines.map((line, index) => {
            const part = (partsQuery.data ?? []).find((item: any) => item.id === line.spare_part_id);
            return <div key={line.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(110px,1fr)_minmax(140px,1fr)_auto]">
              <div className="space-y-1"><Label>Pièce {index + 1} *</Label><Select value={line.spare_part_id} onValueChange={value => { const selected=(partsQuery.data ?? []).find((item: any)=>item.id===value); setOrderLines(lines => lines.map(current => current.id===line.id ? {...current,spare_part_id:value,unit_cost_ht:String(selected?.unit_cost_ht ?? "0")} : current)); }}><SelectTrigger><SelectValue placeholder="Choisir une pièce"/></SelectTrigger><SelectContent>{(partsQuery.data ?? []).map((p: any) => <SelectItem key={p.id} value={p.id}>{p.reference} — {p.designation}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Quantité *</Label><Input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={e => setOrderLines(lines => lines.map(current => current.id===line.id ? {...current,quantity:e.target.value} : current))}/></div>
              <div className="space-y-1"><Label>Coût unitaire HT (€) *</Label><Input required type="number" min="0" step="0.0001" value={line.unit_cost_ht} onChange={e => setOrderLines(lines => lines.map(current => current.id===line.id ? {...current,unit_cost_ht:e.target.value} : current))}/></div>
              <div className="flex items-end justify-between gap-2"><p className="text-xs text-muted-foreground">{part ? `Stock : ${qty(part.current_stock)} ${part.unit}` : "Stock actuel indisponible"}</p><Button type="button" size="icon" variant="ghost" aria-label={`Supprimer la ligne ${index + 1}`} disabled={orderLines.length===1} onClick={() => setOrderLines(lines => lines.filter(current => current.id!==line.id))}><Trash2 className="h-4 w-4"/></Button></div>
            </div>;
          })}
          <p className="text-xs text-muted-foreground">Le coût unitaire saisi est conservé dans l’historique de chaque ligne. Une même pièce ne peut apparaître qu’une seule fois dans une commande.</p>
        </div>
        <div className="space-y-1 sm:col-span-2 lg:col-span-3"><Label>Notes</Label><Textarea rows={2} maxLength={1000} value={orderForm.notes} onChange={e => setOrderForm({...orderForm,notes:e.target.value})}/></div>
        <div className="sm:col-span-2 lg:col-span-3"><Button type="submit" disabled={createOrder.isPending || !suppliersQuery.data?.length || !partsQuery.data?.length}>{createOrder.isPending ? "Création…" : "Créer la commande en brouillon"}</Button></div>
      </form>
      {(!suppliersQuery.data?.length || !partsQuery.data?.length) && <p className="mt-2 text-xs text-muted-foreground">Ajoutez au moins un fournisseur et une pièce active au catalogue avant de créer une commande.</p>}
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5"/>Commandes fournisseurs</CardTitle></CardHeader><CardContent>
      {ordersQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des commandes…</p> : ordersQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les commandes fournisseurs.</p> : ordersQuery.data?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Référence</th><th className="p-2">Fournisseur</th><th className="p-2">Date</th><th className="p-2">Livraison prévue</th><th className="p-2">État</th><th className="p-2"></th></tr></thead><tbody>{ordersQuery.data.map((order: any) => <tr key={order.id} className="border-b last:border-0"><td className="p-2 font-medium">{order.reference}</td><td className="p-2">{order.suppliers?.name ?? "—"}</td><td className="p-2">{new Date(order.order_date+"T12:00:00").toLocaleDateString("fr-FR")}</td><td className="p-2">{order.expected_date ? new Date(order.expected_date+"T12:00:00").toLocaleDateString("fr-FR") : "—"}</td><td className="p-2"><Badge variant={statusVariant(order.status)}>{statusLabels[order.status] ?? order.status}</Badge></td><td className="p-2 text-right"><Button size="sm" variant={selectedOrderId===order.id ? "default" : "outline"} onClick={() => {setSelectedOrderId(order.id);setReceiveQuantities({});setReceiptNotes("");}}>Détails</Button></td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">Aucune commande fournisseur. Les commandes créées apparaîtront ici.</p>}
    </CardContent></Card>

    {selectedOrder && <Card><CardHeader><CardTitle>Commande {selectedOrder.reference}</CardTitle><p className="text-sm text-muted-foreground">{selectedOrder.suppliers?.name} · {statusLabels[selectedOrder.status]}</p></CardHeader><CardContent className="space-y-4">
      {itemsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des lignes…</p> : itemsQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les lignes de commande.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Pièce</th><th className="p-2">Commandé</th><th className="p-2">Reçu</th><th className="p-2">Reliquat</th><th className="p-2">Coût HT / unité</th></tr></thead><tbody>{(itemsQuery.data ?? []).map((item: any) => <tr key={item.id} className="border-b last:border-0"><td className="p-2">{item.spare_parts?.reference} — {item.description}</td><td className="p-2">{qty(item.ordered_quantity)} {item.spare_parts?.unit}</td><td className="p-2">{qty(item.received_quantity)}</td><td className="p-2">{qty(Number(item.ordered_quantity)-Number(item.received_quantity))}</td><td className="p-2">{money(item.unit_cost_ht_snapshot)}</td></tr>)}</tbody></table></div>}
      {selectedOrder.status === "brouillon" && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><p className="text-sm text-muted-foreground">Vérifiez les lignes avant de valider. Une commande validée ne peut plus être modifiée.</p><Button disabled={submitOrder.isPending || !itemsQuery.data?.length} onClick={() => submitOrder.mutate()}>{submitOrder.isPending ? "Validation…" : "Valider et envoyer la commande"}</Button></div>}
      {["commandee","partiellement_recue"].includes(selectedOrder.status) && <form className="space-y-3 rounded-lg border p-3" onSubmit={e => {e.preventDefault();receiveOrder.mutate();}}>
        <div className="flex items-center gap-2 font-semibold"><ArrowDownToLine className="h-4 w-4"/>Enregistrer une réception (complète ou partielle)</div>
        {(itemsQuery.data ?? []).filter((item: any)=>Number(item.ordered_quantity)>Number(item.received_quantity)).map((item: any)=><div key={item.id} className="grid items-center gap-2 sm:grid-cols-[1fr_160px]"><div className="text-sm"><p className="font-medium">{item.spare_parts?.reference} — {item.description}</p><p className="text-xs text-muted-foreground">Reste à recevoir : {qty(Number(item.ordered_quantity)-Number(item.received_quantity))} {item.spare_parts?.unit}</p></div><Input aria-label={"Quantité reçue pour "+item.description} type="number" min="0" max={Number(item.ordered_quantity)-Number(item.received_quantity)} step="0.001" placeholder="Quantité reçue" value={receiveQuantities[item.id] ?? ""} onChange={e=>setReceiveQuantities({...receiveQuantities,[item.id]:e.target.value})}/></div>)}
        <div className="space-y-1"><Label>Note de réception</Label><Input maxLength={500} value={receiptNotes} onChange={e=>setReceiptNotes(e.target.value)} placeholder="Bon de livraison, réserve, colis manquant…"/></div>
        <Button type="submit" disabled={receiveOrder.isPending}>{receiveOrder.isPending ? "Enregistrement…" : "Valider cette réception et mettre le stock à jour"}</Button>
      </form>}
      <section className="space-y-3 rounded-lg border p-3">
        <div><h3 className="font-semibold">Factures fournisseur & rapprochement</h3><p className="text-xs text-muted-foreground">Enregistrez les factures liées aux quantités réceptionnées. Les quantités déjà facturées sont déduites du solde disponible.</p></div>
        {invoiceItemsQuery.isError || invoicesQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les données de rapprochement des factures.</p> : null}
        {selectedOrder.status !== "brouillon" && selectedOrder.status !== "annulee" && <form className="space-y-3" onSubmit={e => { e.preventDefault(); registerInvoice.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label>Numéro de facture fournisseur *</Label><Input required maxLength={100} value={invoiceForm.invoice_number} onChange={e => setInvoiceForm({...invoiceForm,invoice_number:e.target.value})} placeholder="Référence figurant sur la facture"/></div>
            <div className="space-y-1"><Label>Date de facture *</Label><Input required type="date" value={invoiceForm.invoice_date} onChange={e => setInvoiceForm({...invoiceForm,invoice_date:e.target.value})}/></div>
            <div className="space-y-1"><Label>Date d’échéance</Label><Input type="date" min={invoiceForm.invoice_date} value={invoiceForm.due_date} onChange={e => setInvoiceForm({...invoiceForm,due_date:e.target.value})}/></div>
          </div>
          {itemsQuery.isPending || invoiceItemsQuery.isPending ? <p className="text-sm text-muted-foreground">Calcul des quantités facturables…</p> : (itemsQuery.data ?? []).map((item: any) => {
            const billed = (invoiceItemsQuery.data ?? []).filter((row: any) => row.purchase_order_item_id === item.id).reduce((sum: number, row: any) => sum + Number(row.billed_quantity), 0);
            const remaining = Math.max(0, Number(item.received_quantity) - billed);
            if (remaining <= 0) return null;
            const values = invoiceLineValues[item.id] ?? { quantity: String(remaining), unit_price_ht: String(item.unit_cost_ht_snapshot), vat_rate: "20" };
            return <div key={item.id} className="grid gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-[minmax(0,1fr)_100px_130px_100px]">
              <div className="text-sm"><p className="font-medium">{item.description}</p><p className="text-xs text-muted-foreground">Reçu : {qty(item.received_quantity)} · Déjà facturé : {qty(billed)} · Disponible : {qty(remaining)}</p></div>
              <div className="space-y-1"><Label>Qté facturée</Label><Input type="number" min="0" max={remaining} step="0.001" value={values.quantity} onChange={e => setInvoiceLineValues(prev => ({...prev,[item.id]:{...values,quantity:e.target.value}}))}/></div>
              <div className="space-y-1"><Label>Prix unitaire HT</Label><Input type="number" min="0" step="0.0001" value={values.unit_price_ht} onChange={e => setInvoiceLineValues(prev => ({...prev,[item.id]:{...values,unit_price_ht:e.target.value}}))}/></div>
              <div className="space-y-1"><Label>TVA (%)</Label><Input type="number" min="0" max="100" step="0.01" value={values.vat_rate} onChange={e => setInvoiceLineValues(prev => ({...prev,[item.id]:{...values,vat_rate:e.target.value}}))}/></div>
            </div>;
          })}
          <div className="space-y-1"><Label>Notes</Label><Input maxLength={1000} value={invoiceForm.notes} onChange={e => setInvoiceForm({...invoiceForm,notes:e.target.value})} placeholder="Écart de prix, frais annexes, référence du document…"/></div>
          <Button type="submit" disabled={registerInvoice.isPending || itemsQuery.isPending || invoiceItemsQuery.isPending || !(itemsQuery.data ?? []).some((item: any) => Number(item.received_quantity) > (invoiceItemsQuery.data ?? []).filter((row: any) => row.purchase_order_item_id === item.id).reduce((sum: number,row: any)=>sum+Number(row.billed_quantity),0))}>{registerInvoice.isPending ? "Enregistrement…" : "Enregistrer la facture fournisseur"}</Button>
        </form>}
        <div><h4 className="mb-2 text-sm font-semibold">Factures enregistrées</h4>
          {invoicesQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des factures…</p> : invoicesQuery.data?.length ? <div className="space-y-2">{invoicesQuery.data.map((invoice: any) => { const paid = (invoice.supplier_invoice_payments ?? []).filter((p: any) => !(p.supplier_invoice_payment_reversals ?? []).length).reduce((sum: number,p: any)=>sum+Number(p.amount),0); const credits = (invoice.supplier_credit_notes ?? []).reduce((sum: number,cn: any)=>sum+Number(cn.total_ttc),0); const refunds = (invoice.supplier_credit_notes ?? []).flatMap((cn: any)=>cn.supplier_credit_note_refunds ?? []).reduce((sum: number,r: any)=>sum+Number(r.amount),0); const remaining = Math.max(0,Number(invoice.total_ttc)-credits-paid+refunds); const cashRefundAvailable = Math.max(0,paid-(Number(invoice.total_ttc)-credits)-refunds); const overdue = remaining > 0 && !!invoice.due_date && invoice.due_date < today(); const paymentValues = paymentFormValues[invoice.id] ?? { amount: String(remaining.toFixed(2)), payment_date: today(), payment_method: "virement", payment_reference: "", notes: "" }; const paymentStatus = remaining <= 0 && credits >= Number(invoice.total_ttc) ? "Soldée par avoir" : remaining <= 0 ? "Réglée" : overdue ? "En retard" : paid > 0 ? "Partiellement réglée" : "À régler"; return <div key={invoice.id} className="rounded-md border p-3 space-y-3"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-medium">{invoice.invoice_number}</p><p className="text-xs text-muted-foreground">Facture du {new Date(invoice.invoice_date+"T12:00:00").toLocaleDateString("fr-FR")}{invoice.due_date ? " · Échéance "+new Date(invoice.due_date+"T12:00:00").toLocaleDateString("fr-FR") : ""}</p><Badge variant={remaining <= 0 ? "default" : overdue ? "destructive" : paid > 0 ? "secondary" : "outline"} className="mt-1">{paymentStatus}</Badge></div><div className="text-right text-sm"><p className="font-semibold">{money(invoice.total_ttc)} TTC</p><p className="text-xs text-muted-foreground">{money(invoice.total_ht)} HT · TVA {money(invoice.total_vat)}</p><p className="mt-1 text-xs">Réglé : {money(paid)} · Avoirs : {money(credits)}</p><p className="text-xs">Remboursé : {money(refunds)}</p><p className="font-semibold">Reste net : {money(remaining)}</p></div></div>{invoice.notes && <p className="text-xs text-muted-foreground">{invoice.notes}</p>}<ul className="space-y-1 text-xs text-muted-foreground">{(invoice.supplier_invoice_items ?? []).map((line: any,i: number)=><li key={i}>{line.description} — {qty(line.billed_quantity)} × {money(line.unit_price_ht)} HT · TVA {line.vat_rate}%{line.purchase_order_items && Math.abs(Number(line.unit_price_ht)-Number(line.purchase_order_items.unit_cost_ht_snapshot)) > 0.0001 ? ` · Écart prix vs commande : ${money(Number(line.unit_price_ht)-Number(line.purchase_order_items.unit_cost_ht_snapshot))}` : ""}</li>)}</ul><div className="border-t pt-3 space-y-3">
  <div><p className="text-sm font-medium">Avoirs fournisseurs</p><p className="text-xs text-muted-foreground">Les avoirs réduisent la dette sans modifier la facture d’origine. Un remboursement en espèces n’est possible que dans la limite du trop-versé net.</p></div>
  {(invoice.supplier_credit_notes ?? []).length ? <ul className="space-y-2">{invoice.supplier_credit_notes.map((cn: any) => {
    const noteRefunds = cn.supplier_credit_note_refunds ?? [];
    const refunded = noteRefunds.reduce((sum: number, r: any) => sum + Number(r.amount), 0);
    const noteRemaining = Math.max(0, Number(cn.total_ttc) - refunded);
    const refundValues = creditRefundForms[cn.id] ?? { amount: String(Math.min(noteRemaining, cashRefundAvailable).toFixed(2)), date: today(), method: "virement", reference: "", notes: "" };
    const refundMax = Math.min(noteRemaining, cashRefundAvailable);
    return <li key={cn.id} className="rounded-md border p-2 space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{cn.credit_note_number} · {new Date(cn.credit_note_date+"T12:00:00").toLocaleDateString("fr-FR")}</span><span className="font-semibold">{money(cn.total_ttc)} TTC</span></div>
      <p className="text-muted-foreground">{cn.reason} · {money(cn.total_ht)} HT + {money(cn.total_vat)} TVA</p>
      <p>Remboursé : {money(refunded)} · Solde de l’avoir : {money(noteRemaining)}</p>
      {noteRefunds.map((r: any) => <p key={r.id} className="text-muted-foreground">Remboursement du {new Date(r.refund_date+"T12:00:00").toLocaleDateString("fr-FR")} : {money(r.amount)} · {r.refund_method}{r.refund_reference ? " · "+r.refund_reference : ""}</p>)}
      {refundMax > 0 && <form className="grid gap-2 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();registerCreditRefund.mutate(cn.id);}}>
        <div className="space-y-1"><Label>Remboursement (€) · max {money(refundMax)}</Label><Input required type="number" min="0.01" max={refundMax} step="0.01" value={refundValues.amount} onChange={e=>setCreditRefundForms(prev=>({...prev,[cn.id]:{...refundValues,amount:e.target.value}}))}/></div>
        <div className="space-y-1"><Label>Date</Label><Input required type="date" max={today()} value={refundValues.date} onChange={e=>setCreditRefundForms(prev=>({...prev,[cn.id]:{...refundValues,date:e.target.value}}))}/></div>
        <div className="space-y-1"><Label>Mode</Label><Select value={refundValues.method} onValueChange={value=>setCreditRefundForms(prev=>({...prev,[cn.id]:{...refundValues,method:value}}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="virement">Virement</SelectItem><SelectItem value="cheque">Chèque</SelectItem><SelectItem value="especes">Espèces</SelectItem><SelectItem value="carte">Carte</SelectItem><SelectItem value="autre">Autre</SelectItem></SelectContent></Select></div>
        <div className="space-y-1"><Label>Référence</Label><Input maxLength={120} value={refundValues.reference} onChange={e=>setCreditRefundForms(prev=>({...prev,[cn.id]:{...refundValues,reference:e.target.value}}))}/></div>
        <div className="space-y-1 sm:col-span-2"><Label>Note</Label><Input maxLength={1000} value={refundValues.notes} onChange={e=>setCreditRefundForms(prev=>({...prev,[cn.id]:{...refundValues,notes:e.target.value}}))}/></div>
        <div className="sm:col-span-2"><Button type="submit" size="sm" disabled={registerCreditRefund.isPending || !refundValues.amount || Number(refundValues.amount)>refundMax}>{registerCreditRefund.isPending ? "Enregistrement…" : "Enregistrer le remboursement"}</Button></div>
      </form>}
    </li>;
  })}</ul> : <p className="text-xs text-muted-foreground">Aucun avoir enregistré.</p>}
  <form className="grid gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();registerCreditNote.mutate(invoice.id);}}>
    {(() => { const values=creditNoteForms[invoice.id] ?? {number:"",date:today(),reason:"",ht:"",vat:"",ttc:"",returnId:"none"}; return <>
      <div className="space-y-1"><Label>Référence de l’avoir *</Label><Input required maxLength={100} value={values.number} onChange={e=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,number:e.target.value}}))}/></div>
      <div className="space-y-1"><Label>Date de l’avoir *</Label><Input required type="date" max={today()} value={values.date} onChange={e=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,date:e.target.value}}))}/></div>
      <div className="space-y-1"><Label>Montant HT (€) *</Label><Input required type="number" min="0" step="0.01" value={values.ht} onChange={e=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,ht:e.target.value}}))}/></div>
      <div className="space-y-1"><Label>TVA (€) *</Label><Input required type="number" min="0" step="0.01" value={values.vat} onChange={e=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,vat:e.target.value}}))}/></div>
      <div className="space-y-1"><Label>Total TTC (€) *</Label><Input required type="number" min="0.01" step="0.01" value={values.ttc} onChange={e=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,ttc:e.target.value}}))}/></div>
      <div className="space-y-1"><Label>Retour fournisseur associé</Label><Select value={values.returnId} onValueChange={value=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,returnId:value}}))}><SelectTrigger><SelectValue placeholder="Aucun retour associé"/></SelectTrigger><SelectContent><SelectItem value="none">Aucun retour associé</SelectItem>{(returnsQuery.data ?? []).map((ret: any)=><SelectItem key={ret.id} value={ret.id}>{ret.reference}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1 sm:col-span-2"><Label>Motif de l’avoir *</Label><Textarea required minLength={5} maxLength={1000} rows={2} value={values.reason} onChange={e=>setCreditNoteForms(prev=>({...prev,[invoice.id]:{...values,reason:e.target.value}}))} placeholder="Retour, remise, correction de prix…"/></div>
      <div className="sm:col-span-2"><Button type="submit" size="sm" variant="outline" disabled={registerCreditNote.isPending}>{registerCreditNote.isPending ? "Enregistrement…" : "Enregistrer l’avoir fournisseur"}</Button></div>
    </>; })()}
  </form>
</div><div className="border-t pt-2"><p className="mb-2 text-sm font-medium">Historique des règlements</p>{(invoice.supplier_invoice_payments ?? []).length ? <ul className="space-y-2">{invoice.supplier_invoice_payments.map((p: any)=>{ const reversal = (p.supplier_invoice_payment_reversals ?? [])[0]; return <li key={p.id} className="rounded-md border p-2 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><span>{new Date(p.payment_date+"T12:00:00").toLocaleDateString("fr-FR")} · {money(p.amount)} · {({virement:"Virement",carte:"Carte",cheque:"Chèque",especes:"Espèces",prelevement:"Prélèvement",autre:"Autre"} as Record<string,string>)[p.payment_method] ?? p.payment_method}{p.payment_reference ? " · "+p.payment_reference : ""}</span>{reversal ? <Badge variant="destructive">Annulé le {new Date(reversal.reversal_date+"T12:00:00").toLocaleDateString("fr-FR")}</Badge> : <Badge variant="secondary">Enregistré</Badge>}</div>{reversal ? <p className="mt-1 text-muted-foreground">Motif : {reversal.reason}</p> : <div className="mt-2 flex flex-col gap-2 sm:flex-row"><Input aria-label={"Motif d’annulation du règlement "+p.id} maxLength={500} minLength={5} placeholder="Motif obligatoire pour annuler ce règlement" value={paymentReversalReasons[p.id] ?? ""} onChange={e=>setPaymentReversalReasons(prev=>({...prev,[p.id]:e.target.value}))}/><Button type="button" size="sm" variant="outline" disabled={reversePayment.isPending || (paymentReversalReasons[p.id] ?? "").trim().length < 5} onClick={()=>reversePayment.mutate(p.id)}>Annuler ce règlement</Button></div>}</li>;})}</ul> : <p className="text-xs text-muted-foreground">Aucun règlement enregistré.</p>}</div>{remaining > 0 && <form className="grid gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();registerPayment.mutate(invoice.id);}}><div className="space-y-1"><Label>Montant réglé (€) *</Label><Input required type="number" min="0.01" max={remaining} step="0.01" value={paymentValues.amount} onChange={e=>setPaymentFormValues(prev=>({...prev,[invoice.id]:{...paymentValues,amount:e.target.value}}))}/></div><div className="space-y-1"><Label>Date du règlement *</Label><Input required type="date" max={today()} value={paymentValues.payment_date} onChange={e=>setPaymentFormValues(prev=>({...prev,[invoice.id]:{...paymentValues,payment_date:e.target.value}}))}/></div><div className="space-y-1"><Label>Mode de règlement</Label><Select value={paymentValues.payment_method} onValueChange={value=>setPaymentFormValues(prev=>({...prev,[invoice.id]:{...paymentValues,payment_method:value}}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="virement">Virement</SelectItem><SelectItem value="carte">Carte bancaire</SelectItem><SelectItem value="cheque">Chèque</SelectItem><SelectItem value="especes">Espèces</SelectItem><SelectItem value="prelevement">Prélèvement</SelectItem><SelectItem value="autre">Autre</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Référence du paiement</Label><Input maxLength={120} value={paymentValues.payment_reference} onChange={e=>setPaymentFormValues(prev=>({...prev,[invoice.id]:{...paymentValues,payment_reference:e.target.value}}))} placeholder="Référence bancaire ou chèque"/></div><div className="space-y-1 sm:col-span-2"><Label>Note</Label><Input maxLength={1000} value={paymentValues.notes} onChange={e=>setPaymentFormValues(prev=>({...prev,[invoice.id]:{...paymentValues,notes:e.target.value}}))}/></div><div className="sm:col-span-2"><Button type="submit" disabled={registerPayment.isPending || !paymentValues.amount || Number(paymentValues.amount)>remaining}>{registerPayment.isPending ? "Enregistrement…" : "Enregistrer ce règlement"}</Button></div></form>}</div>; })}</div> : <p className="text-sm text-muted-foreground">Aucune facture fournisseur enregistrée pour cette commande.</p>}
        </div>
      </section>
      {["recue","partiellement_recue"].includes(selectedOrder.status) && <form className="space-y-3 rounded-lg border p-3" onSubmit={e => { e.preventDefault(); returnGoods.mutate(); }}>
        <div className="flex items-center gap-2 font-semibold"><Truck className="h-4 w-4"/>Retourner des articles au fournisseur</div>
        {returnableItemsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement des articles reçus…</p> : returnableItemsQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les articles reçus pour retour.</p> : (returnableItemsQuery.data ?? []).filter((item: any) => Number(item.quantity_received)>Number(item.returned_quantity)).length ? (returnableItemsQuery.data ?? []).filter((item: any) => Number(item.quantity_received)>Number(item.returned_quantity)).map((item: any) => {
          const available = Number(item.quantity_received)-Number(item.returned_quantity);
          return <div key={item.id} className="grid items-center gap-2 sm:grid-cols-[1fr_160px]">
            <div className="text-sm"><p className="font-medium">{item.purchase_order_items?.spare_parts?.reference ?? "Pièce"} — {item.purchase_order_items?.description ?? "Article"}</p><p className="text-xs text-muted-foreground">Reçu : {qty(item.quantity_received)} · Déjà retourné : {qty(item.returned_quantity)} · Retournable : {qty(available)} {item.purchase_order_items?.spare_parts?.unit}</p></div>
            <Input aria-label={"Quantité retournée pour "+(item.purchase_order_items?.description ?? "article")} type="number" min="0" max={available} step="0.001" placeholder="Quantité à retourner" value={returnQuantities[item.id] ?? ""} onChange={e=>setReturnQuantities({...returnQuantities,[item.id]:e.target.value})}/>
          </div>;
        }) : <p className="text-sm text-muted-foreground">Aucun article reçu disponible pour un nouveau retour.</p>}
        <div className="space-y-1"><Label>Motif / note du retour</Label><Input maxLength={500} value={returnNotes} onChange={e=>setReturnNotes(e.target.value)} placeholder="Défaut, erreur de livraison, référence incorrecte…"/></div>
        <Button type="submit" variant="outline" disabled={returnGoods.isPending || returnableItemsQuery.isPending || !(returnableItemsQuery.data ?? []).some((item: any)=>Number(item.quantity_received)>Number(item.returned_quantity))}>{returnGoods.isPending ? "Enregistrement…" : "Enregistrer le retour et mettre le stock à jour"}</Button>
      </form>}
      <div><h3 className="mb-2 font-semibold">Historique des retours fournisseur</h3>
        {returnsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement…</p> : returnsQuery.isError ? <p className="text-sm text-destructive">Impossible de charger les retours fournisseur.</p> : returnsQuery.data?.length ? <div className="space-y-2">{returnsQuery.data.map((ret: any)=><div key={ret.id} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{ret.reference}</p><p className="text-xs text-muted-foreground">{new Date(ret.returned_at).toLocaleString("fr-FR",{timeZone:getBusinessTimeZone()})}</p></div>{ret.notes && <p className="text-xs text-muted-foreground">{ret.notes}</p>}<ul className="mt-2 space-y-1 text-sm">{(ret.supplier_return_items ?? []).map((line: any,i: number)=><li key={i}>{line.purchase_receipt_items?.purchase_order_items?.description ?? "Article"} : {qty(line.quantity_returned)} × {money(line.unit_cost_ht_snapshot)} HT</li>)}</ul></div>)}</div> : <p className="text-sm text-muted-foreground">Aucun retour fournisseur enregistré.</p>}
      </div>
      <div><h3 className="mb-2 font-semibold">Historique des réceptions</h3>{receiptsQuery.isPending ? <p className="text-sm text-muted-foreground">Chargement…</p> : receiptsQuery.isError ? <p className="text-sm text-destructive">Impossible de charger l’historique des réceptions.</p> : receiptsQuery.data?.length ? <div className="space-y-2">{receiptsQuery.data.map((receipt: any)=><div key={receipt.id} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{receipt.reference}</p><p className="text-xs text-muted-foreground">{new Date(receipt.received_at).toLocaleString("fr-FR",{timeZone:getBusinessTimeZone()})}</p></div>{receipt.notes && <p className="text-xs text-muted-foreground">{receipt.notes}</p>}<ul className="mt-2 space-y-1 text-sm">{(receipt.purchase_receipt_items ?? []).map((line: any,i: number)=><li key={i}>{line.purchase_order_items?.description ?? "Ligne"} : {qty(line.quantity_received)} × {money(line.unit_cost_ht_snapshot)} HT</li>)}</ul></div>)}</div> : <p className="text-sm text-muted-foreground">Aucune réception enregistrée.</p>}</div>
    </CardContent></Card>}
  </div>;
}
