# Phase 1 — Référentiel métier WANDA FROID

État au 7 décembre 2026 — environnement Supabase de test `teko-test` (`gfvsdjtnbupckfuxrozy`).

## Réalisé

Tables créées et reliées :

- `public.clients` : particuliers et professionnels, coordonnées, informations de facturation, état actif/archivé.
- `public.client_sites` : lieux d'installation et d'intervention, rattachés à un client.
- `public.equipments` : parc matériel, code d'actif généré, caractéristiques et statut.
- `public.equipment_fluids` : fluides, charge, PRG/GWP et tonnes équivalent CO₂ calculées par colonne générée.
- `public.profiles.client_id` : futur rattachement d'un compte Auth à une fiche client.

Contraintes d'intégrité :

- Une fiche client ne peut pas être supprimée physiquement depuis l'API ; elle est archivée.
- Un site est rattaché à un client.
- Une machine ne peut pas pointer vers un site appartenant à un autre client (clé étrangère composite).
- Les identifiants d'actifs sont générés par la base.
- Les relations structurantes (`client_id`, `equipment_id`, `asset_code`, etc.) ne sont pas modifiables par les opérations UPDATE de l'API.
- Les tonnes équivalent CO₂ sont calculées dans PostgreSQL à partir de la charge et du PRG saisis.

Sécurité :

- RLS activée sur les quatre tables.
- Personnel actif : lecture du référentiel.
- Admin, secrétaire et technicien : création et mise à jour.
- Employé : lecture seule.
- Client : lecture uniquement des fiches/sites/équipements rattachés à `profiles.client_id`.
- Aucun accès `anon`.
- Pas de suppression physique accordée aux comptes authentifiés.

Interface connectée :

- Liste clients : lecture, recherche, filtre particulier/professionnel, création avec confirmation réelle du serveur.
- Fiche client : lecture de la fiche, création et consultation des sites, consultation des équipements rattachés.
- Liste équipements : lecture, recherche, création, choix du client et du site.
- Fiche équipement : lecture, consultation et ajout de charges de fluides ; calcul CO₂e renvoyé par la base.
- Mode Démonstration conservé séparément avec ses données fictives.
- Les routes réelles Clients et Équipements sont autorisées pour les comptes qui disposent du rôle correspondant.

## Contrôles techniques

- Migration Phase 1 appliquée à `teko-test`.
- Migration d'optimisation RLS et index appliquée.
- Migration de protection des colonnes de relation appliquée.
- RLS activée et politiques présentes sur les quatre tables.
- Supabase Security Advisor : aucun avertissement de sécurité nouveau ; seul le constat informatif sur la table privée de limitation de débit, volontairement inaccessible, subsiste.
- Supabase Performance Advisor : avertissements RLS initplan et politiques SELECT permissives multiples corrigés ; les index nouvellement créés apparaissent comme inutilisés tant que le jeu de données de test est vide.
- GitHub Actions : les tests unitaires et le build du commit `1fa3ca26228a9cdbaff2363b9684e7f23c690eb8` sont réussis. Le contrôle de la mise à jour de restrictions de colonnes doit être confirmé sur son propre commit.

## Limites avant exploitation

- Le projet de test ne contient encore aucun compte Auth : aucune vérification de bout en bout avec un administrateur, technicien, secrétaire, employé ou client réel n'a été possible.
- Le rattachement `profiles.client_id` est en place, mais aucun compte client n'est encore associé.
- Le QR code imprimable réel n'est pas encore généré ; la fiche affiche le code d'actif.
- Les modifications de fiches clients/équipements, archivage, import/export et journalisation métier dédiée restent à compléter.
- Les PRG/GWP sont saisis par l'utilisateur habilité ; ils doivent être vérifiés avec le référentiel réglementaire applicable. Ne pas les considérer comme automatiquement certifiés.
- Les interventions, planning, devis, factures, contrats, pièces, signatures et notifications restent les prochaines phases.

## Prochaine étape

Phase 2 : interventions et planning partagés. Prévoir l'affectation technicien, les étapes horodatées, les pièces consommées, les photos, les signatures, la synchronisation terrain et la génération serveur du bon d'intervention. Aucun document commercial ou réglementaire ne doit être déclaré final tant que la numérotation et l'archivage immuable ne sont pas mis en place.
