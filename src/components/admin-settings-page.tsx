import { Link } from "@tanstack/react-router";
import { AlertCircle, Building2, CheckCircle2, Clock3, FileCheck2, Mail, ShieldCheck } from "lucide-react";
import { company } from "@/lib/company";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function Value({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-col gap-1 border-b py-2 last:border-0 sm:flex-row sm:items-center sm:justify-between">
    <span className="text-sm text-muted-foreground">{label}</span>
    <span className="break-all text-sm font-medium">{value || "À renseigner après confirmation"}</span>
  </div>;
}

export function AdminSettingsPage() {
  const missing = [
    ["Adresse officielle du siège", company.address],
    ["Ville et code postal", company.city],
    ["Téléphone de l’entreprise", company.phone],
    ["Adresse e-mail de l’entreprise", company.email],
    ["Forme juridique et mentions légales", company.legal],
    ["Informations d’immatriculation complémentaires", company.registrationNumber],
    ["Régime fiscal / TVA confirmé", company.taxConfigured ? company.taxRegime : ""],
    ["Coordonnées bancaires", company.iban && company.bic ? "Renseignées" : ""],
  ].filter(([, value]) => !value).map(([label]) => label);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="space-y-1">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Building2 className="h-4 w-4" />Administration</p>
        <h1 className="text-3xl font-bold text-navy">Paramètres de WANDA FROID</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">Synthèse des informations de l’entreprise et de l’état de configuration des principaux modules. Les données officielles non confirmées restent explicitement signalées.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-xs uppercase text-muted-foreground">Fuseau horaire</p><p className="mt-1 text-xl font-bold text-navy">Europe/Paris</p><p className="text-xs text-muted-foreground">France métropolitaine</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs uppercase text-muted-foreground">Devise de référence</p><p className="mt-1 text-xl font-bold text-navy">EUR (€)</p><p className="text-xs text-muted-foreground">Devise configurée</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs uppercase text-muted-foreground">Informations à confirmer</p><p className="mt-1 text-xl font-bold text-navy">{missing.length}</p><p className="text-xs text-muted-foreground">Éléments du dossier société</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Identité de l’entreprise</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          <Value label="Dénomination" value={company.name} />
          <Value label="Pays d’immatriculation" value={company.country} />
          <Value label="Activité (code NAF)" value={company.activityCode} />
          <Value label="SIREN" value={company.siren} />
          <Value label="SIRET" value={company.siret} />
          <Value label="TVA intracommunautaire communiquée" value={company.vatNumber} />
          <Value label="Adresse du siège" value={company.address} />
          <Value label="Forme juridique / capital / mentions complémentaires" value={company.legal} />
          <div className="pt-3 text-xs text-muted-foreground">Les numéros affichés sont ceux communiqués pour le dossier WANDA FROID. Cette page ne constitue pas une vérification auprès d’un registre officiel.</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Informations restant à confirmer</CardTitle>
          <Badge variant={missing.length ? "secondary" : "default"}>{missing.length ? "Dossier incomplet" : "Dossier renseigné"}</Badge>
        </CardHeader>
        <CardContent>
          {missing.length ? <ul className="space-y-2">{missing.map((label) => <li key={label} className="flex items-start gap-2 text-sm"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /><span>{label}</span></li>)}</ul> : <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-emerald-600" />Les informations requises ont été renseignées.</p>}
          <p className="mt-3 text-sm text-muted-foreground">Aucune adresse, forme juridique, condition de règlement ou donnée bancaire n’a été inventée pour compléter ce dossier.</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileCheck2 className="h-5 w-5" />Documents commerciaux</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2"><span className="text-sm">Devis commerciaux</span><Badge>Disponible</Badge></div>
            <div className="flex items-center justify-between gap-2"><span className="text-sm">Factures définitives</span><Badge variant="secondary">Désactivées</Badge></div>
            <p className="text-sm text-muted-foreground">La création de brouillons de facture est disponible. L’émission fiscale définitive reste verrouillée tant que les mentions légales et le régime de TVA ne sont pas confirmés.</p>
            <Button asChild variant="outline" className="w-full"><Link to="/app/documents/facture">Ouvrir les factures brouillon</Link></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5" />Communications clients</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2"><span className="text-sm">Journal des échanges</span><Badge>Disponible</Badge></div>
            <div className="flex items-center justify-between gap-2"><span className="text-sm">Envoi automatique d’e-mails</span><Badge variant="secondary">Non configuré</Badge></div>
            <p className="text-sm text-muted-foreground">Les e-mails sont préparés puis transmis depuis une messagerie externe. L’application conserve uniquement la trace des envois confirmés par un utilisateur.</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="h-4 w-4" />Horodatage métier : Europe/Paris</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" />Accès et responsabilités</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Les rôles et les autorisations sont pilotés par les attributions enregistrées dans Supabase et contrôlés par les politiques de sécurité de la base.</p>
          <p>La gestion des comptes et des rôles demeure réservée à l’administration. Les utilisateurs peuvent uniquement modifier les informations de profil qui leur sont ouvertes par leurs droits.</p>
        </CardContent>
      </Card>
    </div>
  );
}
