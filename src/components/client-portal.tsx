import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownToLine, ArrowRight, CalendarDays, Check, CheckCircle2, ChevronRight,
  CircleHelp, Clock3, FileText, MapPin, Package, Plus,
  RefreshCw, Thermometer, UserRound, Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { InterventionReport } from "@/lib/mock-intervention-reports";

type ClientPage =
  | "mon-tableau-de-bord" | "mes-appareils" | "suivi-travaux" | "mes-devis"
  | "mes-factures" | "mes-contrats" | "nos-offres" | "mes-demandes" | "mon-profil";

const client = {
  id: "particulier-martin",
  name: "Jean Martin",
  email: "jean.martin@gmail.com",
  phone: "06 12 45 78 90",
  address: "17 chemin des Vignes, 69130 Écully",
  channel: "portail",
};

const equipmentSeed: Array<{ id: string; name: string; siteName: string; place: string; brand: string; model: string; fluid: string; next: string; last: string; status: string; history: Array<{ date: string; title: string; detail: string }> }> = [];

const workSeed: Array<{ id: string; requestId?: string; title: string; equipment: string; date: string; time: string; place: string; status: string; description: string; report: boolean; reportDetails?: InterventionReport }> = [];

type SharedQuote = { id: string; client: string; clientId?: string; subject: string; date: string; amount: number; status: "Brouillon" | "Envoyé" | "Accepté" | "Refusé" };
type ClientQuote = { id: string; date: string; subject: string; amount: number; status: string; validity: string };
const quoteSeed: ClientQuote[] = [];

type SharedInvoice = { id: string; client: string; clientId?: string; subject: string; date: string; due: string; amount: number; status: string; paidAmount?: number; payments?: Array<{ amount: number }> };
type ClientInvoice = { id: string; date: string; due: string; subject: string; amount: number; status: string; paidAmount: number };
const invoiceSeed: ClientInvoice[] = [];

function parseClientFrenchDate(value: string): Date | null {
  const french = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!french && !iso) return null;
  const day = Number(french ? french[1] : iso?.[3]);
  const month = Number(french ? french[2] : iso?.[2]);
  const year = Number(french ? french[3] : iso?.[1]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return Number.isNaN(date.getTime()) ? null : date;
}

function clientInvoiceStatus(invoice: SharedInvoice, paidAmount: number): string {
  const amount = Math.max(0, Number(invoice.amount) || 0);
  const balance = Math.max(0, amount - paidAmount);
  if (balance <= 0) return "Payée";
  if (paidAmount > 0) return "Partiellement payée";
  const due = parseClientFrenchDate(String(invoice.due ?? ""));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return (due && due < today) || invoice.status === "En retard" ? "En retard" : "À payer";
}

const contractData: Array<{ id: string; name: string; start: string; end: string; amount: number; next: string; visits: Array<{ date: string; status: string }> }> = [];

const offers = [
  { id: "OFF-01", name: "Entretien confort", text: "Un contrôle régulier pour garder votre climatisation propre et efficace.", price: "À partir de 120 €", tag: "Entretien" },
  { id: "OFF-02", name: "Mise en service", text: "Installation, réglages et vérification avant utilisation.", price: "Sur devis", tag: "Installation" },
  { id: "OFF-03", name: "Dépannage prioritaire", text: "Une prise en charge rapide en cas de panne de votre équipement.", price: "Sur devis", tag: "Dépannage" },
];

const initialRequests: Array<{ id: string; requestId?: string; date: string; subject: string; equipment: string; urgency: string; details: string; status: string; answer?: string; statusInfo: string }> = [];

const money = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
const pageTitles: Record<ClientPage, string> = {
  "mon-tableau-de-bord": "Mon tableau de bord",
  "mes-appareils": "Mes appareils",
  "suivi-travaux": "Suivi de mes travaux",
  "mes-devis": "Mes devis",
  "mes-factures": "Mes factures",
  "mes-contrats": "Mes contrats",
  "nos-offres": "Nos offres",
  "mes-demandes": "Mes demandes",
  "mon-profil": "Mon profil",
};

function clientRequestStatus(status: string): "Reçue" | "En cours" | "Terminée" {
  const normalized = status.trim().toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (["en cours", "en traitement", "prise en charge"].includes(normalized)) return "En cours";
  if (["traitee", "terminee", "cloturee", "resolue"].includes(normalized)) return "Terminée";
  return "Reçue";
}

function clientRequestAnswer(status: "Reçue" | "En cours" | "Terminée"): string {
  if (status === "En cours") return "Votre demande est en cours de traitement.";
  if (status === "Terminée") return "Votre demande a été traitée.";
  return "Votre demande a bien été reçue. Notre équipe va la consulter.";
}

