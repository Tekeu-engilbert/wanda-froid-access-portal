# Audit détaillé — Interventions, Planning, Rapports terrain et Devis

Date : 7 décembre 2026  
Branche : `main`  
Dépôt : `Tekeu-engilbert/wanda-froid-access-portal`

## Synthèse

**Aucun de ces quatre modules n'est actuellement un workflow métier partagé avec Supabase.** Les comptes réels sont protégés par le verrouillage central `isRealWorkflowEnabled`. Les parcours visibles en mode démonstration utilisent des collections locales et des données d'exemple.

La revue ci-dessous est une revue statique du code source. Elle ne constitue pas une recette navigateur ni une validation avec des comptes Auth réels.

| Module | État constaté | Données / actions |
|---|---|---|
| Interventions | Démonstration locale | Liste, filtres et création via le planning ; collection locale du navigateur |
| Planning | Démonstration locale | Vues jour/semaine/mois ; dates et techniciens codés en dur ; création locale |
| Rapports terrain | Démonstration locale | Brouillon/validation, mesures, photos en Data URL, impression navigateur ; aucune synchronisation |
| Devis | Aperçu statique | Numéro, date, client, adresse et lignes figés ; aucun formulaire ni cycle commercial |

## 1. Interventions

Fichiers contrôlés :
- `src/routes/app.interventions.index.tsx`
- `src/routes/app.interventions.$id.tsx`
- `src/lib/mock-interventions.ts`

### Actions existantes en démonstration

- Filtres par statut, technicien et urgence.
- Ouverture d'une fiche d'intervention.
- Accès à la création depuis le planning.
- Affichage de l'état du bon associé à l'intervention.

### Limites et anomalies

1. La liste et la fiche utilisent `useDemoCollection`, pas Supabase.
2. Les interventions d'exemple sont codées dans `mock-interventions.ts`.
3. La fiche d'intervention ne permet pas de modifier les informations de planification (client, site, équipement, technicien, créneau).
4. Le passage au statut « terminée » se produit à la validation du rapport, mais il n'existe pas encore de workflow métier serveur ni de journal d'événements.
5. Les filtres de techniciens reposent sur une liste statique.

### À réaliser avant activation réelle

- Tables métier interventions, affectations, statuts et historique.
- Références FK vers client, site, équipement et utilisateur/technicien.
- Règles RLS par rôle et périmètre client.
- Création, modification, réaffectation, annulation et transition de statut avec validations serveur.
- Historique horodaté des changements et notifications éventuelles.
- Tests de concurrence et d'accès multi-rôles.

## 2. Planning

Fichier contrôlé : `src/routes/app.planning.tsx`

### Actions existantes en démonstration

- Changement de vue Jour / Semaine / Mois.
- Ouverture du formulaire « Nouvelle intervention ».
- Sélection client, équipement facultatif, objet, date, heures, technicien, urgence et statut.
- Enregistrement local de l'intervention ; elle apparaît dans la liste locale et dans le planning du même navigateur.
- Fermeture et annulation du formulaire.

### Limites et anomalies

1. La création écrit dans `useDemoCollection`, pas dans la base partagée.
2. Les vues et libellés temporels sont figés sur décembre 2026 ; la vue mois construit explicitement les dates de décembre 2026.
3. La semaine est définie en dur du 7 au 11 décembre 2026 ; la vue Jour affiche toujours le lundi 7 décembre.
4. Les trois techniciens sont codés en dur dans `mock-planning.ts`, sans correspondance avec les utilisateurs réels.
5. Le formulaire vérifie que l'heure de fin est postérieure à l'heure de début, mais ne détecte pas les chevauchements de créneaux pour un technicien ou un équipement.
6. Il n'y a pas d'édition, de déplacement, de réaffectation ou d'annulation d'un rendez-vous existant depuis le calendrier.
7. Le calendrier ne gère pas encore les fuseaux horaires, jours non ouvrés, absences et disponibilités.

### À réaliser avant activation réelle

- Planning dynamique piloté par une période sélectionnable et les données serveur.
- Techniciens issus des profils et rôles actifs.
- Contrôle serveur des conflits de créneau et des droits d'affectation.
- Actions modifier / déplacer / réaffecter / annuler avec confirmation et historique.
- Vues jour/semaine/mois calculées à partir de la période sélectionnée.
- Tests de conflits, changements de date et accès simultanés.

## 3. Rapports terrain

Fichiers contrôlés :
- `src/routes/app.interventions.$id.tsx`
- `src/lib/mock-intervention-reports.ts`

### Actions existantes en démonstration

- Saisie du type de visite, date, heures, constat, travaux, mesures, pièces, fluides, recommandations et commentaires client.
- Enregistrement du brouillon.
- Validation avec contrôles obligatoires sur les heures, constat, travaux et nom du technicien.
- Contrôle de cohérence des heures et des quantités de fluide non négatives.
- Ajout de photos image de 500 Ko maximum par fichier.
- Suppression locale d'une photo sélectionnée.
- Impression / export PDF par la boîte d'impression du navigateur.

