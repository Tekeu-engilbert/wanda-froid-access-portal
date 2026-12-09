# Coûts opérationnels et rentabilité des interventions

## Données sources déjà en place

- `technician_cost_rates` et `technician_cost_rate_history` : coût horaire interne HT en EUR, historisé par date d’effet.
- `technician_overtime_premium_history` : majoration interne datée, sans taux par défaut.
- `intervention_reports` : temps de présence, pauses, travail net, heures supplémentaires déclarées et temps facturable des rapports validés.
- `intervention_part_usages` : pièces réellement consommées, coût d’achat HT figé au moment de la consommation et mouvements de stock associés.
- `intervention_operational_costs` : minutes de déplacement, coût direct de déplacement HT, autres frais HT et note interne.

## Calculs

- Coût de main-d’œuvre : durée réelle nette des pauses × coût horaire applicable à la date de visite.
- Majoration interne : heures supplémentaires déclarées × coût horaire applicable × pourcentage de majoration daté.
- Coût pièces : somme des consommations actives au coût d’achat HT historisé sur chaque consommation.
- Frais directs : déplacement HT + autres frais HT saisis manuellement.
- Contribution opérationnelle : devis acceptés en EUR liés à l’intervention − coûts opérationnels enregistrés.
- Marge prévisionnelle : montant HT du devis accepté − coût d’achat HT figé sur les lignes du devis.

Ces indicateurs ne sont pas un bénéfice net : les charges fixes et frais généraux ne sont pas inclus. Les coûts internes ne constituent pas un calcul de paie légal. Les devis acceptés servent de base commerciale ; les factures émises et les paiements encaissés ne sont pas assimilés à du chiffre d’affaires encaissé.

## Qualité et exhaustivité des données

Les coûts incomplets restent signalés comme tels : coût horaire manquant, majoration non configurée, rapport incomplet, devis sans ligne ou ligne sans snapshot de coût. Aucun taux ou coût manquant n’est remplacé par une estimation arbitraire.

Les écrans de paramétrage et de rentabilité chargent désormais les résultats par pages successives de 500 lignes. Cela évite la limite silencieuse des 100 premières interventions dans les paramètres et la limite par défaut d’une seule page de résultats dans les analyses.

## Accès

Les coûts horaires, historiques, majorations et frais directs sont réservés à l’administration et au secrétariat selon les politiques RLS existantes. Les consommations de pièces restent consultables par les personnels autorisés selon l’affectation de l’intervention.
