# Audit fonctionnel des actions — Phase 1

Date : 7 décembre 2026  
Périmètre audité : interfaces réelles Clients, Sites, Équipements et Fluides frigorigènes.

> Cet audit couvre les composants de la Phase 1 reliés à Supabase. Il ne constitue pas encore un audit exhaustif de toutes les pages de l'application.

## Résultat par parcours

| Écran / action | Comportement attendu | État constaté |
|---|---|---|
| Liste clients — Nouveau client | Ouvrir/fermer le formulaire uniquement pour les rôles autorisés | Fonctionnel ; masqué pour les employés en lecture seule |
| Liste clients — Enregistrer | Valider les champs, créer le client dans Supabase, rafraîchir la liste | Fonctionnel |
| Liste clients — Annuler | Fermer le formulaire sans envoyer de requête | Fonctionnel |
| Liste clients — Recherche et filtre | Filtrer localement les résultats chargés | Fonctionnel |
| Liste clients — Filtre de statut | Afficher les clients actifs, archivés ou tous les statuts | Corrigé et couvert par tests unitaires |
| Liste clients — Réessayer | Relancer la requête en erreur | Fonctionnel |
| Fiche client — Retour | Revenir à la liste | Fonctionnel |
| Fiche client — Modifier / Enregistrer | Modifier les coordonnées et informations de facturation, puis rafraîchir la fiche et la liste | Fonctionnel |
| Fiche client — Archiver / Réactiver | Confirmation, mise à jour du statut, rafraîchissement des vues | Fonctionnel |
| Fiche client — Ajouter un site | Ouvrir/fermer le formulaire ; action désactivée si le client est archivé | Fonctionnel |
| Fiche client — Enregistrer le site | Créer le site lié au client, rafraîchir la liste | Fonctionnel |
| Site — Modifier / Enregistrer | Modifier coordonnées, contact, consignes d’accès et site de facturation ; écriture limitée au site du client | Fonctionnel |
| Site — Archiver / Réactiver | Confirmation, mise à jour du statut, rafraîchissement des sites | Fonctionnel |
| Fiche client — Annuler le site | Fermer le formulaire ; désactivé pendant l'enregistrement | Fonctionnel |
| Fiche client — Réessayer sites/équipements | Relancer la requête concernée | Fonctionnel |
| Liste équipements — Ajouter | Ouvrir/fermer le formulaire uniquement pour les rôles autorisés | Fonctionnel ; masqué pour les employés en lecture seule |
| Liste équipements — Enregistrer | Créer l'équipement, rafraîchir la liste | Fonctionnel |
| Liste équipements — Annuler | Fermer le formulaire | Fonctionnel |
| Liste équipements — Recherche | Filtrer par code, désignation, marque, modèle ou série | Fonctionnel |
| Liste équipements — Filtre d’état | Afficher tous les états, en service, à contrôler, hors service ou retirés | Fonctionnel |
| Liste équipements — Réessayer | Relancer la requête en erreur | Fonctionnel |
| Fiche équipement — Retour | Revenir à la liste | Fonctionnel |
| Fiche équipement — Imprimer la fiche | Ouvrir la boîte d’impression du navigateur avec une fiche technique mise en page et l’historique des fluides | Fonctionnel ; QR code non inclus |
| Fiche équipement — Modifier / Enregistrer | Modifier les caractéristiques et le statut ; rafraîchir fiche, liste et vues client | Fonctionnel |
| Fiche équipement — Réessayer fiche | Relancer le chargement de la fiche | Fonctionnel |
| Fiche équipement — Réessayer client/site | Relancer les recherches de libellés ; feedback ajouté | Corrigé |
| Fiche équipement — Ajouter une charge | Ouvrir/fermer le formulaire | Fonctionnel |
| Fiche équipement — Enregistrer la charge | Insérer la charge ; CO₂e calculé en base ; rafraîchir l'historique | Fonctionnel |
| Fiche équipement — Corriger une charge | Modifier fluide, masse, PRG et date ; recalcul CO₂e en base ; actualiser l'historique | Fonctionnel |
| Fiche équipement — Annuler la charge | Fermer le formulaire ; désactivé pendant l'enregistrement | Fonctionnel |
| Fluides — Réessayer | Relancer la requête en erreur | Fonctionnel |

## Limites connues — actions non présentées comme opérationnelles

- Modification et archivage/réactivation des fiches client et site : livrés dans les interfaces réelles ; à compléter par des tests E2E avec des comptes réels.
- Modification de la fiche équipement : livrée ; l’état « retiré » sert à sortir un équipement du service sans suppression physique.
- Correction d'une charge de fluide : motif obligatoire, auteur, horodatage et valeurs avant/après sont consignés dans un journal privé append-only ; aucune suppression physique n'est proposée. La vérification réglementaire des données reste nécessaire.
- QR code imprimable et téléchargement : non livré ; la fiche technique est imprimable depuis le navigateur, mais elle ne contient pas encore de QR code.
- Parcours complet de connexion et contrôle des droits : non validé de bout en bout, car les comptes Auth de test et leurs associations client ne sont pas encore créés.
- Les données de démonstration restent locales à la maquette et ne doivent pas être confondues avec les données Supabase réelles.
- Le PRG/GWP est une valeur saisie par un utilisateur autorisé ; elle doit être vérifiée avec le référentiel réglementaire applicable.

## Autorisations d’interface

- Les commandes d’écriture du référentiel sont affichées uniquement aux comptes possédant au moins un rôle `admin`, `secretaire` ou `technicien`, conformément aux politiques RLS.
- Le rôle `employe` conserve la consultation des clients et équipements, sans commandes de création, modification, archivage ou correction de fluides.
- Un compte multi-rôles obtient les commandes si l’un de ses rôles attribués autorise l’écriture ; le rôle d’affichage courant ne réduit pas les droits réels.
- Les autorisations restent imposées par Supabase RLS : le masquage des boutons n’est qu’une cohérence d’interface.

## Contrôles techniques

- Les écritures passent par les mutations Supabase et affichent un état de chargement / succès / erreur.
- Les erreurs de lecture disposent d'une action de nouvelle tentative sur les vues auditées.
- Les relations client/site/équipement sont contraintes par la base : impossible de créer/réactiver un site sur un client archivé, ni de créer/rattacher un équipement à un client ou site archivé.
- L'historique des fluides est limité en lecture au personnel actif autorisé et au compte client rattaché à l'équipement ; les données des autres clients ne sont pas exposées.
- Les suppressions physiques ne sont pas proposées.
- CI : les commits de cette série doivent être confirmés par les workflows GitHub Actions avant de considérer la livraison validée.

## Suite prioritaire

1. Valider en E2E le journal de correction des charges avec des comptes Auth réels et des scénarios de refus.
2. Générer un QR code réel à partir de l'identifiant d'équipement et l'intégrer à la fiche imprimable.
3. Créer les comptes de test (admin, secrétaire, technicien, employé, client) et tester les autorisations en situation réelle.
4. Étendre le même audit action par action aux interventions, devis, factures, contrats, planning et portail client.
