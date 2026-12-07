# Phase 2 — Socle du module Interventions

## État

Le schéma est appliqué sur le projet Supabase de test `teko-test`. Les fichiers de référence sont :
- `supabase/migrations/20261207174814_phase2_interventions_core.sql`
- `supabase/migrations/20261207175200_phase2_interventions_security_hardening.sql`

Les types TypeScript Supabase ont été régénérés depuis le schéma du projet et synchronisés dans `src/integrations/supabase/types.ts`.

## Modèle de données

### `public.interventions`
- Référence unique générée par une séquence.
- Client et site obligatoires ; équipement facultatif.
- Client/site/équipement liés par des clés étrangères, dont des clés composites qui garantissent la cohérence client-site et client-équipement.
- Titre, description, type, urgence, statut et créneau.
- Technicien affecté, créateur, dates de début/fin et notes internes.
- Vérification serveur de l'ordre chronologique.
- Vérification du statut actif du client et du site à la création.
- Vérification que l'équipement appartient au client/site et n'est pas retiré.
- Vérification que le technicien affecté possède un profil actif et le rôle technicien.
- Détection des chevauchements de créneaux pour un même technicien ou équipement, avec verrous transactionnels consultatifs pour éviter les doubles réservations concurrentes.
- Les créneaux utilisent des intervalles semi-ouverts : une intervention qui finit à 10 h et une autre qui commence à 10 h ne se chevauchent pas.

### `public.intervention_events`
Journal append-only par déclencheur : création, modification, changement de statut et affectation. Les utilisateurs authentifiés peuvent lire les événements autorisés, mais ne peuvent ni insérer, ni modifier, ni supprimer directement des événements.

## Accès et garde-fous

- RLS activé sur les deux tables.
- Aucun accès anonyme.
- Lecture des interventions réservée aux profils actifs du personnel ; un technicien ne lit que les interventions qui lui sont affectées.
- Les comptes clients ne lisent pas encore cette table : elle contient des notes internes. Un futur espace client devra utiliser une vue ou une API ne révélant que les champs autorisés.
- Création : administrateur, secrétaire, ou technicien créant sa propre intervention affectée.
- Modification : administrateur, secrétaire, ou technicien affecté.
- Pas de suppression physique.
- Modification des champs métier, du créneau, de l'urgence et des notes réservée à l'administrateur/secrétaire dans l'interface actuelle.
- La référence, l'identifiant, le créateur et les liens client/site/équipement sont immuables après création.
- Les colonnes d'insertion et de mise à jour sont accordées individuellement : le client API ne peut pas forger la référence ni le créateur.
- Transitions autorisées :
  - planifiée → confirmée / annulée
  - confirmée → en route / en cours / annulée
  - en route → en cours / annulée
  - en cours → en attente / terminée
  - en attente → en cours / annulée
  - terminée et annulée sont des états finaux.
- Confirmation/annulation réservées à l'administrateur/secrétaire.
- Départ, prise en charge, attente et clôture réservés à l'administrateur/secrétaire ou au technicien affecté.

## Contrôles effectués

- Tables et déclencheurs présents sur `teko-test`.
- Politiques RLS vérifiées.
- Contrôle des privilèges : accès anon refusé ; aucune suppression ; aucune insertion de référence/créateur ; aucun changement des liens client/site ; statut modifiable sous RLS.
- Les vérifications de sécurité et de performance Supabase n'ont signalé aucun avertissement au moment du contrôle. Le contrôle automatisé doit être répété après chaque migration.

## Ce qui n'est pas encore activé

- Interface React réelle de liste, création, détail, historique et modification du dossier/créneau.
- Tests E2E concurrents sous identités réelles pour valider les refus de chevauchement et les transitions.
- Tests E2E sous identités réelles : la base de test ne contient actuellement aucun profil utilisateur.
- Notifications, rapports terrain, pièces jointes et génération de documents.
- Vue client expurgée des notes internes.

Le workflow réel reste donc désactivé dans `isRealWorkflowEnabled` pour Interventions. Ne pas l'activer avant l'interface, les tests de rôle et les contrôles de conflits.


## Réservation et modification du planning

La base refuse désormais une réservation si le technicien ou l'équipement possède déjà une intervention non terminée/non annulée sur une partie du même créneau. Les contrôles sont côté base, pas seulement dans le formulaire ; les verrous transactionnels réduisent les risques de doubles réservations lors de créations simultanées.

L'interface détail permet à l'administrateur et au secrétaire de modifier l'objet, la description, l'urgence, le créneau et les notes internes. Une collision est refusée par PostgreSQL et affichée via le message d'erreur.

Limite actuelle : l'affectation d'un autre technicien n'est pas encore proposée dans le formulaire de modification. Elle sera ajoutée avec l'écran de planning et ses contrôles de disponibilité.


## Planning connecté

Le planning des comptes réels utilise les mêmes lignes `public.interventions` que la liste et les fiches :
- vues Jour, Semaine et Mois ;
- navigation période précédente/suivante et retour à aujourd'hui ;
- filtre par technicien ;
- liens vers la fiche réelle de chaque intervention ;
- affichage des clients, sites, créneaux, statuts et techniciens ;
- calendrier vide explicite et possibilité de relancer le chargement en cas d'erreur.

Le formulaire de création reste centralisé dans le module Interventions pour éviter deux chemins de saisie concurrents. Les cartes du calendrier sont des liens vers le dossier, pas des boutons fictifs. Les données de démonstration restent exclusivement dans le mode démo.

Le rôle Employé peut lire les noms des techniciens actifs nécessaires au calendrier via l'annuaire minimal ; les profils complets ne sont pas exposés par cette fonction.
