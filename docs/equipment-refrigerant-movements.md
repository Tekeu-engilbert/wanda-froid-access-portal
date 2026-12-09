# Traçabilité des fluides frigorigènes depuis le rapport terrain

Le formulaire de rapport comporte maintenant un champ dédié au code du fluide frigorigène (ex. R-410A), en plus des quantités ajoutées et récupérées.

À la soumission et à la validation, la base impose :
- un code de fluide lorsque l'une des quantités est supérieure à zéro ;
- un équipement lié à l'intervention ;
- des quantités positives ou nulles (contrôles déjà présents sur la table du rapport).

Lorsqu'un rapport passe à l'état **validé**, un mouvement est inscrit dans `equipment_refrigerant_movements`, avec l'équipement, le rapport, l'intervention, le code du fluide, les kilogrammes ajoutés/récupérés, la date de visite et le validateur. La contrainte unique sur `report_id` empêche les doublons.

Cette écriture est un journal de mouvements GMAO : elle ne modifie pas automatiquement la charge installée de l'équipement. Un mouvement de fluide ajouté/récupéré ne suffit pas à déduire la charge finale réelle sans relevé technique complémentaire. Le stock de fluides et la facturation ne sont pas modifiés par cette opération.
