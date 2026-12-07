# Base de données — suivi des performances

Projet de test Supabase : `teko-test`

## Index de clés étrangères ajoutés — 7 décembre 2026

L'analyse Supabase signalait sept clés étrangères sans index couvrant. Les index suivants ont été créés dans le projet de test et versionnés dans `supabase/migrations/20261207200511_add_missing_foreign_key_indexes.sql` :

- `private.equipment_fluid_change_log(actor_id)`
- `private.equipment_fluid_change_log(equipment_fluid_id)`
- `private.equipment_fluid_change_log(equipment_id)`
- `public.intervention_events(actor_id)`
- `public.interventions(created_by)`
- `public.interventions(equipment_id, client_id)`
- `public.interventions(site_id, client_id)`

Les index ne changent ni les données ni les règles d'accès ; ils facilitent les jointures et les vérifications référentielles.

## Alertes restant à suivre

- Supabase peut signaler comme « inutilisés » des index qui viennent d'être créés ou dont les tables n'ont pas encore de trafic réel. Ne pas supprimer ces index sans mesures sur une période d'utilisation représentative.
- Un avertissement de politiques permissives multiples subsiste sur `intervention_reports` pour UPDATE : les politiques distinctes de modification du brouillon et de validation par l'administration/secrétariat sont conservées pour leur séparation métier.
- Les tables du schéma privé `private.equipment_fluid_change_log` et `private.public_intake_rate_limits` ont RLS activée sans politique directe. C'est volontaire : l'accès est prévu par les fonctions contrôlées, pas par une lecture directe des utilisateurs via l'API.

## Contrôles

- Les sept alertes de clés étrangères non indexées ont disparu après ajout des index.
- Les contrôles de sécurité n'ont signalé aucune nouvelle exposition liée au stockage privé des pièces jointes.
- Les alertes restantes sont documentées ci-dessus et ne doivent pas être interprétées comme une absence générale de risque.
