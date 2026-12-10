# Logiciel de gestion métier — Froid & climatisation

Application web réutilisable de gestion opérationnelle pour les entreprises de froid et de climatisation. Chaque entreprise déploie sa propre instance, utilise son propre projet Supabase et configure son identité depuis l’espace administrateur. Interface en français, adaptée aux ordinateurs et téléphones.

## Architecture

- React, TypeScript et Vite.
- TanStack Router et React Query.
- Supabase Auth, PostgreSQL et Row Level Security (RLS).
- Edge Functions Supabase pour les opérations administratives et certains documents.
- Fuseau métier : configuré par entreprise dans `company_settings.timezone` (UTC par défaut sur une installation vierge).
- Dépôt : `Tekeu-engilbert/wanda-froid-access-portal`, branche `main`.

Le client Supabase est configuré par les variables de build `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`. Copier `.env.example` vers `.env.local` en développement, ou renseigner ces variables dans l'environnement de build/hébergement de chaque installation. Chaque entreprise doit utiliser son propre projet Supabase. La clé publishable peut être présente dans le navigateur ; **ne jamais intégrer une clé `service_role`, une clé secrète ou un mot de passe dans le code client**.

## Première installation et premier administrateur

Pour une nouvelle entreprise, suivre cet ordre sur son propre projet Supabase :

1. Créer un projet Supabase neuf et conserver son identifiant de projet.
2. Récupérer l'URL du projet et sa clé publishable dans les paramètres API.
3. Dans une copie du dépôt, renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` dans l'environnement de build de l'hébergement.
4. Depuis un terminal avec la Supabase CLI installée, lier le dépôt au nouveau projet puis appliquer les migrations versionnées :

```bash
supabase login
supabase link --project-ref VOTRE_PROJECT_REF
supabase db push
```

Le champ `project_id` de `supabase/config.toml` est un identifiant local générique pour le projet de développement. La cible distante réelle est celle que vous avez liée avec `supabase link --project-ref` ; ne remplacez pas ce champ par l'identifiant d'une autre entreprise.

5. Déployer les fonctions serveur nécessaires :

```bash
supabase functions deploy public-intake
supabase functions deploy admin-user-management
supabase functions deploy export-intervention-report
supabase functions deploy export-commercial-document
supabase functions deploy send-notification-emails
```

6. Créer le premier compte dans Supabase Dashboard → Authentication → Users (adresse e-mail et mot de passe temporaire, ou invitation si l'envoi d'e-mails est configuré).
7. Ouvrir le fichier `supabase/bootstrap/first-admin.sql`, remplacer `admin@example.com` par l'adresse exacte du compte créé, puis exécuter ce script une seule fois dans le SQL Editor du même projet. Il active le profil et attribue le rôle `admin`. Il ne crée aucun mot de passe et n'expose aucun secret.
8. Se connecter à `/connexion`, puis compléter les paramètres de l'entreprise dans l'espace administrateur.
9. Dans Supabase → Authentication → URL Configuration, définir la Site URL sur le domaine HTTPS de l'entreprise et autoriser les URL de redirection réellement utilisées par l'application, notamment la réinitialisation du mot de passe.
10. Configurer un SMTP d'entreprise dans Supabase Authentication pour la livraison des invitations et des e-mails de récupération, puis tester ces deux parcours. L'application ne propose pas d'inscription publique ; vérifier également le réglage des inscriptions Auth et tester les invitations administrateur avant toute restriction.
11. Définir les secrets de la fonction publique comme décrit ci-dessous, puis tester un envoi réel.
12. Construire et publier l'application sur l'hébergement choisi. Vérifier que les variables `VITE_*` correspondent bien au projet Supabase de cette entreprise.

**Important :** le script de premier administrateur ne doit être exécuté que sur une base neuve et uniquement pour le compte du propriétaire/administrateur initial. Ne pas l'utiliser pour attribuer des rôles sur le projet de production d'une autre entreprise. Chaque entreprise doit garder son propre projet Supabase.

## Configuration obligatoire des demandes publiques

Sur chaque nouvelle installation, les Edge Functions doivent recevoir leurs propres secrets Supabase. La fonction `public-intake` refuse les demandes si les secrets suivants sont absents :

- `PUBLIC_SITE_ORIGINS` : liste des origines exactes autorisées, séparées par des virgules (ex. `https://www.exemple.fr,https://exemple.fr`). Ne pas ajouter de chemin ni de barre oblique finale.
- `PUBLIC_INTAKE_RATE_LIMIT_SALT` : secret aléatoire long et unique à cette installation, utilisé pour hacher l'adresse IP dans le mécanisme anti-abus. Ne pas le réutiliser entre entreprises.

Exemple de configuration depuis un terminal connecté au bon projet Supabase :

```bash
supabase secrets set PUBLIC_SITE_ORIGINS="https://www.exemple.fr,https://exemple.fr" PUBLIC_INTAKE_RATE_LIMIT_SALT="<secret-aleatoire-long-et-unique>"
```

