# Sécurisation du rapport terrain

Le rapport terrain existant comprend déjà : date de visite, heures réelles, pauses, heures supplémentaires, temps facturable, diagnostic, travaux réalisés, mesures techniques, checklist par catégorie d'équipement, fluides ajoutés/récupérés, pièces utilisées, recommandations, observations client et pièces jointes privées (JPG/PNG/WebP/PDF, 8 Mo maximum).

## Cycle de traitement
1. Le technicien affecté crée et complète un brouillon.
2. Il soumet le rapport après saisie des heures, du constat et des travaux, et validation des contrôles obligatoires.
3. L'administrateur ou le secrétariat valide le rapport ou le retourne avec un motif de correction.
4. Le technicien corrige puis soumet à nouveau.
5. Un rapport validé est définitif et son PDF peut être exporté.

## Garde-fous base de données
La migration `20261209180000_guard_intervention_report_workflow.sql` ajoute un trigger BEFORE INSERT/UPDATE qui :
- vérifie le profil actif, le rôle et l'affectation réelle du technicien ;
- interdit au technicien de falsifier les métadonnées de validation et de modifier un rapport après soumission ;
- réserve la décision de validation/correction à l'administrateur ou au secrétariat ;
- empêche la validation de modifier le contenu du rapport ;
- vérifie côté serveur que les pauses, heures supplémentaires et minutes facturables restent compatibles avec la présence réelle ;
- conserve les triggers existants de préparation, horodatage et historique.

La fiche équipement n'est pas automatiquement modifiée à la seule saisie d'un rapport : les quantités de fluide restent des éléments déclarés dans le rapport tant qu'une opération GMAO dédiée et traçable n'a pas été effectuée. Le rapport n'est pas une preuve de signature électronique du représentant client.
