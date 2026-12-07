# Phase 3 — Devis

## Fonctionnalités
- Création d’un devis lié à un client actif.
- Référence automatique DV-AAAA-XXXXXX.
- Objet, description, validité, devise, conditions de règlement et d’exécution.
- Lignes de prestations, pièces, main-d’œuvre, déplacement et autres frais.
- Quantité, unité, prix unitaire, remise ; total de ligne calculé en base.
- Statuts : brouillon, envoyé, accepté, refusé, expiré, annulé.
- Impression depuis la fiche.
- Après envoi, le contenu et les lignes sont verrouillés ; seule la décision de statut reste modifiable selon les transitions autorisées.

## Fiscalité
- Aucun taux n’est présumé ni appliqué par défaut.
- Les totaux affichés sont exclusivement hors taxes (HT).
- La base prévoit un taux de taxe nullable par ligne, mais l’interface ne l’expose pas tant que le régime fiscal applicable n’est pas configuré.
- Ce module ne produit pas de facture fiscale et ne confirme pas la conformité légale du document.

## Accès
- Lecture et gestion réservées aux profils actifs admin et secrétaire.
- RLS activée sur devis et lignes.
- Pas d’accès anon.
- Les clients et interventions associés doivent être cohérents ; le client doit être actif.

## Limites à compléter
- L’action « Marquer envoyé » met à jour le statut ; elle n’envoie pas encore d’e-mail ou de SMS.
- Pas de signature électronique ni acceptation autonome depuis le portail client.
- Les modèles de mentions légales, conditions générales, acompte et pénalités restent à définir.
- La devise est sélectionnable par devis ; la devise par défaut reste EUR, à confirmer avant usage commercial réel.
- Les factures restent une maquette et ne sont pas émises par ce module.

## Vérification
- Tables quotes et quote_items créées sur teko-test.
- RLS activée sur les deux tables.
- Triggers bloquent la modification du contenu après envoi et le déplacement des lignes.
- CI GitHub à vérifier sur le dernier commit.


## Liaison avec les rapports d’intervention — 7 décembre 2026
- Un devis associé à une intervention affiche désormais le rapport terrain validé de cette intervention : référence, date de visite, diagnostic, travaux, pièces utilisées, recommandations et suivi.
- Le rapport est présenté comme contexte opérationnel ; il ne crée pas automatiquement de lignes tarifaires ni de prix. Le chiffrage reste une action explicite de l’administration/secrétariat.
