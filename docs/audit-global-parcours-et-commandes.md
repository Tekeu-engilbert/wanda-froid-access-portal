# Audit global des parcours et commandes — WANDA FROID

Date : 7 décembre 2026  
Branche contrôlée : `main`  
Dépôt : `Tekeu-engilbert/wanda-froid-access-portal`

## Résultat de la vérification CI

Le workflow GitHub Actions du commit `c4eac2d5` (« fix(db): block equipment reactivation on archived links ») est terminé avec le résultat **success**. Le job `build` est réussi.

## Périmètre vérifié

Contrôle du routage et des commandes des composants :
- `AppSidebar`, `menus.ts`, `role-access.ts` et `app.tsx`
- `RealClientsList`, `RealClientDetail`
- `RealEquipmentsList`, `RealEquipmentDetail`
- `PublicIntakeInbox`
- les routes de tableau de bord, planning, interventions et aperçu de devis
- les pages de démonstration `WorkspacePage` et `ClientPortalPage`

Cet audit est une revue statique du code. Il ne remplace pas des tests navigateur avec comptes authentifiés.

## Commandes réelles reliées à Supabase

| Zone | Commandes contrôlées | Résultat |
|---|---|---|
| Clients | Création, recherche, filtres type/statut, ouverture fiche, modification, archivage/réactivation, annulation et nouvelle tentative | Reliées aux requêtes/mutations Supabase |
| Sites | Création, modification, archivage/réactivation, sélection site de facturation, annulation et nouvelle tentative | Reliées à Supabase et limitées au client parent |
| Équipements | Création, recherche, filtre d'état, ouverture fiche, modification, impression, nouvelle tentative | Reliées à Supabase ; impression via navigateur |
| Fluides | Ajout, correction avec motif, calcul CO₂e, rafraîchissement et nouvelle tentative | Reliés à Supabase ; correction auditée côté base |
| Demandes publiques | Actualisation, recherche, filtre, changement de statut, liens téléphone/e-mail | Lecture et changement de statut reliés à Supabase |

## Routage et permissions

- Les entrées de menu proviennent du catalogue central `pages` et les rôles utilisent des menus définis dans `menus.ts`.
- Les routes clients et équipements sont autorisées uniquement aux rôles affectés correspondants ; les permissions réelles restent imposées par Supabase RLS.
- Les pages métier non encore connectées sont bloquées pour les comptes réels par `isRealWorkflowEnabled` et affichent un avertissement au lieu de présenter les données locales comme des données partagées.
- Les comptes de démonstration conservent des parcours locaux explicitement signalés comme fictifs.
- Les pages du portail client, planning, interventions, devis, factures, contrats, utilisateurs, rentabilité, paramètres et envois ne doivent pas être considérées comme des modules métier partagés tant qu'elles ne sont pas raccordées à la base et testées.

## Points à ne pas confondre avec une fonctionnalité livrée

- Le bouton d'impression génère une fiche via la fenêtre d'impression du navigateur ; aucun QR code n'est encore intégré.
- La boîte de demandes entrantes permet de qualifier le statut ; elle ne convertit pas automatiquement une demande en client, devis ou intervention.
- Les pages de devis et factures en mode démonstration ne constituent pas des documents commerciaux définitifs.
- Le portail client de démonstration et ses préférences locales ne mettent pas à jour les données réelles du client.
- Aucun envoi réel d'e-mail, SMS ou WhatsApp n'est activé par les boutons de démonstration.

## Validations restantes

1. Créer les comptes de test Auth (administrateur, secrétaire, technicien, employé et client) et leur attribuer uniquement les rôles nécessaires.
2. Exécuter les scénarios E2E avec sessions réelles : accès autorisé/refusé, création, modification, archivage, correction de fluide et lecture isolée par client.
3. Activer le formulaire public uniquement après configuration des secrets, du domaine autorisé, de la politique de conservation et des tests de bout en bout.
4. Connecter ensuite les modules interventions, rapports terrain, planning, devis, factures, contrats et portail client avant d'y activer des actions réelles.

## Conclusion

Aucune commande vide ou handler manifestement vide n'a été relevé dans les composants réels examinés. Les actions des référentiels Phase 1 et de la boîte de demandes ont une logique backend identifiable. Les modules non connectés restent volontairement bloqués pour les comptes réels ; ils ne sont pas certifiés fonctionnels en production.
