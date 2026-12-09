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

Les tests navigateur multi-rôles interceptent les appels Supabase avec des réponses contrôlées. Ils valident les redirections, les permissions et l'absence de l'ancien accès démo ; **ils ne remplacent pas les essais d'écriture avec une vraie session Auth sur le projet Supabase**.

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

**État au 8 décembre 2026 :** la connexion fictive a été supprimée, les principaux écrans de démonstration ont été remplacés ou redirigés, les tests automatisés passent, et des opérations d'écriture contrôlées ont réussi sous RLS. La validation complète avec les vrais comptes dans le navigateur et la confirmation du déploiement public restent nécessaires.
