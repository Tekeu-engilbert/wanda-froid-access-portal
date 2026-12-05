import { cn } from "@/lib/utils";
import { urgencyLabels, type Urgency } from "@/lib/mock-interventions";

const cls: Record<Urgency, string> = {
  normale: "bg-secondary text-navy border-navy/30",
  urgente: "bg-status-progress text-navy border-status-progress",
  critique: "bg-destructive text-destructive-foreground border-destructive",
};
export function UrgencyPill({ urgency }: { urgency: Urgency }) {
  return <span className={cn("inline-flex items-center rounded-full border-2 px-3 py-1 text-sm font-bold uppercase tracking-wide", cls[urgency])}>{urgencyLabels[urgency]}</span>;
}
