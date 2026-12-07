# Phase 5 — Contrats d’entretien

## Périmètre livré

- Le mode réel de `/app/contrats` et `/app/contrats/$id` est connecté à Supabase ; le mode démonstration conserve ses données locales séparées.
- Création d’un contrat avec client actif, dates, fréquence (mensuelle, trimestrielle, semestrielle ou annuelle), montant annuel, prestations et équipements actifs du même client.
- Référence interne `CTR-AAAA-NNNNNN`.
- Fiche contrat avec coordonnées du client, équipements couverts et calendrier des visites.
- Génération idempotente des dates de visite selon la fréquence du contrat.
- Marquage d’une visite comme réalisée avec date de réalisation et compte rendu facultatif.

## Base de données — projet de test `teko-test`

Tables créées :
- `public.contracts`
- `public.contract_equipment`
- `public.contract_visits`

Sécurité :
- RLS activée sur les trois tables.
- Création et modification des contrats réservées aux profils actifs admin/secrétaire.
- Consultation autorisée au personnel concerné et au client lié à son profil.
- Les techniciens peuvent consulter les contrats et marquer une visite comme réalisée.
- Clés étrangères composites garantissant que les équipements couverts appartiennent au même client que le contrat.
- RPC `public.create_contract` en SECURITY INVOKER, qui vérifie les droits, le client actif et les équipements actifs.
- Aucun accès anonyme.

## Limites et prochaines étapes

- Les visites générées sont inscrites au calendrier des contrats ; leur conversion en interventions planifiées reste à relier au planning opérationnel.
- Les contrats ne sont pas encore signés électroniquement et aucun e-mail/SMS n’est envoyé.
- Les clauses, conditions de renouvellement, résiliation, indexation et documents PDF contractuels restent à finaliser.
- Le test de bout en bout avec un compte admin/secrétaire/technicien reste en attente de comptes de test authentifiés.
- Les informations juridiques de l’entreprise encore inconnues ne sont pas inventées et n’empêchent pas le fonctionnement interne des contrats.
- Migration SQL conservée dans le dépôt comme référence ; l’historique Supabase comporte un écart de suivi des migrations des phases 3/4. Ne pas lancer un déploiement CLI global avant réconciliation de cet historique.

## Vérifications

- Vérifié sur `teko-test` : 3 tables présentes, RLS active et 2 à 3 politiques par table.
- Vérifié : RPC `create_contract` présente et SECURITY INVOKER.
- Aucun contrat de démonstration n’est copié dans la base réelle.
