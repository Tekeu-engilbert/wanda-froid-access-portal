# Disponibilités techniciens — protections de cohérence

Date : 9 décembre 2026  
Branche : `main`

## Fonctionnement déjà en place

Le planning réel utilise les horaires hebdomadaires, les pauses, les absences et les interventions actives pour rechercher les créneaux disponibles. La création d'une intervention vérifie le créneau côté serveur. Les rôles administrateur et secrétaire gèrent les horaires et les absences ; un technicien consulte ses propres horaires.

La vérification couvre le fuseau `Europe/Paris`, les jours travaillés, les horaires d'ouverture, les pauses, les absences et les interventions qui se chevauchent. Une absence ne peut pas chevaucher une autre absence ni une intervention active.

## Protection ajoutée le 9 décembre

Migrations :
- `20261209153000_protect_booked_interventions_when_working_hours_change.sql`
- `20261209154500_protect_technician_schedule_row_identity.sql`

Le déclencheur `technician_working_hours_future_intervention_guard` contrôle toute insertion, modification ou suppression d'une ligne d'horaires :

- un jour ne peut pas devenir non travaillé si une intervention future active y est déjà planifiée ;
- les heures de début et de fin ne peuvent pas être réduites au point d'exclure une intervention existante ;
- une pause ne peut pas être déplacée sur une intervention déjà réservée ;
- une ligne d'horaires ne peut pas être supprimée lorsqu'une intervention future active dépend de ce jour ;
- les clés d'une ligne (technicien et jour de semaine) sont immuables lors d'une modification ;
- les interventions terminées, annulées ou dont la fin est passée ne bloquent pas la modification.

Le contrôle utilise le même verrou transactionnel par technicien que la planification des interventions et l'enregistrement des absences. Cela sérialise les opérations concurrentes qui touchent le même planning. La fonction de déclencheur est `SECURITY INVOKER`, son exécution directe est révoquée aux rôles applicatifs et son `search_path` est vide.

## Comportement attendu dans l'interface

Si une modification d'horaires rendrait une intervention future incohérente, Supabase refuse l'enregistrement et renvoie le motif avec la référence de l'intervention concernée. L'utilisateur doit d'abord déplacer, réaffecter ou annuler cette intervention selon les droits métier, puis enregistrer les nouveaux horaires.

## Vérifications effectuées

- Migrations appliquées au projet Supabase `teko-test`.
- Déclencheur présent sur `public.technician_working_hours`.
- Fonction vérifiée en `SECURITY INVOKER`.
- Aucun droit d'exécution direct accordé à `anon` ou `authenticated`.
- Les tables interventions, absences et horaires conservent leur RLS.

## Limite de recette

La vérification catalogue et sécurité ne remplace pas encore un scénario E2E connecté qui modifie réellement les horaires d'un technicien ayant une intervention future. Ce scénario reste à exécuter avec un compte administrateur ou secrétaire de test.
