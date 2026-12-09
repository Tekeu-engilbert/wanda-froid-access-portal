# Passage d’une intervention terminée au devis

## Règles de fonctionnement

- Le transfert est proposé uniquement aux rôles **admin** et **secrétaire**.
- L’intervention doit être au statut `terminee` et posséder un rapport au statut `valide`.
- L’action crée un **devis brouillon** en EUR, rattaché à la fois à l’intervention et au rapport source.
- La relation au rapport est unique : répéter l’action renvoie le devis existant au lieu d’en créer un second.
- Le contenu descriptif reprend la référence et la date du rapport, le constat, les travaux réalisés, les préconisations et la suite à prévoir.
- Aucun prix, quantité facturable, taux de TVA, référence de facture ou paiement n’est généré.
- L’import des pièces utilisées dans le devis refuse désormais les pièces sans prix de vente renseigné au catalogue ; elles ne sont jamais importées silencieusement à 0 €.
- Le devis reste à compléter et à vérifier par l’administration/le secrétariat avant tout envoi.
- La création d’un projet de facture reste soumise au circuit existant : devis accepté, lignes présentes, et absence de projet de facture antérieur.

## Sécurité

La fonction `public.create_quote_draft_from_validated_intervention_report(uuid)` est `SECURITY INVOKER`, vérifie le profil actif et les rôles autorisés, verrouille le rapport et l’intervention, et s’appuie sur les politiques RLS existantes pour créer le devis. Son exécution est accordée à `authenticated`, révoquée à `anon` et `PUBLIC`.

## Limites explicites

Ce transfert ne clôture pas la comptabilité, n’émet pas une facture définitive, n’envoie aucun document au client et ne met pas à jour le stock ou les coûts. Les prix catalogue et les taux de TVA doivent être contrôlés sur le devis avant émission.
