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
- Les vérifications de sécurité et de performance Supabase n'ont signalé aucun avertissement au moment du contrôle.

## Ce qui n'est pas encore activé

- Interface React réelle de liste, création et détail.
- Contrôle des conflits de planning (chevauchement technicien/équipement).
- Tests E2E sous identités réelles : la base de test ne contient actuellement aucun profil utilisateur.
- Notifications, rapports terrain, pièces jointes et génération de documents.
- Vue client expurgée des notes internes.

Le workflow réel reste donc désactivé dans `isRealWorkflowEnabled` pour Interventions. Ne pas l'activer avant l'interface, les tests de rôle et les contrôles de conflits.
