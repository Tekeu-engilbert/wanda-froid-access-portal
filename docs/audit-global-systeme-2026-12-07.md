# Audit global du système WANDA FROID

**Mise à jour :** 8 décembre 2026  
**Dépôt :** `Tekeu-engilbert/wanda-froid-access-portal`  
**Branche auditée :** `main`  
**Révision auditée :** `9750993bae0a4e83ef3d8e916699d913bb557396`  
**Projet Supabase observé :** `teko-test` — `gfvsdjtnbupckfuxrozy`  
**Nature :** audit du dépôt, des composants et routes, du workflow CI, des migrations, du schéma et des politiques Supabase, des fonctions Edge et des données présentes.

> Cet audit actualise et remplace les conclusions de la première version du 7 décembre. Il ne constitue pas une certification de production : les scénarios réels multi-comptes, la recette métier complète, la configuration des secrets du site public, les tests de charge et la restauration d'une sauvegarde restent à démontrer.

## 1. Conclusion exécutive

WANDA FROID a dépassé le stade de maquette ERP. Le dépôt comporte des composants métier connectés à Supabase, des migrations et tables couvrant les principaux processus de l'entreprise, des politiques RLS, des fonctions SQL, un stockage privé et des fonctions Edge pour plusieurs opérations.

Le projet dispose donc d'un **socle applicatif et backend métier avancé**. Il ne faut ni recommencer l'architecture ni reprendre comme vrais les anciens constats selon lesquels les modules clients, équipements, interventions, contrats, devis et factures seraient tous des données locales de démonstration.

En revanche, la présence du code et des tables ne vaut pas recette fonctionnelle complète. La base observée contient très peu de données métier réelles et un seul compte Auth. Les essais croisés entre rôles et clients restent indispensables.

**Décision : poursuivre la stabilisation et la recette avant de déclarer l'application prête pour l'exploitation en production.** Ne pas réinitialiser la base ni supprimer les données existantes dans le cadre de cet audit.

## 2. Inventaire technique vérifié

| Élément | Constat au moment de l'audit |
|---|---:|
| Fichiers suivis dans le dépôt | 284 |
| Migrations SQL enregistrées dans Supabase | 76 |
| Tables listées | 35 au total, dont 34 dans `public` et 1 dans `private` |
| Edge Functions déclarées actives | 4 |
| Utilisateurs Auth | 1 |
| Profils | 1 |
| Rôles attribués | 1 |
| Lignes du journal d'audit | 2 |
| Objets dans le bucket Storage | 0 |

Les quatre fonctions Edge actives observées couvrent l'administration des utilisateurs, la réception des demandes publiques, l'export des rapports et l'export des documents commerciaux.

Les tables métier comprennent notamment : clients, sites, équipements, fluides, interventions, événements d'intervention, rapports, devis et lignes, factures et lignes, contrats, équipements liés aux contrats, visites, absences, horaires de travail, versions de documents commerciaux, communications de devis, catalogue de prestations, demandes de service client, pièces détachées, mouvements de stock, consommations de pièces, coûts techniciens et coûts opérationnels.

Le schéma privé contient notamment la limitation de débit des demandes publiques et les fonctions internes de sécurité.

## 3. CI et qualité du code

Le workflow GitHub associé à la révision auditée s'est terminé avec succès. Les contrôles disponibles incluent :
- vérification Deno de la fonction Edge ;
- installation figée des dépendances ;
- tests unitaires Vitest ;
- compilation de l'application ;
- tests navigateur automatisés présents dans le workflow.

**Interprétation :** le code contrôlé compile et les tests présents passent. Cela ne garantit pas que chaque action métier, chaque politique RLS ou chaque scénario d'utilisation réel est couvert. Il faut notamment compléter la couverture d'intégration Supabase, multi-rôles, multi-clients et de non-régression des documents.

## 4. Sécurité et données

### 4.1 Contrôles SQL observés

- RLS activé sur les 35 tables listées.
- Aucune table publique examinée sans politique RLS.
- Aucun privilège direct du rôle `anon` sur les tables publiques examiné n'a été relevé.
- Les fonctions privilégiées internes sont placées dans le schéma privé et les fonctions de contrôle des rôles/profils actifs sont utilisées par les politiques.
- La protection du dernier administrateur est présente.
- Le bucket `intervention-attachments` est privé, avec politiques d'accès liées au rapport d'intervention et au technicien affecté.

Le contrôle des politiques doit être maintenu dans la CI et lors de chaque migration. Une politique RLS peut être syntaxiquement présente tout en étant trop permissive ou trop restrictive ; les tests d'accès avec des identités distinctes restent nécessaires.

### 4.2 Point de sécurité à traiter

La protection Supabase Auth contre les mots de passe déjà compromis a été signalée comme désactivée. L'activer et vérifier la politique de longueur/complexité adaptée aux utilisateurs.

### 4.3 Données observées