function Status({ children, tone = "blue" }: { children: ReactNode; tone?: "blue" | "green" | "amber" | "gray" }) {
  const styles = { blue: "bg-sky-100 text-sky-800", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-800", gray: "bg-slate-100 text-slate-700" };
  return <Badge className={styles[tone]} variant="secondary">{children}</Badge>;
}

function Heading({ title, intro, action }: { title: string; intro: string; action?: React.ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{title}</h1><p className="mt-1 text-base text-muted-foreground">{intro}</p></div>{action}</div>;
}

function printDocument(title: string, rows: Array<[string, string]>, photos: Array<{ name: string; dataUrl: string }> = []) {
  const popup = window.open("", "_blank", "width=900,height=700");
  if (!popup) { toast.error("Autorisez les fenêtres contextuelles pour imprimer ce document."); return; }
  const escapeHtml = (value: string) => String(value ?? "—").replace(/[&<>"\']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"' : "&quot;", "'": "&#39;" }[char] ?? char));
  const photoMarkup = photos
    .filter((photo) => typeof photo.dataUrl === "string" && /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(photo.dataUrl))
    .map((photo) => `<figure><img src="${escapeHtml(photo.dataUrl)}" alt="${escapeHtml(photo.name)}"><figcaption>${escapeHtml(photo.name)}</figcaption></figure>`)
    .join("");
  popup.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font:14px Arial,sans-serif;color:#172b45;margin:40px}h1{font-size:24px;border-bottom:2px solid #1d6fb8;padding-bottom:12px}p{margin:8px 0}strong{display:inline-block;min-width:180px}.brand{color:#1d6fb8;font-weight:bold;margin-bottom:28px}.note{margin-top:36px;color:#667085;font-size:11px}.photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:24px}figure{margin:0;break-inside:avoid}figure img{max-width:100%;max-height:280px;object-fit:contain;border:1px solid #ddd}figcaption{font-size:11px;color:#667085;margin-top:4px}@media print{body{margin:20mm}.photos{break-inside:avoid}}</style></head><body><div class="brand">WANDA FROID</div><h1>${escapeHtml(title)}</h1>${rows.map(([label,value]) => `<p><strong>${escapeHtml(label)}</strong> ${escapeHtml(value)}</p>`).join("")}${photoMarkup ? `<h2>Photos de l’intervention</h2><div class="photos">${photoMarkup}</div>` : ""}<p class="note">Copie imprimable générée depuis l’espace client. Pour les documents comptables, seul le document officiel émis par Wanda Froid fait foi. Pour obtenir un PDF, choisissez « Enregistrer au format PDF » dans la fenêtre d’impression.</p><script>window.onload=()=>window.print();</script></body></html>`);
  popup.document.close();
}

function DownloadButton({ label = "Imprimer / enregistrer", title = "Document client", rows = [], photos = [] }: { label?: string; title?: string; rows?: Array<[string, string]>; photos?: Array<{ name: string; dataUrl: string }> }) {
  return <Button variant="outline" size="sm" onClick={() => printDocument(title, rows, photos)}><ArrowDownToLine className="mr-2 h-4 w-4" />{label}</Button>;
}

function Timeline({ status }: { status: string }) {
  const normalized = status.toLowerCase().replaceAll("_", "-");
  const steps = [normalized === "a-planifier" ? "À planifier" : "Planifiée", "En route", "En cours", "Terminée"];
  const current = normalized === "a-planifier" ? -1 : normalized === "terminee" || normalized === "terminée" ? 3 : normalized === "en-cours" ? 2 : normalized === "en-route" ? 1 : 0;
  return <div className="grid grid-cols-4 gap-1 pt-3">
    {steps.map((step, i) => <div key={step} className="min-w-0">
      <div className={`h-1.5 rounded-full ${i <= current ? "bg-primary" : "bg-muted"}`} />
      <p className={`mt-1 text-[11px] sm:text-xs ${i <= current ? "font-semibold text-navy" : "text-muted-foreground"}`}>{step}</p>
    </div>)}
  </div>;
}

export function ClientPortalPage({ page }: { page: string }) {
  const navigate = useNavigate();
  const current = (page in pageTitles ? page : "mon-tableau-de-bord") as ClientPage;
  const [quotes, setQuotes] = useState<ClientQuote[]>(quoteSeed);
  const [equipmentData, setEquipmentData] = useState(equipmentSeed);
  const [workData, setWorkData] = useState(workSeed);
  const [requests, setRequests] = useState(initialRequests);
  const [invoiceData, setInvoiceData] = useState<ClientInvoice[]>(invoiceSeed);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>(null);
  const [selectedWork, setSelectedWork] = useState<string | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(page === "mes-demandes");
  const [requestSubject, setRequestSubject] = useState("Panne ou dysfonctionnement");
  const [requestEquipment, setRequestEquipment] = useState(equipmentSeed[0]?.id ?? "none");
  const [requestDetails, setRequestDetails] = useState("");
  const [requestUrgency, setRequestUrgency] = useState("Normale");
  const [offerChoice, setOfferChoice] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: client.name, email: client.email, phone: client.phone, address: client.address, channel: "Portail", emailConsent: true, whatsappConsent: false });
  const refreshSharedDataRef = useRef<() => void>(() => {});
  useEffect(() => {
    const readCollection = <T,>(key: string): T[] => {
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? "[]");
        return Array.isArray(value) ? value as T[] : [];
      } catch {
        return [];
      }
    };

    const refreshSharedData = () => {
      const sharedRequests = readCollection<{ id: string; clientId?: string; client?: string; subject: string; date: string; priority?: string; status: string; equipment?: string; details?: string; answer?: string }>("wanda-froid:requests");
      const sharedQuotes = readCollection<SharedQuote>("wanda-froid:quotes");
      const sharedInvoices = readCollection<SharedInvoice>("wanda-froid:invoices");
      const sharedClients = readCollection<{ id: string; name: string; address?: string; city?: string; equipments?: Array<{ name: string; site: string; refrigerant: string; lastService: string }> }>("wanda-froid:clients");
      const sharedInterventions = readCollection<{ id: string; requestId?: string; demandeId?: string; clientId?: string; client?: string; site?: string; equipment?: string; reason?: string; planned?: string; status?: string }>("wanda-froid:interventions");
      const sharedReports = readCollection<InterventionReport>("wanda-froid:intervention-reports");
      // Un identifiant client explicite est prioritaire : le nom seul ne doit jamais rattacher les données d'un homonyme.
      const belongsToClient = (item: { clientId?: string; client?: string }) => {
        if (typeof item.clientId === "string" && item.clientId.trim()) return item.clientId === client.id;
        return item.client?.trim().toLocaleLowerCase("fr-FR") === client.name.toLocaleLowerCase("fr-FR");
      };
      const ownClient = sharedClients.find((item) => item.id === client.id);

      const mappedEquipment = (ownClient?.equipments ?? []).map((item) => ({
        // Identifiant déterministe : le changement d'ordre de la liste ne change plus l'appareil sélectionné.
        id: client.id + "-EQ-" + encodeURIComponent([item.name, item.site].map((value) => String(value ?? "").trim().toLocaleLowerCase("fr-FR")).join("|")),
        name: item.name, siteName: item.site || "", place: item.site || ownClient?.address || client.address,
        brand: "Non renseignée", model: "Non renseigné", fluid: item.refrigerant || "Non renseigné",
        next: "À planifier", last: item.lastService || "Non renseignée", status: "Enregistré",
        history: [] as Array<{ date: string; title: string; detail: string }>,
      }));
      const ownInterventions = sharedInterventions.filter(belongsToClient);
      const equipmentWithHistory = mappedEquipment.map((equipment) => ({
        ...equipment,
        history: ownInterventions
          .filter((intervention) => {
            const sameName = String(intervention.equipment ?? "").trim().toLocaleLowerCase("fr-FR") === equipment.name.trim().toLocaleLowerCase("fr-FR");
            const interventionSite = String(intervention.site ?? "").trim().toLocaleLowerCase("fr-FR");
            const equipmentSite = equipment.siteName.trim().toLocaleLowerCase("fr-FR");
            return sameName && (!interventionSite || interventionSite === equipmentSite);
          })
          .map((intervention) => {
            const report = sharedReports.find((entry) => entry.interventionId === intervention.id && entry.status === "valide");
            const planned = String(intervention.planned ?? "").trim();
            const frenchDate = planned.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
            const isoDate = planned.match(/^(\d{4})-(\d{2})-(\d{2})/);
            const date = frenchDate ? `${frenchDate[1]}/${frenchDate[2]}/${frenchDate[3]}` : isoDate ? `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}` : "Date non précisée";
            return {
              date,
              title: intervention.reason || "Intervention",
              detail: [report?.findings, report?.workDone].filter(Boolean).join(" — ") || intervention.status || "Intervention enregistrée.",
            };
          }),
      }));
      setEquipmentData(equipmentWithHistory);
      setRequestEquipment((current) => equipmentWithHistory.some((item) => item.id === current) ? current : equipmentWithHistory[0]?.id ?? "none");

      setWorkData(ownInterventions.map((item) => {
        const planned = String(item.planned ?? "").trim();
        const frenchSchedule = planned.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}:\d{2}))?$/);
        const isoSchedule = planned.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}:\d{2}))?$/);
        const date = frenchSchedule
          ? `${frenchSchedule[1]}/${frenchSchedule[2]}/${frenchSchedule[3]}`
          : isoSchedule ? `${isoSchedule[3]}/${isoSchedule[2]}/${isoSchedule[1]}` : "À définir";
        const time = frenchSchedule?.[4] ?? isoSchedule?.[4] ?? "";
        const storedReport = sharedReports.find((entry) => entry.interventionId === item.id && entry.status === "valide");
        const report = storedReport ? {
          ...storedReport,
          measurements: { hp: storedReport.measurements?.hp ?? "", bp: storedReport.measurements?.bp ?? "", roomTemperature: storedReport.measurements?.roomTemperature ?? "", supplyTemperature: storedReport.measurements?.supplyTemperature ?? "", compressorAmps: storedReport.measurements?.compressorAmps ?? "", other: storedReport.measurements?.other ?? "" },
          photos: Array.isArray(storedReport.photos) ? storedReport.photos.filter((photo) => photo && typeof photo.name === "string" && typeof photo.dataUrl === "string" && /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(photo.dataUrl)) : [],
        } : undefined;
        const normalizedStatus = String(item.status ?? "").trim().toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s_]+/g, "-");
        const status = ["terminee", "termine"].includes(normalizedStatus) ? "terminee"
          : ["en-cours", "encours"].includes(normalizedStatus) ? "en-cours"
          : ["en-route", "enroute"].includes(normalizedStatus) ? "en-route"
          : ["a-planifier", "aplanifier"].includes(normalizedStatus) ? "a-planifier"
          : "planifiee";
        const requestId = item.requestId ?? item.demandeId;
        return { id: item.id, ...(requestId ? { requestId } : {}), title: item.reason || "Intervention", equipment: item.equipment || "Non précisé", date, time, place: item.site || ownClient?.address || client.address, status, description: [report?.findings, report?.workDone].filter(Boolean).join(" — ") || item.reason || "Intervention enregistrée.", report: Boolean(report), ...(report ? { reportDetails: report } : {}) };
      }));

      const ownRequests = sharedRequests.filter((item) => belongsToClient(item) && typeof item.id === "string" && item.id.trim());
      const localRequests = readCollection<{ id?: string; date?: string; subject?: string; equipment?: string; urgency?: string; details?: string; status?: string; answer?: string }>("wanda-client-requests");
      const normalizeRequest = (item: { id?: string; date?: string; subject?: string; equipment?: string; urgency?: string; priority?: string; details?: string; status?: string; answer?: string }) => {
        const status = clientRequestStatus(String(item.status ?? "Nouvelle"));
        return {
          id: String(item.id ?? ""),
          date: typeof item.date === "string" && item.date.trim() ? item.date : "Date non précisée",
          subject: typeof item.subject === "string" && item.subject.trim() ? item.subject : "Demande client",
          equipment: typeof item.equipment === "string" && item.equipment.trim() ? item.equipment : "Non précisé",
          urgency: typeof item.urgency === "string" && item.urgency.trim() ? item.urgency : typeof item.priority === "string" && item.priority.trim() ? item.priority : "Normale",
          details: typeof item.details === "string" ? item.details : "",
          status,
          ...(typeof item.answer === "string" && item.answer.trim() ? { answer: item.answer.trim() } : {}),
          statusInfo: clientRequestAnswer(status),
        };
      };
      const mappedRequests = ownRequests.map(normalizeRequest);
      const sharedRequestIds = new Set(mappedRequests.map((item) => item.id));
      const legacyRequests = localRequests
        .filter((item) => typeof item.id === "string" && item.id.trim() && !sharedRequestIds.has(item.id))
        .map(normalizeRequest);
      setRequests([...mappedRequests, ...legacyRequests]);

      const ownQuotes = sharedQuotes.filter((item) => belongsToClient(item) && item.status !== "Brouillon");
      setQuotes(ownQuotes.map((item) => ({ id: typeof item.id === "string" && item.id.trim() ? item.id : "Devis sans référence", date: typeof item.date === "string" && item.date.trim() ? item.date : "Date non précisée", subject: typeof item.subject === "string" && item.subject.trim() ? item.subject : "Prestation non précisée", amount: Math.max(0, Number(item.amount) || 0), status: item.status === "Envoyé" ? "En attente" : item.status === "Accepté" || item.status === "Refusé" ? item.status : "Statut à confirmer", validity: "Non précisée" })));

      const ownInvoices = sharedInvoices.filter(belongsToClient);
      setInvoiceData(ownInvoices.map((item) => {
        const parsedAmount = Number(item.amount);
        const amount = Number.isFinite(parsedAmount) ? Math.max(0, parsedAmount) : 0;
        const payments = Array.isArray(item.payments) ? item.payments : [];
        const rawPaid = payments.length
          ? payments.reduce((sum, payment) => {
              const parsedPayment = Number(payment?.amount);
              return sum + (Number.isFinite(parsedPayment) ? Math.max(0, parsedPayment) : 0);
            }, 0)
          : (() => {
              const parsedPaid = Number(item.paidAmount ?? (item.status === "Payée" ? amount : 0));
              return Number.isFinite(parsedPaid) ? Math.max(0, parsedPaid) : 0;
            })();
        const paidAmount = Math.min(amount, rawPaid);
        return {
          id: typeof item.id === "string" && item.id.trim() ? item.id : "Facture sans référence",
          date: typeof item.date === "string" && item.date.trim() ? item.date : "Date non précisée",
          due: typeof item.due === "string" && item.due.trim() ? item.due : "Non précisée",
          subject: typeof item.subject === "string" && item.subject.trim() ? item.subject : "Prestation non précisée",
          amount, paidAmount, status: clientInvoiceStatus(item, paidAmount),
        };
      }));
    };
    refreshSharedDataRef.current = refreshSharedData;

    try {
      const savedProfile = localStorage.getItem("wanda-client-profile");
      if (savedProfile) {
        const parsedProfile: unknown = JSON.parse(savedProfile);
        if (parsedProfile && typeof parsedProfile === "object" && !Array.isArray(parsedProfile)) {
          const saved = parsedProfile as Partial<typeof profile>;
          setProfile((current) => ({
            ...current,
            ...(typeof saved.name === "string" ? { name: saved.name } : {}),
            ...(typeof saved.email === "string" ? { email: saved.email } : {}),
            ...(typeof saved.phone === "string" ? { phone: saved.phone } : {}),
            ...(typeof saved.address === "string" ? { address: saved.address } : {}),
            ...(typeof saved.channel === "string" && ["Portail", "E-mail", "Téléphone", "Courrier", "WhatsApp"].includes(saved.channel) ? { channel: saved.channel } : {}),
            ...(typeof saved.emailConsent === "boolean" ? { emailConsent: saved.emailConsent } : {}),
            ...(typeof saved.whatsappConsent === "boolean" ? { whatsappConsent: saved.whatsappConsent } : {}),
          }));
        }
      }
    } catch {
      /* Un profil local illisible ne doit pas bloquer les données métier partagées. */
    }
    refreshSharedData();

    const refreshOnExternalChange = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith("wanda-froid:")) refreshSharedData();
    };
    const refreshWhenReturning = () => refreshSharedData();
    window.addEventListener("storage", refreshOnExternalChange);
    window.addEventListener("focus", refreshWhenReturning);
    document.addEventListener("visibilitychange", refreshWhenReturning);
    return () => {
      window.removeEventListener("storage", refreshOnExternalChange);
      window.removeEventListener("focus", refreshWhenReturning);
      document.removeEventListener("visibilitychange", refreshWhenReturning);
    };
  }, []);
  useEffect(() => {
    if (current === "mes-demandes") setShowRequestForm(true);
  }, [current]);

  const [savedProfile, setSavedProfile] = useState(false);
  const updateProfile = (patch: Partial<typeof profile>) => {
    setProfile((current) => ({ ...current, ...patch }));
    setSavedProfile(false);
  };

  const unpaid = invoiceData.filter((i) => i.status !== "Payée");
  const unpaidTotal = unpaid.reduce((sum, invoice) => sum + Math.max(0, invoice.amount - invoice.paidAmount), 0);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const upcomingWork = workData
    .filter((work) => {
      if (work.status === "terminee" || work.status === "a-planifier") return false;
      const date = parseClientFrenchDate(work.date);
      return Boolean(date && date >= todayStart);
    })
    .sort((a, b) => {
      const dateA = parseClientFrenchDate(a.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const dateB = parseClientFrenchDate(b.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return dateA - dateB || a.time.localeCompare(b.time);
    })[0];
  const selectedEq = equipmentData.find((e) => e.id === selectedEquipment);
  const selectedIntervention = workData.find((w) => w.id === selectedWork);

  const requestCount = requests.length;
  const submitRequest = () => {
    if (!requestDetails.trim()) { toast.error("Décrivez votre demande avant de l'envoyer."); return; }
    const newRequest = { id: "DEM-" + new Date().getFullYear() + "-" + String(Date.now()).slice(-6), date: new Date().toLocaleDateString("fr-FR"), subject: requestSubject, equipment: (() => { const selected = equipmentData.find((e) => e.id === requestEquipment); return selected ? `${selected.name}${selected.place ? " — " + selected.place : ""}` : "Non précisé"; })(), urgency: requestUrgency, details: requestDetails.trim(), status: "Reçue", statusInfo: "Votre demande a bien été enregistrée. Son statut sera actualisé dans cet espace." };
    try {
      const stored = JSON.parse(localStorage.getItem("wanda-froid:requests") ?? "[]");
      if (!Array.isArray(stored)) throw new Error("La liste des demandes est invalide.");
      stored.unshift({ id: newRequest.id, client: client.name, clientId: client.id, subject: newRequest.subject, date: newRequest.date, priority: newRequest.urgency, status: "Nouvelle", equipment: newRequest.equipment, details: newRequest.details, source: "portail-client" });
      localStorage.setItem("wanda-froid:requests", JSON.stringify(stored));
    } catch {
      toast.error("La demande n’a pas pu être enregistrée. Réessayez.");
      return;
    }
    setRequests((prev) => [newRequest, ...prev]);
    setShowRequestForm(false);
    setRequestSubject("Panne ou dysfonctionnement");
    setRequestEquipment(equipmentData[0]?.id ?? "none");
    setRequestUrgency("Normale");
    setRequestDetails("");
    toast.success("Votre demande a bien été enregistrée.");
  };

  const updateQuoteDecision = (quoteId: string, status: "Accepté" | "Refusé") => {
    try {
      const stored = JSON.parse(localStorage.getItem("wanda-froid:quotes") ?? "[]");
      if (!Array.isArray(stored)) throw new Error("Liste de devis invalide.");
      const matchingIndexes = stored
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => {
          if (item?.id !== quoteId) return false;
          if (typeof item?.clientId === "string" && item.clientId.trim()) return item.clientId === client.id;
          return String(item?.client ?? "").trim().toLocaleLowerCase("fr-FR") === client.name.toLocaleLowerCase("fr-FR");
        });
      const match = matchingIndexes[0];
      if (matchingIndexes.length !== 1 || !match || match.item?.status !== "Envoyé") {
        throw new Error("Ce devis n’est plus en attente ou son identification est ambiguë.");
      }
      const index = match.index;
      const updated = stored.map((item, i) => i === index ? { ...item, status } : item);
      localStorage.setItem("wanda-froid:quotes", JSON.stringify(updated));
      setQuotes((previous) => previous.map((quote) => quote.id === quoteId ? { ...quote, status } : quote));
      toast.success(status === "Accepté" ? "Votre accord a été enregistré sur cet appareil." : "Votre refus a été enregistré sur cet appareil.");
    } catch {
      toast.error("Ce devis a peut-être déjà été traité. Actualisez la page avant de réessayer.");
    }
  };

  const printPdf = () => window.print();

  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="rounded-2xl bg-gradient-to-r from-[#0B2545] to-[#1D6FB8] p-5 text-white sm:p-7">
      <div className="flex items-center gap-3 text-sm text-sky-100"><img src="/logo-wanda-froid.svg" alt="Wanda Froid" className="h-12 w-auto rounded bg-white p-1 object-contain" /><span className="opacity-60">/</span> ESPACE CLIENT</div>
      <p className="mt-4 text-sm text-sky-100">Bonjour,</p>
      <p className="text-2xl font-bold sm:text-3xl">{client.name}</p>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-sky-100">Retrouvez ici vos appareils, vos rendez-vous et tous vos documents. Tout est regroupé au même endroit.</p>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Votre espace personnel</p><h2 className="text-xl font-bold text-navy">{pageTitles[current]}</h2></div>
      <div className="flex items-center gap-2"><p className="hidden text-xs text-muted-foreground sm:block">Client : Jean Martin</p><Button size="sm" variant="outline" onClick={() => { refreshSharedDataRef.current(); toast.success("Les informations ont été actualisées."); }}><RefreshCw className="mr-2 h-4 w-4" /> Actualiser</Button></div>
    </div>

    {current === "mon-tableau-de-bord" && <div className="space-y-5">
      <Heading title="Tout est sous contrôle." intro="Voici les dernières informations concernant votre installation." action={<Button onClick={() => { setShowRequestForm(true); void navigate({ to: "/app/$page", params: { page: "mes-demandes" } }); }}><Plus className="mr-2 h-4 w-4" /> Nouvelle demande</Button> } />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-4"><div className="flex items-center justify-between text-muted-foreground"><span className="text-sm">Prochain rendez-vous</span><CalendarDays className="h-5 w-5 text-primary" /></div><p className="mt-3 text-2xl font-bold text-navy">{upcomingWork ? upcomingWork.date : "Aucun"}</p><p className="text-sm text-muted-foreground">{upcomingWork ? "À " + upcomingWork.time + " · " + upcomingWork.title : "Aucun rendez-vous programmé"}</p></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center justify-between text-muted-foreground"><span className="text-sm">Interventions actives</span><Wrench className="h-5 w-5 text-primary" /></div><p className="mt-3 text-2xl font-bold text-navy">{workData.filter((w) => w.status === "en-cours" || w.status === "en-route").length}</p><p className="text-sm text-muted-foreground">Intervention(s) en cours ou en route</p></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center justify-between text-muted-foreground"><span className="text-sm">Factures à payer</span><FileText className="h-5 w-5 text-primary" /></div><p className="mt-3 text-2xl font-bold text-navy">{money(unpaidTotal)}</p><p className="text-sm text-muted-foreground">{unpaid.length} facture(s) à régler</p></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center justify-between text-muted-foreground"><span className="text-sm">Mes appareils</span><Package className="h-5 w-5 text-primary" /></div><p className="mt-3 text-2xl font-bold text-navy">{equipmentData.length}</p><p className="text-sm text-muted-foreground">Équipements suivis</p></CardContent></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card><CardHeader><CardTitle className="text-navy">Votre prochain rendez-vous</CardTitle></CardHeader><CardContent className="space-y-3"><div className="flex items-start gap-3"><div className="rounded-xl bg-sky-50 p-3 text-primary"><CalendarDays className="h-6 w-6" /></div><div className="min-w-0 flex-1"><p className="font-semibold text-navy">{upcomingWork ? upcomingWork.date + " · " + upcomingWork.time : "Aucun rendez-vous programmé"}</p><p className="mt-1 text-sm text-muted-foreground">{upcomingWork?.title ?? "Aucune intervention planifiée"}</p><p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-4 w-4" /> {upcomingWork?.place ?? client.address}</p></div><Status>{upcomingWork ? "Programmé" : "Aucun"}</Status></div><Button variant="outline" onClick={() => void navigate({ to: "/app/$page", params: { page: "suivi-travaux" } })}>Voir le suivi des travaux</Button></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-navy">Une offre à découvrir</CardTitle></CardHeader><CardContent><Badge className="mb-2 bg-cyan-100 text-cyan-900">Offre du moment</Badge><p className="text-lg font-bold text-navy">Entretien confort</p><p className="mt-1 text-sm text-muted-foreground">Gardez votre climatisation propre et efficace toute l'année.</p><p className="mt-3 font-semibold text-primary">À partir de 120 €</p><Button className="mt-3" onClick={() => void navigate({ to: "/app/$page", params: { page: "nos-offres" } })}>Découvrir l'offre <ArrowRight className="ml-2 h-4 w-4" /></Button></CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle className="text-navy">Dernières nouvelles</CardTitle></CardHeader><CardContent className="space-y-3">{workData.filter((work) => work.report).slice(0, 1).map((work) => <div key={`report-${work.id}`} className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" /><div><p className="font-medium">Un rapport d’intervention est disponible</p><p className="text-sm text-muted-foreground">{work.id} · {work.date} — Consultez le suivi de vos travaux.</p></div></div>)}{unpaid.slice(0, 2).map((invoice) => <div key={`invoice-${invoice.id}`} className="flex gap-3"><Clock3 className="mt-0.5 h-5 w-5 text-primary" /><div><p className="font-medium">Une facture reste à régler</p><p className="text-sm text-muted-foreground">{invoice.id} — Solde : {money(Math.max(0, invoice.amount - invoice.paidAmount))}.</p></div></div>)}{!workData.some((work) => work.report) && unpaid.length === 0 && <p className="text-sm text-muted-foreground">Aucune nouvelle information pour le moment.</p>}</CardContent></Card>
    </div>}

    {current === "mes-appareils" && <div className="space-y-5">
      <Heading title="Mes appareils" intro="Les équipements enregistrés à votre adresse et leur prochain entretien." />
      {selectedEq ? <Card><CardHeader><Button variant="ghost" className="w-fit px-0" onClick={() => setSelectedEquipment(null)}>← Retour à mes appareils</Button><CardTitle className="text-navy">{selectedEq.name}</CardTitle><p className="text-sm text-muted-foreground">{selectedEq.id} · {selectedEq.place}</p></CardHeader><CardContent className="space-y-5"><div className="grid gap-4 sm:grid-cols-3"><div><p className="text-sm text-muted-foreground">Marque et modèle</p><p className="font-semibold">{selectedEq.brand} · {selectedEq.model}</p></div><div><p className="text-sm text-muted-foreground">Fluide</p><p className="font-semibold">{selectedEq.fluid}</p></div><div><p className="text-sm text-muted-foreground">État</p><Status tone="green">{selectedEq.status}</Status></div><div><p className="text-sm text-muted-foreground">Dernière visite</p><p className="font-semibold">{selectedEq.last}</p></div><div><p className="text-sm text-muted-foreground">Prochain contrôle</p><p className="font-semibold text-primary">{selectedEq.next}</p></div></div><div><h3 className="mb-3 font-semibold text-navy">Historique des pannes et interventions</h3>{selectedEq.history.length === 0 ? <p className="text-sm text-muted-foreground">Aucune intervention enregistrée pour cet appareil.</p> : <div className="space-y-3">{selectedEq.history.map((h) => <div key={h.date + h.title} className="flex gap-3 border-l-2 border-sky-200 pl-4"><div><p className="text-xs text-muted-foreground">{h.date}</p><p className="font-medium">{h.title}</p><p className="text-sm text-muted-foreground">{h.detail}</p></div></div>)}</div>}</div><Button onClick={() => { setRequestEquipment(selectedEq.id); setShowRequestForm(true); void navigate({ to: "/app/$page", params: { page: "mes-demandes" } }); }}>Demander une intervention</Button></CardContent></Card> : <div className="grid gap-4 md:grid-cols-2">{equipmentData.length === 0 ? <Card><CardContent className="p-5 text-sm text-muted-foreground">Aucun appareil n’est encore enregistré dans votre dossier.</CardContent></Card> : equipmentData.map((e) => <Card key={e.id} className="transition-shadow hover:shadow-md"><CardContent className="p-5"><div className="flex items-start justify-between gap-3"><div className="rounded-xl bg-sky-50 p-3 text-primary"><Thermometer className="h-6 w-6" /></div><Status tone="green">{e.status}</Status></div><h3 className="mt-4 text-lg font-bold text-navy">{e.name}</h3><p className="text-sm text-muted-foreground">{e.brand} · {e.place}</p><div className="mt-4 rounded-lg bg-sky-50 p-3"><p className="text-xs text-muted-foreground">Prochain entretien</p><p className="font-semibold text-navy">{e.next}</p></div><Button variant="outline" className="mt-4 w-full" onClick={() => setSelectedEquipment(e.id)}>Voir la fiche et l'historique <ChevronRight className="ml-2 h-4 w-4" /></Button></CardContent></Card>)}</div>}
    </div>}

    {current === "suivi-travaux" && <div className="space-y-5">
      <Heading title="Suivi de mes travaux" intro="Consultez les étapes de chaque intervention et retrouvez vos rapports." />
      {selectedIntervention ? <Card><CardHeader><Button variant="ghost" className="w-fit px-0" onClick={() => setSelectedWork(null)}>← Retour au suivi</Button><CardTitle className="text-navy">{selectedIntervention.title}</CardTitle><p className="text-sm text-muted-foreground">{selectedIntervention.id} · {selectedIntervention.date} à {selectedIntervention.time}</p></CardHeader><CardContent className="space-y-5"><div><p className="text-sm text-muted-foreground">Équipement</p><p className="font-semibold">{selectedIntervention.equipment}</p><p className="mt-1 text-sm text-muted-foreground">{selectedIntervention.place}</p></div><Timeline status={selectedIntervention.status} /><p className="rounded-lg bg-sky-50 p-4 text-sm text-navy">{selectedIntervention.description}</p>{selectedIntervention.report && selectedIntervention.reportDetails ? <div className="space-y-4 rounded-lg border p-4"><h3 className="font-semibold text-navy">Compte rendu détaillé</h3><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">N° du bon</p><p className="font-medium">{selectedIntervention.reportDetails.reportNumber || "—"}</p></div><div><p className="text-xs text-muted-foreground">Type d’intervention</p><p className="font-medium">{selectedIntervention.reportDetails.visitType || "—"}</p></div><div><p className="text-xs text-muted-foreground">Horaires réels</p><p className="font-medium">{selectedIntervention.reportDetails.arrivalTime || "—"} – {selectedIntervention.reportDetails.departureTime || "—"}</p></div><div><p className="text-xs text-muted-foreground">Technicien</p><p className="font-medium">{selectedIntervention.reportDetails.technicianName || "—"}</p></div></div><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-sm font-medium">Mesures techniques</p><ul className="mt-1 space-y-1 text-sm text-muted-foreground"><li>Haute pression : {selectedIntervention.reportDetails.measurements.hp || "—"} bar</li><li>Basse pression : {selectedIntervention.reportDetails.measurements.bp || "—"} bar</li><li>Température chambre : {selectedIntervention.reportDetails.measurements.roomTemperature || "—"} °C</li><li>Température soufflage : {selectedIntervention.reportDetails.measurements.supplyTemperature || "—"} °C</li><li>Intensité compresseur : {selectedIntervention.reportDetails.measurements.compressorAmps || "—"} A</li><li>Autres mesures : {selectedIntervention.reportDetails.measurements.other || "—"}</li></ul></div><div><p className="text-sm font-medium">Pièces et fluides</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">Pièces utilisées : {selectedIntervention.reportDetails.partsUsed || "Aucune précision"}</p><p className="text-sm text-muted-foreground">Fluide ajouté : {selectedIntervention.reportDetails.refrigerantAdded || "0"} kg</p><p className="text-sm text-muted-foreground">Fluide récupéré : {selectedIntervention.reportDetails.refrigerantRecovered || "0"} kg</p></div></div><div><p className="text-sm font-medium">Recommandations</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{selectedIntervention.reportDetails.recommendations || "Aucune recommandation renseignée."}</p><p className="mt-2 text-sm text-muted-foreground">Suite à donner : {selectedIntervention.reportDetails.followUp || "Aucune"}</p></div>{selectedIntervention.reportDetails.clientComment && <div><p className="text-sm font-medium">Observations du client</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{selectedIntervention.reportDetails.clientComment}</p></div>}{(selectedIntervention.reportDetails.photos ?? []).length > 0 && <div><p className="mb-2 text-sm font-medium">Photos de l’intervention</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{(selectedIntervention.reportDetails.photos ?? []).map((photo, index) => <figure key={photo.name + index}><img src={photo.dataUrl} alt={photo.name} className="h-32 w-full rounded-md border object-cover" /><figcaption className="mt-1 truncate text-xs text-muted-foreground">{photo.name}</figcaption></figure>)}</div></div>}<DownloadButton label="Imprimer le rapport" title={"Rapport d’intervention — " + selectedIntervention.id} photos={selectedIntervention.reportDetails.photos ?? []} rows={[["Référence", selectedIntervention.reportDetails.reportNumber], ["Intervention", selectedIntervention.title], ["Client", selectedIntervention.reportDetails.clientName || "—"], ["Date", selectedIntervention.date + " à " + selectedIntervention.time], ["Type", selectedIntervention.reportDetails.visitType], ["Équipement", selectedIntervention.equipment], ["Lieu", selectedIntervention.place], ["Technicien", selectedIntervention.reportDetails.technicianName], ["Arrivée", selectedIntervention.reportDetails.arrivalTime], ["Départ", selectedIntervention.reportDetails.departureTime], ["Constat / diagnostic", selectedIntervention.reportDetails.findings], ["Travaux réalisés", selectedIntervention.reportDetails.workDone], ["Haute pression (bar)", selectedIntervention.reportDetails.measurements.hp], ["Basse pression (bar)", selectedIntervention.reportDetails.measurements.bp], ["Température chambre (°C)", selectedIntervention.reportDetails.measurements.roomTemperature], ["Température soufflage (°C)", selectedIntervention.reportDetails.measurements.supplyTemperature], ["Intensité compresseur (A)", selectedIntervention.reportDetails.measurements.compressorAmps], ["Autres mesures", selectedIntervention.reportDetails.measurements.other], ["Pièces utilisées", selectedIntervention.reportDetails.partsUsed], ["Fluide ajouté (kg)", selectedIntervention.reportDetails.refrigerantAdded], ["Fluide récupéré (kg)", selectedIntervention.reportDetails.refrigerantRecovered], ["Recommandations", selectedIntervention.reportDetails.recommendations], ["Suite à donner", selectedIntervention.reportDetails.followUp], ["Observations client", selectedIntervention.reportDetails.clientComment], ["Photos jointes", (selectedIntervention.reportDetails.photos ?? []).map((photo) => photo.name).join(", ") || "Aucune"], ["Statut du rapport", "Validé"]]} /></div> : <p className="text-sm text-muted-foreground">Le rapport sera disponible après sa validation par l’équipe Wanda Froid.</p>}</CardContent></Card> : <div className="space-y-3">{workData.length === 0 ? <Card><CardContent className="p-5 text-sm text-muted-foreground">Aucune intervention n’est actuellement associée à votre dossier.</CardContent></Card> : workData.map((w) => <Card key={w.id}><CardContent className="p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">{w.id} · {w.date} à {w.time}</p><h3 className="mt-1 font-semibold text-navy">{w.title}</h3><p className="text-sm text-muted-foreground">{w.equipment}</p></div><Status tone={w.status === "terminee" ? "green" : w.status === "en-cours" ? "amber" : "blue"}>{w.status === "terminee" ? "Terminée" : w.status === "en-cours" ? "En cours" : w.status === "en-route" ? "En route" : w.status === "a-planifier" ? "À planifier" : "Planifiée"}</Status></div><Timeline status={w.status} /><div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{w.place}</p><Button variant="outline" size="sm" onClick={() => setSelectedWork(w.id)}>Voir le détail <ChevronRight className="ml-1 h-4 w-4" /></Button></div></CardContent></Card>)}</div>}
    </div>}

    {current === "mes-devis" && <div className="space-y-5">
      <Heading title="Mes devis" intro="Prenez le temps de consulter les propositions de Wanda Froid." />
      {quotes.length === 0 ? <Card><CardContent className="p-5 text-sm text-muted-foreground">Aucun devis n’est actuellement disponible dans votre dossier.</CardContent></Card> : quotes.map((q) => <Card key={q.id}><CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{q.id} · Émis le {q.date}</p><h3 className="mt-1 font-semibold text-navy">{q.subject}</h3><p className="mt-2 text-sm text-muted-foreground">Validité : {q.validity}</p>{q.status === "Accepté" && <p className="mt-2 text-sm text-emerald-700">Votre accord est enregistré. Une éventuelle facture sera publiée séparément dans « Mes factures ».</p>}{q.status === "Refusé" && <p className="mt-2 text-sm text-muted-foreground">Vous avez refusé cette proposition. Contactez Wanda Froid si vous souhaitez en discuter.</p>}</div><div className="flex flex-wrap items-center gap-2 sm:justify-end"><div className="sm:text-right"><p className="text-xl font-bold text-navy">{money(q.amount)}</p><Status tone={q.status === "Accepté" ? "green" : q.status === "Refusé" ? "gray" : "amber"}>{q.status}</Status></div><DownloadButton label="Imprimer le récapitulatif" title={`Récapitulatif du devis ${q.id}`} rows={[["Référence", q.id], ["Date", q.date], ["Objet", q.subject], ["Montant indiqué", money(q.amount)], ["Validité", q.validity], ["Statut", q.status], ["Nature du document", "Récapitulatif informatif — ne remplace pas un devis officiel émis par Wanda Froid"]]} />{q.status === "En attente" && <div className="flex gap-2"><Button onClick={() => { if (window.confirm(`Confirmez-vous l’acceptation du devis ${q.id} pour ${money(q.amount)} ?`)) updateQuoteDecision(q.id, "Accepté"); }}><Check className="mr-1 h-4 w-4" /> Accepter</Button><Button variant="outline" onClick={() => { if (window.confirm(`Confirmez-vous le refus du devis ${q.id} ?`)) updateQuoteDecision(q.id, "Refusé"); }}>Refuser</Button></div>}</div></CardContent></Card>)}
    </div>}

    {current === "mes-factures" && <div className="space-y-5">
      <Heading title="Mes factures" intro="Retrouvez vos factures et vérifiez leur état de paiement." />
      <div className="grid gap-3 sm:grid-cols-2"><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Reste à payer</p><p className="mt-1 text-2xl font-bold text-navy">{money(unpaidTotal)}</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Factures à régler</p><p className="mt-1 text-2xl font-bold text-navy">{unpaid.length}</p></CardContent></Card></div>
      <Card><CardContent className="divide-y p-0">{invoiceData.length === 0 ? <div className="p-5 text-sm text-muted-foreground">Aucune facture n’est actuellement disponible dans votre dossier.</div> : invoiceData.map((i) => <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-xs text-muted-foreground">{i.id} · {i.date}</p><p className="font-semibold text-navy">{i.subject}</p><p className="text-sm text-muted-foreground">Échéance : {i.due}</p><p className="mt-1 text-sm text-muted-foreground">Reste à régler : <strong>{money(Math.max(0, i.amount - i.paidAmount))}</strong></p></div><div className="flex items-center gap-3"><div className="text-right"><p className="font-bold text-navy">{money(i.amount)}</p><Status tone={i.status === "Payée" ? "green" : i.status === "En retard" ? "amber" : "amber"}>{i.status}</Status></div><DownloadButton label="Imprimer le récapitulatif" title={`Récapitulatif de facture ${i.id}`} rows={[["Référence", i.id], ["Date d’émission", i.date], ["Date d’échéance", i.due], ["Prestation", i.subject], ["Montant indiqué", money(i.amount)], ["Statut de paiement", i.status], ["Déjà réglé", money(i.paidAmount)], ["Reste à régler", money(Math.max(0, i.amount - i.paidAmount))], ["Nature du document", "Récapitulatif informatif — ne remplace pas une facture officielle"]]} /></div></div>)}</CardContent></Card><p className="text-sm text-muted-foreground">Le paiement en ligne n’est pas activé dans cette maquette. Pour régler une facture, contactez l’équipe Wanda Froid.</p>
      <p className="text-xs text-muted-foreground">Pour enregistrer une copie PDF, cliquez sur « Imprimer le récapitulatif » puis choisissez « Enregistrer au format PDF » dans la fenêtre d'impression.</p>
    </div>}

    {current === "mes-contrats" && <div className="space-y-5">
      <Heading title="Mes contrats" intro="Les entretiens prévus pour vos appareils et les prochaines dates." />
      {contractData.length === 0 ? <Card><CardContent className="p-5 text-sm text-muted-foreground">Aucun contrat actif n’est actuellement associé à votre dossier dans les données de l’entreprise.</CardContent></Card> : contractData.map((c) => <Card key={c.id}><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-navy">{c.name}</CardTitle><Status tone="green">En cours</Status></div><p className="text-sm text-muted-foreground">{c.id} · Du {c.start} au {c.end}</p></CardHeader><CardContent className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><div><p className="text-sm text-muted-foreground">Montant annuel</p><p className="font-semibold">{money(c.amount)}</p></div><div><p className="text-sm text-muted-foreground">Prochaine visite</p><p className="font-semibold text-primary">{c.next}</p></div><div><p className="text-sm text-muted-foreground">Équipement concerné</p><p className="font-semibold">Vos climatiseurs</p></div></div><div><p className="mb-2 font-semibold text-navy">Visites prévues</p>{c.visits.map((v) => <div key={v.date} className="flex items-center justify-between border-t py-2 text-sm"><span>{v.date}</span><Status tone={v.status === "Réalisée" ? "green" : "blue"}>{v.status}</Status></div>)}</div><DownloadButton label="Imprimer le contrat" title={c.name} rows={[["Référence", c.id], ["Période", "Du " + c.start + " au " + c.end], ["Montant annuel", money(c.amount)], ["Prochaine visite", c.next], ...c.visits.map((v) => ["Visite du " + v.date, v.status] as [string, string])]} /></CardContent></Card>)}
    </div>}

    {current === "nos-offres" && <div className="space-y-5">
      <Heading title="Nos offres" intro="Des solutions simples pour entretenir, réparer ou installer vos équipements." />
      <div className="grid gap-4 md:grid-cols-3">{offers.map((o) => <Card key={o.id} className="flex flex-col"><CardContent className="flex flex-1 flex-col p-5"><Badge className="w-fit bg-sky-100 text-sky-900">{o.tag}</Badge><h3 className="mt-4 text-xl font-bold text-navy">{o.name}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{o.text}</p><p className="mt-4 font-semibold text-primary">{o.price}</p><Button className="mt-4" onClick={() => { setOfferChoice(o.name); toast.success("Offre sélectionnée. Cliquez sur Continuer ma demande pour remplir le formulaire."); }}>Demander un devis</Button></CardContent></Card>)}</div>
      {offerChoice && <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm">Offre sélectionnée : <strong>{offerChoice}</strong></p><Button onClick={() => { setShowRequestForm(true); setRequestSubject("Demande de devis"); setRequestDetails("Je souhaite recevoir un devis pour l’offre : " + offerChoice + "."); void navigate({ to: "/app/$page", params: { page: "mes-demandes" } }); }}>Continuer ma demande</Button></CardContent></Card>}
    </div>}

    {current === "mes-demandes" && <div className="space-y-5">
      <Heading title="Mes demandes" intro="Signalez un problème ou posez une question. Suivez ici l’état de traitement de vos demandes et les éventuelles réponses de l’équipe." action={<Button onClick={() => setShowRequestForm((v) => !v)}><Plus className="mr-2 h-4 w-4" /> Nouvelle demande</Button>} />
      {showRequestForm && <Card><CardHeader><CardTitle className="text-navy">Nouvelle demande</CardTitle><p className="text-sm text-muted-foreground">Décrivez votre besoin : panne, entretien, devis, question sur une facture ou autre demande. Nous vous recontacterons.</p></CardHeader><CardContent className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label>Motif de votre demande</Label><Select value={requestSubject} onValueChange={setRequestSubject}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Panne ou dysfonctionnement">Panne ou dysfonctionnement</SelectItem><SelectItem value="Entretien">Entretien</SelectItem><SelectItem value="Demande de devis">Demande de devis</SelectItem><SelectItem value="Question sur une facture">Question sur une facture</SelectItem><SelectItem value="Autre demande">Autre demande</SelectItem></SelectContent></Select></div><div className="space-y-2"><Label>Appareil concerné</Label><Select value={requestEquipment} onValueChange={setRequestEquipment}><SelectTrigger><SelectValue placeholder="Choisir un appareil" /></SelectTrigger><SelectContent><SelectItem value="none">Aucun appareil précis</SelectItem>{equipmentData.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}{e.place ? ` — ${e.place}` : ""}</SelectItem>)}</SelectContent></Select>{equipmentData.length === 0 && <p className="text-xs text-muted-foreground">Aucun appareil n’est enregistré dans votre dossier. Vous pouvez envoyer la demande sans sélectionner d’appareil.</p>}</div><div className="space-y-2"><Label>Importance</Label><Select value={requestUrgency} onValueChange={setRequestUrgency}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Normale">Normale</SelectItem><SelectItem value="Prioritaire">Prioritaire</SelectItem><SelectItem value="Urgente">Urgente</SelectItem></SelectContent></Select></div></div><div className="space-y-2"><Label>Expliquez-nous votre besoin</Label><Textarea value={requestDetails} onChange={(e) => setRequestDetails(e.target.value)} placeholder="Exemple : mon climatiseur ne refroidit plus depuis hier…" rows={4} /></div><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setShowRequestForm(false)}>Annuler</Button><Button onClick={submitRequest}>Envoyer ma demande</Button></div></CardContent></Card>}
      <div className="space-y-3">{requests.length === 0 ? <Card><CardContent className="p-5 text-sm text-muted-foreground">Vous n’avez pas encore de demande enregistrée.</CardContent></Card> : requests.map((r) => <Card key={r.id}><CardContent className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="min-w-0"><p className="text-xs text-muted-foreground">{r.id} · {r.date}</p><h3 className="mt-1 font-semibold text-navy">{r.subject}</h3>{r.answer ? <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3"><p className="text-xs font-semibold text-emerald-900">Réponse de l’équipe</p><p className="mt-1 text-sm text-emerald-900">{r.answer}</p></div> : <div className="mt-2 rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-600">Information de suivi automatique</p><p className="mt-1 text-sm text-slate-600">{r.statusInfo}</p></div>}<div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>Appareil : {r.equipment ?? "Non précisé"}</span><span>Importance : {r.urgency ?? "Normale"}</span></div><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{r.details}</p>{(() => { const related = workData.find((work) => work.requestId === r.id); return related ? <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3"><p className="text-xs font-semibold text-sky-900">Intervention associée</p><p className="mt-1 text-sm font-medium text-navy">{related.id} · {related.title}</p><p className="text-xs text-muted-foreground">{related.date} à {related.time} · {related.status === "terminee" ? "Terminée" : related.status === "en-cours" ? "En cours" : related.status === "en-route" ? "En route" : related.status === "a-planifier" ? "À planifier" : "Planifiée"}</p><Button className="mt-2" size="sm" variant="outline" onClick={() => { setSelectedWork(related.id); void navigate({ to: "/app/$page", params: { page: "suivi-travaux" } }); }}>Voir l’intervention</Button></div> : <p className="mt-2 text-xs text-muted-foreground">Aucune intervention n’est encore reliée à cette demande.</p>; })()}</div><Status tone={r.status === "Terminée" ? "green" : r.status === "Reçue" ? "blue" : "amber"}>{r.status}</Status></CardContent></Card>)}</div>
      <p className="text-xs text-muted-foreground">{requestCount} demande(s) dans votre espace.</p>
    </div>}

    {current === "mon-profil" && <div className="space-y-5">
      <Heading title="Mon profil" intro="Vérifiez les coordonnées de contact enregistrées sur cet appareil." />
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-navy"><UserRound className="h-5 w-5" /> Mes coordonnées</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Nom du contact</Label><Input value={profile.name} onChange={(e) => updateProfile({ name: e.target.value })} /></div>
        <div className="space-y-2"><Label>Adresse e-mail</Label><Input type="email" value={profile.email} onChange={(e) => updateProfile({ email: e.target.value })} /></div>
        <div className="space-y-2"><Label>Téléphone</Label><Input type="tel" autoComplete="tel" value={profile.phone} onChange={(e) => updateProfile({ phone: e.target.value })} /></div>
        <div className="space-y-2 sm:col-span-2"><Label>Adresse</Label><Input value={profile.address} onChange={(e) => updateProfile({ address: e.target.value })} /></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-navy">Préférences de contact</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="space-y-2"><Label>Canal préféré</Label><Select value={profile.channel} onValueChange={(v) => updateProfile({ channel: v })}><SelectTrigger className="max-w-sm"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Portail">Dans mon espace client</SelectItem><SelectItem value="E-mail">E-mail</SelectItem><SelectItem value="Téléphone">Téléphone</SelectItem><SelectItem value="Courrier">Courrier</SelectItem><SelectItem value="WhatsApp">WhatsApp</SelectItem></SelectContent></Select></div>
        <div className="flex items-center justify-between gap-3 border-t pt-4"><div><p className="font-medium">Recevoir les informations par e-mail</p><p className="text-sm text-muted-foreground">Préférence enregistrée localement uniquement.</p></div><Switch checked={profile.emailConsent} onCheckedChange={(v) => updateProfile({ emailConsent: v })} /></div>
        <div className="flex items-center justify-between gap-3 border-t pt-4"><div><p className="font-medium">Recevoir les informations par WhatsApp</p><p className="text-sm text-muted-foreground">Préférence enregistrée localement uniquement.</p></div><Switch checked={profile.whatsappConsent} onCheckedChange={(v) => updateProfile({ whatsappConsent: v })} /></div>
        <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">Ces modifications restent sur cet appareil. Elles ne mettent pas à jour votre fiche client chez Wanda Froid et n'activent aucun envoi automatique d'e-mails ou de messages WhatsApp.</p>
        <Button onClick={() => { if (!profile.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) { toast.error("Vérifiez le nom et l’adresse e-mail."); return; } try { localStorage.setItem("wanda-client-profile", JSON.stringify(profile)); setSavedProfile(true); toast.success("Préférences enregistrées sur cet appareil."); } catch { toast.error("Impossible d’enregistrer le profil sur cet appareil."); } }}>Enregistrer mes modifications</Button>
        {savedProfile && <p className="text-sm text-emerald-700">Enregistré sur cet appareil. Toute nouvelle modification doit être enregistrée à nouveau.</p>}
      </CardContent></Card>
      <Card><CardContent className="flex flex-wrap items-center gap-3 p-4"><CircleHelp className="h-5 w-5 text-primary" /><div className="flex-1"><p className="font-medium text-navy">Besoin d'aide avec votre compte ?</p><p className="text-sm text-muted-foreground">Contactez Wanda Froid pour demander la mise à jour de vos informations officielles.</p></div><Button variant="outline" onClick={() => window.location.href = "mailto:direction@wandafroid.fr?subject=Demande%20depuis%20l’espace%20client"}>Nous contacter</Button></CardContent></Card>
    </div>}
  </div>;
}