Remplacer les domaines par ceux réellement utilisés et générer le secret hors du dépôt. Ne jamais placer ces valeurs dans une variable `VITE_*`, dans le navigateur ou dans Git. Les variables système `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` restent gérées côté serveur par Supabase Edge Functions. Après configuration, tester un envoi réel et vérifier la réception de la demande dans l'ERP.

Pour l'envoi des notifications applicatives, configurer également les secrets `RESEND_API_KEY` et `EMAIL_FROM` dans Supabase. Cette fonction d'envoi est distincte du SMTP Auth utilisé pour les invitations et les réinitialisations de mot de passe.

```bash
supabase secrets set RESEND_API_KEY="VOTRE_CLE_RESEND" EMAIL_FROM="Nom de l'entreprise <no-reply@votre-domaine.fr>"
```

Le domaine expéditeur doit être vérifié auprès du fournisseur d'e-mail.

## Accès et rôles

L'accès privé nécessite une session Supabase Auth, un profil actif et au moins un rôle réellement attribué dans `public.user_roles`.

Rôles applicatifs :
- `admin` : administration et gestion complète autorisée.
- `secretaire` : gestion commerciale et administrative selon les permissions.
- `technicien` : interventions affectées, rapports et fonctions terrain autorisées.
- `employe` : consultation des informations opérationnelles autorisées.
- `client` : portail client lié à un dossier client.

Les comptes multi-rôles peuvent choisir uniquement parmi leurs rôles attribués. Les permissions sont vérifiées par les contrôles de l'application et par les politiques RLS de PostgreSQL.

**Le mode de connexion de démonstration et ses identifiants fictifs ont été supprimés.** Ne pas les réintroduire dans le parcours normal de connexion.

## Modules connectés

Les pages privées suivantes utilisent les modules métier raccordés au backend partagé :
- Tableau de bord.
- Clients et sites.
- Équipements et historique des fluides.
- Planning, horaires de travail et absences des techniciens.
- Interventions et rapports terrain.
- Contrats et visites d'entretien.
- Devis, lignes, catalogue de prestations, décisions client et suivi commercial.
- Catalogue de prestations.
- Gestion des pièces, stocks et consommations d'intervention.
- Données de coûts des techniciens et rentabilité.
- Gestion des utilisateurs et des rôles.
- Profil personnel du technicien (prénom, nom et téléphone, limité à son propre compte).
- Registre central des communications et envois consignés sur les devis (consultation secrétariat).
- Paramètres administrateur : identité, adresse, données juridiques et fiscales, coordonnées, coordonnées bancaires, conditions de paiement, fuseau horaire et devise (modification réservée aux administrateurs actifs ; les informations fiscales non confirmées ne permettent pas l’émission fiscale).
- Demandes publiques et demandes du portail client.
- Projets de factures issus des devis acceptés.

Les rubriques qui ne sont pas encore entièrement raccordées doivent rester signalées comme indisponibles ; elles ne doivent pas afficher ni enregistrer de fausses données métier.

Le site vitrine comprend dix pages éditables depuis l'administration : accueil, services, professionnels, particuliers, réalisations, conseils, à propos, contact, mentions légales et confidentialité. Les titres, textes principaux, navigation, visibilité, ordre, champs SEO et sections (titres, paragraphes, listes, encadrés, images HTTPS) sont enregistrés dans `public.public_site_pages`. Les informations publiques de l'entreprise sont lues via une RPC qui ne renvoie pas les données bancaires ou les paramètres fiscaux internes.

## Limites fonctionnelles à connaître

- **Facturation :** le module crée des projets de factures au statut `brouillon`. L'émission fiscale définitive et l'enregistrement des paiements ne sont pas activés.
- **Informations légales :** l'adresse officielle, la forme juridique, le capital le cas échéant, le régime de TVA et les mentions légales complètes doivent être confirmés avant l'émission fiscale.
- **Envoi des devis :** l'application prépare le document et l'e-mail ; l'envoi réel est manuel. La confirmation dans le journal ne doit être effectuée qu'après l'envoi effectif et la pièce jointe du PDF.
- **Paiements :** ne pas présenter un projet de facture comme une facture émise ou comme un paiement encaissé.
- **Notifications automatiques :** ne pas annoncer un envoi automatique tant qu'un service d'envoi réel et sa configuration n'ont pas été mis en place et testés.
- **Paramètres de l'entreprise :** l'administrateur peut modifier l'identité, les coordonnées et les paramètres régionaux de l'installation. Les informations fiscales non confirmées ne permettent pas l'émission fiscale définitive.

Les valeurs propres à l'entreprise sont stockées dans `public.company_settings` et chargées par l'espace administrateur. `src/lib/company.ts` ne doit contenir aucune identité d'entreprise : il ne conserve que des valeurs neutres de compatibilité. Les données d’une installation restent dans sa propre base et ne doivent jamais être copiées automatiquement dans une autre instance.