Les tables métier sont principalement vides dans l'environnement examiné : aucun client, site, équipement, intervention, devis, facture ou contrat n'a été recensé. Les tables de référence contiennent notamment 7 modèles de checklists et 6 prestations de catalogue.

Cela signifie que le schéma est installé, mais que les scénarios métier ne sont pas encore éprouvés avec un jeu de données représentatif. Un compte Auth et un rôle administrateur ne suffisent pas à valider les permissions des autres profils.

## 5. État par domaine métier

| Domaine | État du code / backend | Travaux de validation |
|---|---|---|
| Authentification et rôles | Supabase Auth, profils actifs, rôles multiples et contrôle des routes | Tester comptes réels, sessions, invitations, désactivation et accès refusés |
| Administration des utilisateurs | Edge Function d'administration et socle de rôles | Recette complète des opérations et journalisation |
| Clients et sites | Tables et politiques RLS présentes ; composants connectés | Tester cycle CRUD, recherche, archivage et périmètre client |
| Équipements et fluides | Tables et règles de traçabilité présentes | Tester PRP, CO₂e, seuils et historique |
| Planning et ressources | Tables d'absences et d'horaires de travail présentes | Tester conflits, indisponibilités et affectations concurrentes |
| Interventions | Tables, événements et composants métier présents | Tester affectation, statuts, historique et annulation |
| Rapports terrain | Table, checklist et stockage privé présents | Tester pièces jointes, validation, correction et verrouillage/versionnement |
| Contrats et visites | Tables de contrats, équipements et visites présentes | Tester échéances, récurrence et visites générées |
| Devis | Tables, lignes, RPC et journal de communication présents | Tester calculs, versions, décisions client et communications réelles |
| Factures | Tables, lignes, brouillon depuis devis accepté et archivage présents | Valider conformité, numérotation, taxes, avoirs et paiements avant émission définitive |
| Pièces détachées | Référentiel, mouvements et consommations présents | Tester inventaire, mouvements, stock négatif et traçabilité par intervention |
| Coûts et rentabilité | Coûts horaires, historiques et majorations présentes | Vérifier formules, arrondis, dates d'effet et rapprochement avec cas réels |
| Portail client | Demandes de service et politiques client présentes | Tester l'isolation entre clients et les parcours authentifiés |
| Site public | Pages et fonction de réception des demandes présentes | Vérifier secrets, origines, anti-abus, activation frontend et réception réelle |
| Exports | Fonctions Edge d'export déclarées actives | Tester droits, contenu, téléchargement et audit |

## 6. Paramètres officiels de l'entreprise : exigence d'administration

Les informations non encore confirmées ne doivent pas être remplacées par des valeurs inventées. Elles doivent être renseignées par un administrateur depuis son espace Paramètres.

Champs à gérer :
- adresse officielle du siège, code postal et ville ;
- forme juridique, capital et mentions légales complémentaires ;
- régime fiscal et paramètres de TVA confirmés ;
- coordonnées bancaires éventuelles (IBAN/BIC), uniquement si l'entreprise décide de les utiliser ;
- coordonnées de contact et informations d'immatriculation complémentaires.

### État actuel vérifié

- `src/lib/company.ts` contient encore les valeurs statiques de base et des champs vides pour les informations manquantes.
- `src/components/admin-settings-page.tsx` affiche l'identité et la liste des informations à confirmer.
- La page Paramètres est actuellement consultative : le formulaire d'édition, la persistance Supabase et l'historique des modifications par administrateur ne sont pas encore implémentés.

### Exigences pour la mise en œuvre

1. Créer un stockage serveur dédié aux paramètres de l'entreprise.
2. Autoriser la modification uniquement aux administrateurs, avec contrôle RLS/serveur.
3. Ajouter un formulaire avec états « renseigné », « à confirmer » et « non applicable ».
4. Enregistrer auteur, date et historique des modifications.
5. Alimenter les documents commerciaux à partir de ces paramètres, sans valeurs fictives.
6. Conserver le verrouillage de l'émission fiscale définitive tant que les mentions et règles de TVA ne sont pas validées.

Les champs bancaires doivent être protégés et ne doivent jamais être exposés dans des vues publiques ou au portail client sans nécessité explicite.

## 7. Documents commerciaux et conformité

La création de brouillons de facture à partir d'un devis accepté est présente. Le régime fiscal reste à confirmer et les champs légaux complémentaires ne sont pas tous renseignés.

Les devis, factures, bons d'intervention et exports doivent utiliser une source de données cohérente et versionnée. Avant toute émission définitive, valider les règles applicables en France : mentions obligatoires, numérotation, taux de TVA selon la prestation, dates, conditions de paiement, conservation et éventuelles règles de facturation électronique.

Ne pas inventer une adresse, une forme juridique, un capital, un IBAN/BIC, une exonération ou un régime fiscal. Les brouillons peuvent être préparés, mais l'émission fiscale définitive reste verrouillée jusqu'à validation.

