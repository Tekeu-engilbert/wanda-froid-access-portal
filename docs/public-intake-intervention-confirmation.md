# Confirmation définitive des interventions issues du site public

Date : 9 décembre 2026

## Parcours opérationnel

Depuis la boîte de réception des demandes publiques, un administrateur ou un secrétaire peut :
1. qualifier la demande ;
2. rattacher un client, un site et éventuellement un équipement ERP ;
3. préparer un brouillon d'intervention ;
4. choisir un technicien, une date et une plage horaire ;
5. consulter la prévisualisation des disponibilités ;
6. confirmer la planification.

La confirmation crée une ligne dans `public.interventions`, affecte le technicien, rattache l'intervention au brouillon et inscrit son identifiant dans le workflow de la demande. Le numéro de référence est généré par le déclencheur existant des interventions. Les événements sont inscrits dans l'historique des interventions et dans l'historique du workflow de la demande publique.

## Vérifications refaites au moment de confirmer

La RPC `confirm_public_intake_intervention_draft` ne fait pas confiance à la prévisualisation précédente. Elle revérifie côté serveur :
- profil actif et rôle administrateur/secrétaire ;
- brouillon toujours en attente et workflow toujours cohérent ;
- demande non classée sans suite ;
- client et site actifs et correctement liés ;
- équipement non retiré et rattaché au bon client/site ;
- technicien actif avec rôle technicien ;
- absence, horaires, pauses et chevauchements d'interventions ;
- début du rendez-vous dans le futur et plage horaire valide en `Europe/Paris`.

Le déclencheur métier existant de `public.interventions` refait les contrôles d'horaires, d'absence, de collision technicien et de collision équipement au moment de l'insertion. La confirmation et les mises à jour du brouillon/workflow s'effectuent dans une seule transaction : si une vérification échoue, aucune intervention partielle n'est conservée.

## Idempotence et audit

Le brouillon et le workflow sont verrouillés pendant la confirmation. Une seconde demande de confirmation renvoie l'intervention déjà créée au lieu d'en créer une deuxième. Le brouillon passe de `brouillon` à `planifiee` et garde l'identifiant de l'intervention. Le workflow conserve également `created_intervention_id`.

## Sécurité

- RPC en `SECURITY INVOKER`, `search_path` fixé.
- Exécution directe refusée à `anon`, accordée à `authenticated`.
- Contrôle explicite du rôle et du profil actif dans la RPC.
- Droit INSERT accordé à `authenticated` uniquement sur les colonnes métier nécessaires ; la politique RLS `interventions_insert_staff` reste appliquée.
- Droit UPDATE limité aux colonnes `created_intervention_id` et `updated_at` du workflow ; la politique RLS existante reste appliquée.
- Les droits de lecture et les autres droits de modification ne sont pas élargis.

## Migration

`20261209163000_confirm_public_intake_intervention_draft.sql`

La migration ajoute le lien unique du brouillon vers l'intervention, autorise le statut `planifiee` et installe la RPC de confirmation.

## Limite de recette

Les vérifications de structure et de permissions ont été faites sur le projet Supabase `teko-test`. Un test E2E avec une demande réelle de test, un compte administrateur/secrétaire et un technicien configuré reste nécessaire pour valider le parcours complet dans le navigateur. Aucune intervention réelle n'a été créée pendant cette opération.

## Suivi de l'intervention dans la boîte de réception

Après actualisation de la boîte de réception, l'interface charge les interventions créées à partir des identifiants conservés dans les workflows. Pour chaque demande planifiée, elle affiche la référence, l'intitulé, le statut, les horaires en fuseau `Europe/Paris` et le technicien affecté lorsque son profil actif est disponible. Si les détails de l'intervention ne sont pas lisibles, l'interface conserve l'information de rattachement sans afficher de données inventées.

Aucune notification client ou technicien n'est envoyée par cette fonctionnalité. L'envoi reste une étape séparée qui nécessitera des modèles validés, des coordonnées vérifiées, un historique des envois et une gestion des échecs.
