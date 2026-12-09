# Déploiement du formulaire public WANDA FROID

Le formulaire public est conçu pour déposer les demandes dans une table d'entrée isolée. Il ne crée pas directement de client, de devis, de facture ou d'intervention dans l'ERP.

## Fichiers concernés

- Migration de réception : `supabase/migrations/20261207143257_public_intake.sql`
- Migration des droits internes : `supabase/migrations/20261207143302_public_intake_staff_access.sql`
- Fonction : `supabase/functions/public-intake/index.ts`
- Configuration : `supabase/config.toml`

## Pré-requis de configuration

Configurer les secrets côté Supabase Edge Functions, jamais dans le navigateur :

- `SUPABASE_URL` : URL du projet.
- `SUPABASE_SERVICE_ROLE_KEY` : clé service_role du projet, strictement secrète.
- `PUBLIC_INTAKE_RATE_LIMIT_SALT` : valeur aléatoire longue, privée et stable, utilisée pour hacher l'adresse IP.
- `PUBLIC_SITE_ORIGINS` : liste exacte des origines autorisées, séparées par des virgules, par exemple `https://www.wandafroid.fr,https://wandafroid.fr`.

Ne jamais préfixer ces secrets par `VITE_` et ne jamais les placer dans le dépôt.

## Déploiement manuel à effectuer après validation

1. Vérifier le projet Supabase ciblé.
2. Appliquer les migrations après revue, dans l'ordre chronologique : socle de sécurité, réception publique, puis droits internes : `supabase db push`.
3. Définir les secrets avec l'outil Supabase : `supabase secrets set ...`.
4. Déployer : `supabase functions deploy public-intake`.
5. Tester les origines autorisées et refusées, les champs invalides, le honeypot, la limite de cinq tentatives par heure et l'insertion.
6. Vérifier dans Supabase que `anon` et `authenticated` n'ont aucun privilège sur les tables d'entrée et de limitation.
7. Seulement après ces contrôles, raccorder le formulaire de la page Contact à `/functions/v1/public-intake`.

## Garanties et limites actuelles

- L'endpoint n'accepte que POST et OPTIONS et refuse les origines non configurées.
- Le corps est limité à 16 Ko ; les champs sont normalisés et bornés.
- Un honeypot réduit les soumissions automatisées simples.
- Le contrôle de débit est atomique : cinq tentatives par adresse IP hachée sur une fenêtre d'une heure.
- Les tables sont protégées par RLS et ne disposent d'aucune politique d'accès pour les visiteurs ou les utilisateurs authentifiés. L'écriture passe par la fonction Edge.
- La clé service_role n'est utilisée que dans l'environnement serveur de la fonction.
- Les demandes restent en statut « nouvelle ». Aucun e-mail, SMS ou ticket ERP n'est généré automatiquement.
- La lecture interne et la mise à jour du seul statut sont réservées aux profils actifs portant le rôle `admin` ou `secretaire`. Aucun droit de création ou de suppression n'est accordé aux comptes internes par cette migration.
- Définir et publier une durée de conservation des demandes avant ouverture du formulaire ; prévoir une procédure de suppression/anonymisation et un accès limité aux données personnelles. La table privée de limitation ne conserve qu'une empreinte IP salée, mais sa purge périodique doit également être organisée.
- Le CORS n'est pas une authentification : les protections serveur et les privilèges SQL restent indispensables.
- La fonction n'est pas déployée par ce commit et la migration n'est pas appliquée à la base distante. La page Contact reste donc volontairement non connectée.

## État du déploiement de test — 7 décembre 2026

Le projet Supabase associé à `supabase/config.toml` est actuellement `teko-test` (`gfvsdjtnbupckfuxrozy`), et non un environnement de production confirmé.

- Les deux migrations `public_intake` et `public_intake_staff_access` ont été appliquées sur ce projet de test.
- La fonction Edge `public-intake` est déployée et active en version 2, avec `verify_jwt = false` ; elle effectue ses propres contrôles côté serveur.
- Contrôles SQL vérifiés : RLS activé sur les deux tables ; aucun privilège direct de lecture/écriture pour `anon` ; aucun accès direct à la table de limitation ; les comptes authentifiés ne peuvent modifier que la colonne `status`, sous réserve de la politique RLS admin/secrétaire.
- Le secret `PUBLIC_SITE_ORIGINS` et le sel `PUBLIC_INTAKE_RATE_LIMIT_SALT` ne sont pas configurés/vérifiables depuis les outils disponibles. La présence du secret serveur `SUPABASE_SERVICE_ROLE_KEY` n'a pas pu être vérifiée par un gestionnaire de secrets dans cette session.
- Le frontend affiche désormais le formulaire comme actif, sans dépendre de `VITE_PUBLIC_INTAKE_ENABLED`.
- Aucun test de bout en bout avec une origine publique réelle et une insertion réelle n'a encore été effectué.
- Aucun projet Supabase de production ni aucun déploiement frontend de production n'a été modifié.

Le formulaire est ouvert côté interface. Pour que les demandes soient effectivement enregistrées, configurer les secrets côté Supabase et renseigner les origines exactes du domaine réel. Tant que le serveur n'est pas correctement configuré, il peut refuser l'envoi ; l'interface ne confirme jamais une réception sans réponse positive du serveur. La durée de conservation et la procédure de suppression/anonymisation restent à formaliser.

## Durcissement supplémentaire du socle d'accès

Les migrations suivantes complètent la première version :
- Les fonctions réservées aux triggers sont déplacées dans le schéma `private` et leurs droits d'exécution directs sont retirés.
- Les helpers de rôle et de profil actif exécutés par les politiques RLS résident dans `private`. Les wrappers exposés dans `public` sont en `SECURITY INVOKER`.
- La table de limitation de débit est déplacée dans `private`.
- Les deux politiques UPDATE du profil sont regroupées en une seule politique.

## Parcours ERP à réaliser ensuite

Le secrétariat devra disposer d'une vue protégée pour qualifier les demandes, contacter le prospect puis convertir manuellement une demande en client, devis ou intervention. Les politiques RLS de cette future interface devront limiter l'accès aux rôles autorisés et être testées sur des comptes distincts.

## Activation du formulaire sur le site public

Le formulaire complet est intégré à la page Contact et couvre les demandes de devis, dépannage, installation, maintenance et autres demandes, pour les professionnels comme pour les particuliers. Il collecte le nom, le téléphone, l'e-mail facultatif, la ville, l'entreprise (si professionnel), l'équipement, le niveau d'urgence, le message et le consentement.

- Le formulaire et son bouton d'envoi sont actifs côté interface, sans variable `VITE_PUBLIC_INTAKE_ENABLED`.
- L'envoi est tenté vers la fonction Edge `public-intake`. Le message de succès n'est affiché qu'après confirmation positive du serveur ; en cas de refus ou d'indisponibilité, un message d'échec invite le visiteur à réessayer.
- Cette activation de l'interface ne vaut ni validation juridique ni preuve que le service serveur est prêt en production.
- Les pièces jointes ne sont pas encore acceptées par l'endpoint ; ne pas afficher de champ d'upload avant d'avoir défini un stockage privé, ses règles d'accès, ses limites et sa durée de conservation.
