# Prévisualisation de planification des demandes entrantes

Date : 9 décembre 2026

## Parcours

Depuis une demande publique qualifiée et liée à un client et à un site ERP, l'administrateur ou le secrétaire peut préparer un brouillon d'intervention. L'écran permet ensuite de sélectionner un technicien actif, une date et des heures locales.

Le bouton **Vérifier la disponibilité** appelle le contrôle serveur. Celui-ci vérifie le profil actif et le rôle du personnel, l'existence du brouillon encore au statut `brouillon`, puis délègue à `check_technician_assignment_availability` pour contrôler les horaires habituels, les pauses, les absences, les interventions qui se chevauchent et l'activité du technicien.

## Fuseau horaire

La date et les heures saisies sont interprétées côté PostgreSQL dans le fuseau `Europe/Paris`. Cela évite de supposer un décalage fixe UTC+1 et respecte les changements d'heure saisonniers.

## Limite volontaire

Il s'agit uniquement d'une prévisualisation. Même si le serveur retourne `available: true`, aucun créneau n'est réservé, aucune intervention réelle n'est créée et aucune notification n'est envoyée. Une action de confirmation distincte devra refaire le contrôle au moment de l'affectation et enregistrer l'intervention de façon atomique.

## Sécurité et migrations

- `20261209160000_public_intake_draft_assignment_preview.sql`
- `20261209161500_remove_obsolete_draft_assignment_preview_overload.sql`

La RPC est `SECURITY INVOKER`, exige un profil actif admin/secrétaire, refuse `anon` et n'expose pas le brouillon aux profils non habilités. L'ancienne surcharge utilisant des horodatages directement fournis par le navigateur a été supprimée ; seule l'entrée date/heure locale interprétée en `Europe/Paris` est conservée.