### Limites et anomalies

1. Les rapports sont conservés dans le stockage local du navigateur via `useDemoCollection`. Ils ne sont ni partagés entre techniciens ni synchronisés.
2. Les photos sont encodées en Data URL dans le stockage local ; elles ne sont pas déposées dans Supabase Storage.
3. La lecture des fichiers photo n'a pas de traitement d'erreur utilisateur dédié si `FileReader` échoue.
4. La validation compare les heures, mais ne contrôle pas encore les dates de visite, les valeurs numériques de toutes les mesures ni les limites métier propres aux équipements.
5. La validation ne recueille pas de signature électronique ; le code indique explicitement que le nom saisi est un visa textuel.
6. La validation du rapport marque localement l'intervention comme terminée ; aucune transaction serveur ne garantit la cohérence entre rapport et intervention.
7. Aucun mécanisme de verrouillage/version ne protège les modifications concurrentes.

### À réaliser avant activation réelle

- Tables rapport, mesures, consommables/pièces, photos et signatures, liées à l'intervention.
- Upload privé vers Supabase Storage avec règles d'accès et limites de taille/type.
- Enregistrement atomique du rapport et transition d'intervention.
- Historique des versions, auteur, horodatage et piste d'audit.
- Signature client/technicien selon un processus défini et juridiquement validé.
- Validation des valeurs, unités, quantités, dates et données réglementaires.
- Génération PDF serveur ou client contrôlée, avec numéro et version du document.
- Tests hors-ligne, reprise d'envoi, erreurs d'upload et accès client limité à ses propres rapports.

## 4. Devis

Fichier contrôlé : `src/routes/app.documents.devis.tsx`

### État constaté

- La route affiche un aperçu statique alimenté par `mock-documents.ts`.
- Le numéro, la date, la validité, le client, l'adresse, l'objet et les lignes sont écrits en dur.
- Un avertissement signale que le document est une démonstration et ne doit pas être transmis comme devis définitif.
- Aucun bouton de création, modification, sauvegarde, validation, envoi ou conversion n'est présent sur cette route.

### Risques et limites

1. Les coordonnées du client et l'adresse affichées sont des données fictives de démonstration et ne doivent pas être reprises dans un document réel.
2. Les paramètres fiscaux, taux applicables, numérotation officielle, conditions commerciales et mentions légales ne sont pas configurés.
3. Il n'existe pas de calcul serveur des totaux, taxes, remises, acomptes ou échéances.
4. Aucun cycle de statut (brouillon, envoyé, accepté, refusé, expiré) ni historique n'est implémenté.
5. Aucun lien contrôlé n'existe entre un rapport « devis à établir », un devis, une intervention et une facture.

### À réaliser avant activation réelle

- Paramètres légaux et fiscaux de l'entreprise à fournir et valider avant de calculer des taxes.
- Tables devis et lignes, numérotation atomique, snapshots client/adresse, devise et règles d'arrondi.
- Calculs de montants exclusivement déterminés et vérifiés côté serveur.
- Cycle de vie avec historique des changements et droits par rôle.
- PDF définitif, archivage, envoi explicite et preuve de transmission.
- Acceptation/refus avec identité, date et trace d'audit.
- Conversion contrôlée vers intervention ou facture, sans doublons.
- Tests de calculs, arrondis, devis modifiés après envoi, numérotation concurrente et permissions.

## 5. Routage et sécurité

- `src/lib/role-access.ts` ne déclare comme workflows réels que la boîte de demandes, les clients et les équipements.
- `src/routes/app.tsx` affiche un avertissement pour les comptes réels et bloque l'accès opérationnel aux modules non connectés.
- Les rôles de menu ne suffisent pas à sécuriser une opération : chaque futur module devra être protégé par RLS et des validations côté serveur.
- La revue statique ne remplace pas les tests avec un compte de chaque rôle ni les tests d'isolation entre clients.

## 6. Ordre de réalisation recommandé

1. **Interventions** : modèle métier, droits, création et cycle de vie.
2. **Planning** : vue dynamique, affectations et détection de conflits.
3. **Rapports terrain** : saisie partagée, photos privées, audit et validation atomique.
4. **Devis** : paramètres légaux/fiscaux, calculs, numérotation, PDF et cycle d'acceptation.

Ne pas activer un module dans `isRealWorkflowEnabled` tant que ses migrations, politiques RLS, opérations UI, tests automatisés et scénarios E2E ne sont pas validés.

## Conclusion

Les commandes visibles dans ces modules ont une logique fonctionnelle **en mode démonstration**, mais elles ne constituent pas des opérations métier partagées. Le verrouillage actuel des comptes réels est donc nécessaire et doit rester en place. Le principal correctif UX à venir est de remplacer les dates/techniciens figés du planning et de rendre explicite le caractère local des données de démonstration dans chaque module.
