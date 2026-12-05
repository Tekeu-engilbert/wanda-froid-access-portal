import { Badge } from "@/components/ui/badge";

export function AccountBadge({ hasAccount }: { hasAccount: boolean }) {
  return hasAccount ? (
    <Badge className="border-transparent bg-accent/25 text-navy hover:bg-accent/25">Compte client</Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">Géré par l'entreprise</Badge>
  );
}
