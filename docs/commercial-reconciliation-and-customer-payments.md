# Rapprochement commercial et limites du suivi financier

## État réel du modèle de données

Le modèle de facturation client actuellement installé est volontairement limité aux projets internes :
- `invoices.status` est contraint à `brouillon` ;
- chaque projet référence un devis source via `source_quote_id`, avec unicité du lien ;
- les lignes sont stockées dans `invoice_items` et leur total HT est calculé par PostgreSQL ;
- l'interface affiche explicitement le caractère non fiscal du document et n'autorise pas son émission définitive.

L'audit du schéma public ne trouve pas de journal de règlements clients, de factures clients émises, ni de flux de notes de crédit/remboursements clients. Les tables de paiements et de remboursements existantes concernent les factures fournisseurs et ne doivent jamais être réutilisées pour enregistrer un encaissement client.

## Interface ajoutée

`CommercialReconciliationPanel` est intégré à la page Rentabilité. Il rapproche :
- chaque devis accepté non archivé ;
- le client et, si présent, l'intervention liée ;
- le projet de facture associé, actif ou archivé ;
- le total HT du devis et le total HT du projet, calculés à partir de leurs lignes.

Les projets sont présentés comme brouillons non fiscaux. Les devis et projets restent des indicateurs distincts : ils ne sont pas additionnés comme deux ventes. Les listes sont chargées par pages de 500 lignes afin d'éviter la limite de lignes de l'API.

## Indicateurs volontairement absents

Tant que le cycle de facturation client n'est pas légalement et techniquement activé, l'application ne doit pas afficher de chiffre d'affaires facturé, d'encaissements, de solde client ou d'impayés. Un échéancier de brouillon ne constitue pas une échéance fiscale et un statut de document ne constitue pas une preuve de règlement.

## Étapes préalables au vrai suivi des encaissements

1. Valider l'identité juridique, l'adresse du siège, le régime de TVA et les mentions obligatoires de WANDA FROID.
2. Définir le cycle de facture client émise : numérotation, date d'émission, gel des lignes, avoirs, archivage et journal d'audit.
3. Créer un registre séparé des règlements clients avec contrôles de rôle, RLS, idempotence et rapprochement des remboursements/avoirs.
4. Calculer les encaissements nets et soldes uniquement depuis les écritures validées, sans déduire un paiement d'un statut.
5. Rapprocher les factures émises et les coûts d'intervention pour afficher une marge facturée uniquement lorsque les données de coût sont complètes.

Aucune donnée financière existante n'a été modifiée par cette amélioration et aucun paiement fictif n'a été créé.