## Développement local

Prérequis : Bun et Deno.

```bash
bun install --frozen-lockfile
bun run dev
```

Contrôles disponibles :

```bash
bun run lint:ci
bun run test
bun run build
deno check --no-lock --node-modules-dir=none \
  supabase/functions/public-intake/index.ts \
  supabase/functions/admin-user-management/index.ts \
  supabase/functions/export-intervention-report/index.ts \
  supabase/functions/export-commercial-document/index.ts
```

## Intégration continue

Le workflow `.github/workflows/validate.yml` exécute :
1. Vérification des Edge Functions.
2. ESLint.
3. Tests unitaires.
4. Compilation de l'application.
5. Tests navigateur Playwright.
6. Contrôle des 170 migrations SQL (noms, versions uniques et ordre chronologique) avec `scripts/check-migrations.mjs`.
7. Garde-fou de présence des opérations principales de 11 modules métier avec `scripts/check-business-workflows.mjs`.

Les tests navigateur multi-rôles interceptent les appels Supabase avec des réponses contrôlées et s'exécutent sur le serveur Vite de test après compilation. Ils couvrent 61 scénarios : redirections, permissions, cinq espaces de rôles simulés, huit rubriques client, accès aux devis/factures par la secrétaire, refus d'accès du technicien, redirections des documents et anciens liens terrain, absence de l'ancien accès démo et rendu mobile des dix pages publiques. Ils ne remplacent pas les essais d'écriture avec une vraie session Auth sur le projet Supabase. Le contrôle des modules métier est statique : il vérifie que les formulaires et appels de création/modification attendus existent dans le code, pas qu'ils fonctionnent contre une base réelle. Le test navigateur ne remplace pas un test sur l'hébergement final ni avec des comptes Supabase réels.

Un contrôle transactionnel RLS (insert/update, puis rollback) a aussi été réalisé directement sur le projet pour les opérations Client, Site et Équipement.

## Base de données et migrations

Les migrations versionnées sont dans `supabase/migrations/`. Leurs préfixes de version sont synchronisés avec l'historique de migrations du projet Supabase lors du dernier audit.

Avant toute migration :
- vérifier la version déjà appliquée dans Supabase ;
- examiner les politiques RLS et les droits de colonnes concernés ;
- utiliser des privilèges minimaux ;
- ajouter le fichier SQL correspondant dans le dépôt ;
- vérifier le résultat avec une requête de contrôle et le workflow CI.

Ne pas réinitialiser le projet ni supprimer des données pour corriger une interface.

## Publication et validation de production

Le workflow GitHub actuel valide le code ; **il ne publie pas automatiquement l'application sur un hébergement de production**. Le dépôt est relié à Lovable pour la synchronisation du code. La publication effective doit être vérifiée dans l'environnement d'hébergement choisi.

Avant d'annoncer la mise en production :
- confirmer l'URL publiée et le commit effectivement déployé ;
- ouvrir une session avec le véritable compte administrateur ;
- tester les créations et modifications avec de vraies sessions et données ;
- vérifier les droits des rôles secrétaire, technicien, employé et client ;
- activer la protection Supabase contre les mots de passe compromis ;
- contrôler les sauvegardes, la restauration et les paramètres de sécurité.

**État au 10 décembre 2026 :** l'identité de l'entreprise est désormais reprise depuis les paramètres dans la vitrine, la connexion, le menu ERP, le portail client et plusieurs exports/notifications. Les métadonnées SEO personnalisées (titre et description) sont chargées par les loaders de routes pour apparaître dans le rendu initial côté serveur ; les blocs éditoriaux détaillés du site sont encore hydratés côté navigateur. Le dernier pipeline complet `48537858301` est au vert : les 171 migrations ont été appliquées sur une base Supabase locale vierge et le schéma `public,private` a passé `supabase db lint` ; vérification des Edge Functions et de la configuration portable, ESLint, 65 tests unitaires, compilation et 61 scénarios Playwright multi-rôles avec scénarios mobile. Le projet Supabase `teko-test` conserve les données WANDA FROID et reste actif, mais il n'est pas synchronisé avec les dernières migrations de `main` : 171 migrations y sont enregistrées et aucune migration du dépôt n'est en attente. Les migrations `20261210120000` à `20261210170000` contiennent notamment les correctifs de palette neutre, calcul TTC, fuseau horaire, politiques RLS, statut de compte et assertions de sécurité ; elles ne doivent être appliquées à `teko-test` qu'après accord explicite. Une nouvelle installation applique déjà les 170 migrations. Cela ne signifie pas qu'une seconde installation indépendante a déjà été déployée ou testée. La mise en production reste à confirmer dans l'hébergement choisi, avec les vrais comptes, les secrets de la fonction publique, les obligations légales, les sauvegardes et les essais réels sur téléphone et ordinateur.