## 8. Site public et réception des demandes

La fonction Edge `public-intake` est active et les tables de réception/limitation de débit sont présentes. Cela ne suffit pas à certifier le formulaire public.

À vérifier avant activation :
- secrets de configuration et sel de limitation de débit ;
- liste exacte des origines autorisées ;
- variable frontend d'activation ;
- validation des champs et consentements ;
- anti-spam et limitation de débit ;
- réception unique dans la boîte interne ;
- erreurs réseau, rejeu et journalisation ;
- politique de conservation et traitement des demandes.

Le test réel depuis le domaine public n'est pas réputé exécuté par la seule présence de la fonction.

## 9. Exploitation, déploiement et sauvegardes

Le workflow CI valide le code sur la révision auditée, mais le déploiement de production n'est pas démontré par ce contrôle.

À mettre en place ou vérifier :
1. environnements séparés et variables/secrets propres à chaque environnement ;
2. procédure reproductible de migrations et réconciliation de l'historique ;
3. build de production et tests E2E sur le serveur de prévisualisation du build ;
4. déploiement contrôlé avec possibilité de retour arrière ;
5. sauvegardes automatiques et exercice de restauration ;
6. journalisation, alertes, supervision et procédure d'incident ;
7. suivi des erreurs frontend, fonctions Edge et base de données.

Les index signalés comme inutilisés dans une base peu alimentée ne doivent pas être supprimés sans analyse de charge et vérification des requêtes.

## 10. Plan de remédiation priorisé

### P0 — Avant ouverture générale
1. Activer la protection Auth contre les mots de passe compromis.
2. Implémenter les paramètres société éditables par l'administrateur, avec persistance, RLS et audit.
3. Maintenir le verrouillage fiscal jusqu'à validation des informations légales et TVA.
4. Tester les droits réels par rôle et l'isolation de deux clients.
5. Vérifier les secrets, origines et le parcours complet du formulaire public.
6. Réconcilier et documenter l'historique des migrations avant tout nouvel environnement.

### P1 — Recette métier
1. Tester le cycle client → site → équipement → intervention → rapport.
2. Tester disponibilités, absences, conflits et fuseau `Europe/Paris`.
3. Tester contrats, visites préventives et alertes d'échéance.
4. Tester devis, acceptation, facture brouillon, PDF et historique.
5. Tester mouvements de stock, consommations et coûts d'intervention.
6. Tester les exports et les communications réellement envoyées.

### P2 — Préparation à l'exploitation
1. Tests E2E automatisés multi-rôles et multi-clients.
2. Tests responsive sur appareils physiques et accessibilité.
3. Tests de charge et optimisation des requêtes/index.
4. Sauvegardes et restauration vérifiée.
5. Supervision, alertes et procédure de support.
6. Documentation utilisateur et procédure d'administration.

## 11. Scénarios de recette obligatoires

- Un compte non connecté ne peut ouvrir aucune route privée.
- Un profil inactif perd l'accès aux opérations sensibles.
- Un technicien ne voit et ne modifie que les interventions qui lui sont affectées et les rapports autorisés.
- Un secrétaire peut effectuer les opérations de son périmètre sans attribuer un rôle administrateur.
- Un client A ne peut lire aucune donnée du client B, même en modifiant URL ou identifiants de requête.
- Un administrateur peut modifier les paramètres société ; les autres rôles ne peuvent ni les lire si sensibles, ni les modifier.
- Toute modification des informations légales est historisée.
- Une absence empêche ou signale une affectation incompatible selon les règles validées.
- Une consommation de pièce met à jour le stock de façon atomique et traçable.
- Une facture conserve une numérotation unique, des totaux vérifiables et les mentions validées.
- Une demande publique autorisée est reçue une seule fois ; les origines non autorisées et abus sont refusés.
- Une erreur réseau ne provoque ni double création ni succès trompeur.
- Une sauvegarde peut être restaurée dans un environnement isolé.

## 12. Conclusion et règle de gouvernance

Le projet dispose désormais d'un socle métier connecté et d'un ensemble conséquent de contrôles de sécurité. L'ancien rapport décrivant une maquette presque entièrement locale est obsolète et ne doit plus guider les décisions de développement.

Le statut actuel est : **MVP ERP avancé — recette fonctionnelle, paramètres société administrables et validation de production à terminer**.

Une fonctionnalité ne sera considérée comme terminée que si :
- les données sont persistées côté serveur ;
- les autorisations sont imposées côté serveur ;
- le parcours complet est testé avec les rôles concernés ;
- les erreurs, doublons et états de chargement sont traités ;
- les changements sont couverts par des tests et documentés.

Aucune donnée de démonstration ne doit être présentée comme une opération réelle. Aucune facture définitive ne doit être émise avant validation des informations légales et fiscales.
