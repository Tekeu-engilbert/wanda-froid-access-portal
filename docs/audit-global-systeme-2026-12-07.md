# Audit global du système WANDA FROID

**Date :** 7 décembre 2026  
**Dépôt :** `Tekeu-engilbert/wanda-froid-access-portal`  
**Branche auditée :** `main`  
**Révision auditée :** `9923352eab0add728195ce2880893350617785c6`  
**Projet Supabase observé :** `teko-test` — `gfvsdjtnbupckfuxrozy`  
**Nature :** audit documentaire et technique du code, des routes, des migrations, du schéma Supabase et des contrôles disponibles.

> Cet audit ne constitue pas une recette complète en production. Aucun test physique sur téléphone, test navigateur réel multi-comptes, test de charge, test d'intrusion externe ni test de bout en bout du formulaire public n'a été réalisé. Les constats distinguent le code présent, les données de démonstration et les services réellement raccordés.

## 1. Conclusion exécutive

WANDA FROID possède une vitrine publique structurée et une maquette ERP assez riche pour illustrer les principaux métiers. Le projet n'est toutefois **pas encore un ERP opérationnel multi-utilisateur**. La majorité des modules internes fonctionne avec des données fictives conservées dans le navigateur (`localStorage`). Dans le projet Supabase examiné, les seules données métier réellement persistées concernent les demandes entrantes du site public ; il n'existe pas encore de modèle de données opérationnel pour les clients, équipements, interventions, devis, factures, contrats, règlements ou stocks.

**Décision recommandée : ne pas utiliser cette version pour gérer la production réelle, les interventions, les documents comptables ou les dossiers clients.** Continuer comme prototype contrôlé jusqu'à la mise en place de la base métier, des autorisations serveur et des tests de recette.

### Niveau global de préparation

| Domaine | État observé | Appréciation |
|---|---|---|
| Vitrine publique | Pages et contenus structurés | Prototype avancé, informations légales à compléter |
| Connexion | Supabase Auth + mode démo | Authentification présente, autorisations métier non intégrées |
| Rôles | Socle SQL présent, rôle UI modifiable | Insuffisant pour la production |
| Clients / sites | Données de démonstration locales | Non opérationnel |
| Équipements / conformité | Fiches et calculs de démonstration | Non opérationnel, règles à revalider |
| Planning / interventions | Parcours visuels et formulaires locaux | Non opérationnel |
| Bons d'intervention | Formulaire et impression de démonstration | Non probant / non archivé côté serveur |
| Devis / factures / règlements | Calculs et statuts locaux, documents exemples | Non utilisables comme documents commerciaux réels |
| Contrats / rentabilité | Données locales | Non opérationnel |
| Portail client | Identité de démonstration fixe | Non sécurisé pour de vrais clients |
| Demandes publiques | Tables RLS + Edge Function déployée sur test | Backend partiellement prêt, réception réelle non vérifiée |
| Exploitation / sauvegarde / supervision | Non démontrées | À construire |
| Qualité logicielle | CI build + tests unitaires | Socle utile, couverture insuffisante pour la recette métier |

## 2. Périmètre et méthode

Éléments examinés :
- Arborescence du dépôt, routes TanStack, navigation et composants majeurs.
- Connexion, récupération de mot de passe, session de démonstration et contexte de rôles.
- Modules clients, équipements, planning, interventions terrain, bons, contrats, devis, factures, rentabilité, utilisateurs, paramètres, envois et portail client.
- Stockage local de démonstration et données fictives.
- Migrations SQL, tables, privilèges, politiques RLS, fonctions et Edge Function.
- Pages publiques, mentions légales, confidentialité, formulaire de contact et documentation de déploiement.
- Tests automatisés et dernier workflow GitHub Actions.

L'audit est fondé sur les sources disponibles dans le dépôt et le projet Supabase de test. Il ne suppose pas que les paramètres de production soient identiques.

## 3. Constats critiques — à traiter avant tout usage réel

### C1 — Les modules ERP ne sont pas raccordés à une base métier

Les modules internes utilisent principalement `useDemoCollection` et `localStorage`. Les créations et modifications de clients, équipements, interventions, contrats, devis, factures, règlements, utilisateurs, paramètres et messages restent sur le navigateur courant. Elles ne sont pas synchronisées entre les utilisateurs ou appareils.

Dans le schéma Supabase observé, les tables sont :
- `profiles`
- `user_roles`
- `audit_log`
- `public_intake_requests`
- `public_intake_rate_limits`

Aucune table opérationnelle n'a été trouvée pour les clients, sites, équipements, interventions, rapports, contrats, devis, factures, paiements, stocks, fournisseurs, achats, dépenses ou notifications.

**Conséquence :** une opération affichée comme enregistrée dans un module métier n'est pas une transaction ERP partagée. La perte du navigateur ou le changement d'appareil peut faire perdre ces données. Plusieurs collaborateurs ne travaillent pas sur le même dossier.

### C2 — Les rôles visibles ne sont pas des autorisations réelles

Dans `src/routes/app.tsx`, tout compte connecté démarre avec le rôle UI `admin`. Le sélecteur « Voir en tant que » permet de choisir librement un autre rôle. Le rôle est conservé dans l'état React, pas chargé depuis `user_roles`.

La route `/app` vérifie qu'une session existe, mais ne vérifie pas que le profil est actif ni quels rôles sont attribués. Les menus et certaines restrictions de pages sont donc des contrôles d'interface. Les routes dédiées peuvent aussi être ouvertes directement par URL.

La RLS de la boîte des demandes publiques constitue une protection serveur utile. Elle ne remplace pas l'autorisation serveur des autres modules, qui ne sont pas encore raccordés à la base.

**Conséquence :** il est impossible de considérer les rôles administrateur, technicien, secrétaire, employé et client comme opérationnels dans l'application actuelle. Ne jamais utiliser le sélecteur de rôle comme contrôle de sécurité.

### C3 — Le portail client ne correspond pas à l'identité connectée

`src/components/client-portal.tsx` définit un client fixe « Jean Martin » et lit des collections partagées dans le stockage local. Les décisions sur les devis et les nouvelles demandes sont également écrites dans `localStorage`. L'identité n'est pas reliée à un compte Auth ni à une relation client sécurisée en base.

**Conséquence :** le portail est une démonstration. Il ne doit pas être ouvert à des clients réels ni être utilisé pour recevoir une acceptation contractuelle ou une demande client officielle.

### C4 — Le projet Supabase de test ne contient aucun compte réel

Au moment de l'audit, les compteurs du projet `teko-test` étaient :
- utilisateurs Auth : 0 ;
- profils : 0 ;
- attributions de rôles : 0 ;
- événements d'audit : 0 ;
- demandes publiques : 0.

La boîte de réception publique ne peut donc pas encore être validée avec un véritable compte administrateur ou secrétaire actif sur ce projet.

### C5 — Le formulaire public n'a pas passé de test de bout en bout

Les migrations `public_intake` et `public_intake_staff_access` sont appliquées et la fonction Edge `public-intake` est active en version 2 sur `teko-test`. Les contrôles SQL confirment RLS et l'absence de droits directs pour `anon` sur les tables de réception et de limitation.

En revanche :
- les secrets personnalisés `PUBLIC_SITE_ORIGINS` et `PUBLIC_INTAKE_RATE_LIMIT_SALT` ne sont pas vérifiés/configurés depuis les outils disponibles ;
- la présence et la configuration effective de la clé serveur n'ont pas été vérifiées par un gestionnaire de secrets ;
- aucune soumission réelle depuis le domaine public n'a été effectuée ;
- le frontend n'a pas été redéployé avec `VITE_PUBLIC_INTAKE_ENABLED=true`.

**Conclusion :** la fonction est déployée sur le projet de test, mais la réception publique n'est pas certifiée. Garder l'envoi frontend désactivé jusqu'au test complet.

### C6 — Historique des migrations incomplet / dérive possible

Le fichier `20261206100000_security_foundation.sql` existe dans le dépôt et les objets correspondants existent dans la base. Toutefois, l'historique des migrations renvoyé par Supabase ne liste que les deux migrations d'intake. Le socle de sécurité initial n'apparaît pas dans cet historique.

**Conséquence :** la base a probablement été initialisée en dehors du flux de migrations suivi, ou son historique est incomplet. Il faut réconcilier le schéma et l'historique avant tout déploiement automatisé sur un autre environnement. Ne pas réappliquer aveuglément le socle existant sur une base contenant déjà ces objets.

### C7 — Informations légales, fiscales et conservation des données incomplètes

Les mentions légales et la politique de confidentialité contiennent encore des champs à confirmer. Le responsable de traitement, le contact pour les droits, les prestataires, la durée de conservation et la procédure d'effacement/anonymisation restent à valider.

`src/lib/company.ts` indique EUR et un régime fiscal « à configurer ». Les champs légaux, adresse, immatriculation, téléphone, e-mail et coordonnées bancaires sont vides. Les documents de démonstration utilisent des lignes avec TVA 0 % explicitement décrite comme placeholder.

**Conséquence :** ne pas émettre de devis ou facture depuis ces modèles comme documents définitifs. Le pays d'exploitation, la devise, le régime fiscal et les mentions obligatoires doivent être confirmés avec les responsables de l'entreprise et un professionnel compétent.

## 4. Audit par profil utilisateur

### Dirigeant / propriétaire
- **Ce qui est visible :** tableau de bord, rentabilité, clients, contrats, devis, factures, paramètres.
- **Limites :** indicateurs issus de données locales fictives ; pas de vue consolidée multi-utilisateur ; pas de coûts réels, marges par intervention, achats, stocks ou rapprochement des paiements.
- **À construire :** tableaux de bord alimentés par la base, indicateurs de marge et trésorerie définis, validations des remises et dépenses, journal des décisions et alertes.

### Administrateur
- **Ce qui est visible :** menus de gestion, utilisateurs et paramètres.
- **Limites :** création d'utilisateur simulée dans le navigateur ; pas de création Auth, d'affectation réelle de rôles, de désactivation de compte ni de gestion des sessions depuis l'écran.
- **À construire :** administration des comptes côté serveur, rôles multiples, désactivation immédiate, contrôle des sessions, journal d'audit métier et séparation des responsabilités.

### Secrétaire / accueil
- **Ce qui est visible :** clients, planning, demandes, devis, factures et envois.
- **Limites :** les demandes publiques sont isolées et ne se convertissent pas en client ou intervention ; les autres dossiers sont locaux ; les envois ne partent pas réellement par e-mail/SMS/WhatsApp.
- **À construire :** qualification d'une demande, recherche de doublons, conversion contrôlée en prospect/client, création de rendez-vous, affectation, relances réelles et historique de contact.

### Technicien
- **Ce qui est visible :** « Ma journée », liste des interventions, fiche terrain, navigation vers le client et bon d'intervention.
- **Limites :** « Ma journée » filtre le nom fixe Karim Benali ; aucune affectation liée au compte connecté ; statuts et rapports restent locaux ; aucune synchronisation hors ligne/retour réseau ; photos encodées en données locales.
- **À construire :** affectation par identifiant utilisateur, étapes de mission horodatées, mode hors ligne avec synchronisation et conflits, pièces jointes privées, signature client, validation et verrouillage du rapport.

### Employé standard
- **Ce qui est visible :** clients, équipements et planning.
- **Limites :** pas de périmètre métier explicite ni de droits serveur distincts ; navigation directe non filtrée par rôle réel.
- **À construire :** définir précisément les tâches autorisées (consultation, saisie, préparation), interdire les validations financières et administratives non autorisées, journaliser les actions.

### Client particulier
- **Ce qui est visible :** appareils, travaux, devis, factures, contrats, offres, demandes et profil.
- **Limites :** identité fixe de démonstration ; données lues depuis le navigateur ; demande et acceptation de devis locales ; les récapitulatifs imprimés ne sont pas les originaux officiels.
- **À construire :** liaison sécurisée Auth ↔ fiche client, accès strict aux seules données du client, consentements datés, documents officiels, notifications réelles et journal des décisions.

### Client professionnel
- **Ce qui est visible :** même portail que le particulier.
- **Limites :** pas de gestion de plusieurs établissements/sites, contacts multiples, interlocuteurs autorisés, équipements par site, contrats multi-sites ou droits par établissement.
- **À construire :** compte entreprise, sites, contacts, rôles de contacts, délégations et séparation des données entre sociétés.

### Responsable commercial
- **Ce qui est visible :** création et suivi de devis simulés, conversion d'un devis accepté en facture locale.
- **Limites :** pas de workflow d'approbation, versionnement, conditions commerciales confirmées, envoi réel, preuve de réception ou signature électronique.
- **À construire :** cycle prospect → visite/diagnostic → chiffrage → validation interne → envoi → acceptation/refus → commande → intervention.

### Comptable / gestionnaire financier
- **Ce qui est visible :** factures, paiements et rentabilité de démonstration.
- **Limites :** aucune comptabilité, aucun journal de caisse, aucune intégration bancaire/mobile money, aucune numérotation garantie côté serveur, aucune clôture ni export comptable.
- **À construire :** règles fiscales confirmées, numérotation atomique, avoirs, acomptes, paiements partiels, remboursements, pièces justificatives, rapprochement et exports.

### Développeur / intégrateur
- **Points positifs :** structure React/TanStack, composants réutilisables, tests unitaires, CI et types Supabase.
- **Limites :** logique métier répartie entre écrans et mocks, peu de tests de parcours, absence de modèle de domaine partagé, migration de base non réconciliée.
- **À construire :** architecture par domaine, schéma de données documenté, contrats API, migrations reproductibles, tests d'intégration et environnement de préproduction.

### Responsable sécurité / données
- **Points positifs :** clé publishable côté navigateur, clé privilégiée non présente dans le frontend, RLS sur les tables de sécurité et d'intake, limites de débit côté Edge.
- **Limites :** contrôle de rôle UI falsifiable ; aucune politique de conservation ; fonctions SECURITY DEFINER signalées par Supabase ; audit_log limité aux profils et rôles ; pas de preuve de sauvegarde/restauration testée.
- **À construire :** revue des droits, tests RLS négatifs, révocation des droits EXECUTE inutiles sur les fonctions réservées aux triggers, journal métier, gestion des secrets, sauvegardes et exercices de restauration.

### Exploitant / support informatique
- **Ce qui existe :** CI GitHub, configuration Supabase et documentation de déploiement.
- **Limites :** aucun runbook de panne complet, alertes métier, monitoring d'envoi, politique de sauvegarde vérifiée, procédure d'incident ou plan de continuité démontré.
- **À construire :** environnements distincts, sauvegardes automatiques vérifiées, supervision, alertes, journalisation, procédures de reprise et responsable de support.

### Visiteur du site public
- **Points positifs :** pages Accueil, Professionnels, Particuliers, Services, Réalisations, Conseils, À propos, Contact et pages légales ; contenus prudents sur la disponibilité des prestations.
- **Limites :** coordonnées et mentions légales à confirmer ; galerie illustrée et non preuve de chantiers réels ; formulaire non actif publiquement.
- **À construire :** coordonnées réelles, domaine définitif, mentions validées, photos de chantiers autorisées, formulaire testé, confirmation de réception réelle et suivi de la demande.

## 5. Audit des principaux parcours métier

| Parcours | État actuel | Rupture principale |
|---|---|---|
| Visiteur → demande publique → secrétaire | Backend isolé préparé | Secrets, origine, test réel, compte staff et rétention à finaliser |
| Demande → client | Manuel / non intégré | Pas de conversion contrôlée ni détection de doublon |
| Client → site → équipement | Maquette locale | Pas de relation serveur ni multi-sites fiable |
| Demande → planning → technicien | Maquette locale | Pas d'affectation réelle ni synchronisation |
| Technicien → déplacement → arrivée → rapport | Interface de démonstration | Pas d'identité/horodatage serveur ni preuve archivée |
| Rapport validé → devis | Préparation locale possible | Pas de validation commerciale ni traçabilité serveur |
| Devis → acceptation client | Simulation locale | Acceptation non opposable et non persistée serveur |
| Devis accepté → facture | Création locale | Pas de document fiscal officiel ni séquence sûre |
| Facture → règlement → solde | Calcul local | Pas de caisse, reçu officiel ni rapprochement |
| Contrat → visites préventives | Maquette | Pas de génération automatique fiable des interventions |
| Portail client → données propres | Démonstration | Identité client fixe, isolation non garantie par serveur |

## 6. Points techniques supplémentaires

1. **Données de démonstration géographiquement hétérogènes :** plusieurs exemples utilisent des adresses françaises, SIRET, clients fictifs et déplacements autour de Lyon. La devise EUR a été choisie, mais le pays d'exploitation, les obligations fiscales et les règles locales ne sont pas établis. Uniformiser les exemples et la configuration au contexte réel confirmé.
2. **Documents exemples :** le devis, la facture et le bon statiques contiennent des clients, références, mesures et montants fictifs. Les avertissements de démonstration sont présents sur les aperçus devis/facture, mais chaque document statique doit être marqué clairement comme spécimen.
3. **Réglementation fluides frigorigènes :** `src/lib/fgas.ts` se réfère au règlement UE 517/2014. Le cadre européen a évolué ; le référentiel, les fluides, les seuils, les obligations et surtout le pays d'application doivent être revus par un spécialiste avant usage réglementaire. Le code ne doit pas présenter un résultat comme une conformité certifiée.
4. **Planning :** les jours et techniciens d'exemple sont codés en dur ; la vue mois est fixée à décembre 2026. Il manque la gestion des conflits de ressources, horaires, absences, temps de trajet, fuseau horaire et capacité.
5. **Rapports et photos :** photos stockées en base64 dans le navigateur ; pas de stockage objet privé, contrôle antivirus, limite globale, rétention ni partage sécurisé.
6. **Recherche globale :** le champ de recherche de l'en-tête route selon quelques mots-clés ; il ne réalise pas de recherche transverse dans les données.
7. **Messages :** l'écran « Envois » ajoute un message à un historique local ; aucun e-mail, SMS ou WhatsApp réel n'est envoyé.
8. **Gestion des erreurs :** l'écran d'erreur racine peut afficher le détail technique de l'erreur au visiteur ; limiter les détails exposés en production et conserver les diagnostics dans une journalisation privée.
9. **SEO et sécurité web :** `robots.txt` et les balises noindex réduisent l'indexation, mais ne protègent jamais une route. La protection doit venir de l'authentification et des contrôles d'accès serveur.

## 7. Sécurité Supabase — résultats observés

### Contrôles positifs
- Les tables `public_intake_requests` et `public_intake_rate_limits` ont RLS activé.
- Le rôle `anon` ne dispose pas de privilèges directs de lecture ou d'écriture sur ces tables.
- Les utilisateurs authentifiés ont lecture des demandes sous politique active admin/secrétaire ; l'UPDATE est limité à la colonne `status`.
- La fonction de limitation de débit n'est pas exécutable par `anon`, mais par `service_role`.
- La clé publishable utilisée côté client est une clé publique ; aucune clé service_role n'est dans le fichier frontend consulté.

### Alertes Supabase
Le contrôle de sécurité a signalé :
- trois fonctions `SECURITY DEFINER` de type trigger détectées comme exécutables par des rôles API anonymes ou authentifiés (`handle_new_auth_user`, `protect_profile_security_fields`, `write_security_audit`) ;
- des fonctions utilitaires privilégiées (`has_role`, `is_profile_active`) exécutables par les utilisateurs authentifiés, ce qui est cohérent avec leur usage dans les politiques RLS mais doit rester limité à ce besoin ;
- plusieurs politiques permissives sur `profiles` pour UPDATE, à examiner pour éviter les recouvrements ;
- une table de limitation RLS sans politique, ce qui est attendu pour une table privée mais doit rester documenté.

**Action :** vérifier les privilèges EXECUTE et la conception des fonctions SECURITY DEFINER avec la documentation Supabase ; conserver les fonctions utilitaires nécessaires aux politiques, retirer les droits inutiles sur les fonctions de trigger si possible, puis relancer les contrôles. Ne pas supprimer les fonctions ni modifier les politiques sans tests de non-régression.

## 8. Tests et qualité logicielle

Le workflow GitHub `Validate application` a réussi sur la révision auditée. Il vérifie :
- `deno check` de la fonction Edge ;
- installation figée des dépendances ;
- tests unitaires Vitest ;
- build de l'application.

Cela valide le contrôle statique, les tests présents et la compilation. Cela ne valide pas :
- les parcours réels dans un navigateur ;
- les droits par rôle et l'accès direct par URL ;
- l'isolation des données de deux clients ;
- les tests d'intégration Supabase et RLS ;
- l'envoi public et la réception réelle ;
- les impressions PDF sur différents navigateurs ;
- le responsive sur appareils physiques ;
- la charge, la restauration de sauvegarde et la sécurité externe.

## 9. Plan de remédiation priorisé

### P0 — Bloquants avant production
1. Confirmer l'environnement de production et ne jamais pointer les utilisateurs réels vers `teko-test`.
2. Réconcilier l'historique des migrations et établir une procédure de déploiement reproductible.
3. Charger les rôles depuis Supabase Auth / `user_roles`, vérifier profil actif et imposer les autorisations dans les politiques RLS / fonctions serveur. Retirer le sélecteur de rôle des comptes réels.
4. Concevoir le schéma métier et migrer les modules hors de `localStorage`.
5. Relier chaque compte client à une fiche client et isoler les données par client/entreprise/site.
6. Finaliser les secrets, CORS, politique de conservation et test de bout en bout du formulaire avant activation publique.
7. Confirmer le pays d'exploitation, la devise, le régime fiscal et les mentions légales ; bloquer l'émission des documents tant que ces paramètres ne sont pas validés.
8. Créer les comptes de test avec rôles réels et tester les refus d'accès.

### P1 — Fiabiliser les opérations
1. Finaliser le cycle demande → client → site → équipement → intervention.
2. Finaliser l'affectation, planning, déplacement, rapport, photos, signature et validation.
3. Mettre en place le cycle devis → approbation → envoi → décision client → facture → paiements / avoirs.
4. Mettre en place les contrats et la génération des maintenances planifiées.
5. Mettre en place les communications réelles avec suivi de délivrabilité et consentements.
6. Construire l'audit métier et les exports opérationnels/financiers.

### P2 — Exploitation et amélioration
1. Sauvegardes automatiques et tests de restauration.
2. Supervision technique et métier, alertes et procédure d'incident.
3. Tests E2E automatisés multi-rôles, multi-clients et multi-sites.
4. Tests mobile/tablette, accessibilité, performance et impression.
5. Gestion des stocks, achats, fournisseurs, pièces, dépenses et marges si inclus dans le périmètre cible.
6. Mise à jour réglementaire et revue périodique des paramètres de conformité.

## 10. Scénarios de recette indispensables

- Un utilisateur non connecté ne peut ouvrir aucune route privée.
- Un employé ne peut ni consulter les factures sensibles ni modifier les rôles.
- Un technicien ne voit que ses interventions et ne peut pas modifier une intervention non affectée.
- Un secrétaire peut traiter une demande entrante, mais ne peut pas attribuer un rôle administrateur.
- Un client A ne peut jamais lire les équipements, devis, factures ou demandes du client B, même en modifiant l'URL ou les paramètres.
- Un compte désactivé perd immédiatement l'accès aux opérations sensibles.
- Une demande publique valide est reçue une seule fois et visible dans l'inbox du personnel autorisé ; une origine non autorisée est refusée.
- Une acceptation de devis est datée, attribuée au bon client et conservée côté serveur.
- Une facture conserve un numéro unique, une base de calcul vérifiable, les mentions fiscales applicables et un historique des règlements.
- Un rapport d'intervention validé est horodaté, verrouillé ou versionné, consultable selon les droits et imprimable.
- Une panne réseau ne provoque ni perte silencieuse ni double création après resynchronisation.
- Une sauvegarde peut être restaurée dans un environnement isolé et les données vérifiées.

## 11. Conclusion et règle de gouvernance

Le projet dispose d'une base visuelle et fonctionnelle utile pour poursuivre le développement. Son niveau actuel est celui d'un **prototype interactif avec un premier service backend isolé**, pas celui d'un système ERP prêt à exploiter l'activité réelle.

La règle à appliquer à chaque prochaine livraison : une fonctionnalité ne sera déclarée « terminée » que si elle est persistée côté serveur, autorisée côté serveur, testée avec au moins deux rôles et deux clients distincts, vérifiée sur son parcours complet, et documentée. Une interface seule ou un message de succès local ne vaut pas validation métier.

Aucune donnée fictive ne doit être présentée comme une opération réelle, aucun document de démonstration ne doit être émis, et aucune activation publique ne doit être annoncée avant un test réel de bout en bout.


## 12. Suite de l'audit — première tranche de remédiation sécurité

Après l'audit, une première tranche de corrections a été commencée directement sur `main` et sur le projet Supabase de test `teko-test`.

### Changements livrés dans le dépôt
- Ajout de `src/lib/role-access.ts` pour centraliser la correspondance entre les routes privées et les rôles autorisés.
- Le parent de l'espace privé vérifie désormais l'identité Supabase, l'existence d'un profil actif et les rôles réellement attribués dans `user_roles`.
- Les routes sont contrôlées à chaque navigation dans l'interface, y compris lorsque la route parent reste montée.
- Le sélecteur « Voir en tant que » est conservé en mode démonstration ; un compte réel ne peut choisir que parmi ses rôles attribués.
- La page de connexion vérifie le profil actif et les rôles avant de laisser entrer le compte ; elle explique le refus lorsqu'un compte n'a pas de rôle.
- Ajout de tests unitaires couvrant la résolution des routes, les permissions, les rôles multiples et les pages d'accueil.
- Ajout de `docs/security-bootstrap.md` expliquant comment créer le premier administrateur dans le projet de test sans exposer de mot de passe.
- Ajout des migrations de durcissement, de déplacement des fonctions privilégiées dans le schéma `private`, de nettoyage des anciennes fonctions publiques et d'isolation de la table de limitation de débit.

### Changements appliqués au projet Supabase de test
- Les fonctions de triggers sont désormais dans `private`, sans exécution directe pour les rôles API.
- Les fonctions internes `private.has_role` et `private.is_profile_active` sont appelables par `authenticated` uniquement et contrôlent le profil actif ; les wrappers publics sont `SECURITY INVOKER`.
- Les politiques RLS des profils, rôles, journal d'audit et demandes publiques utilisent les helpers privés.
- La table `public_intake_rate_limits` a été déplacée dans `private.public_intake_rate_limits`.
- Les politiques UPDATE des profils ont été regroupées.
- Le contrôle de sécurité Supabase ne signale plus d'alerte de sécurité de niveau warning ou critical. Il reste des informations de performance (index encore non utilisés dans une base sans activité) et un contrôle informatif sur la table privée de limitation sans politique RLS — attendu, car aucun rôle API n'a de droit sur cette table.

### Vérifications et limites
- La CI GitHub a réussi pour les corrections de routage et les tests de rôles sur la révision `c5dca35f0e35993dee6f4a96da0ce5e2c0b96758`, et pour la suite de tests ajoutée sur `08349031870e538eaf7f6d31cf96066d401005ef`.
- Le contrôle Supabase confirme les permissions SQL et les politiques attendues après migration.
- Les derniers commits ajoutent ensuite le déplacement de la table de limitation, la vérification des rôles à la connexion et le guide de création du premier administrateur ; leur CI est en cours au moment de cette note.
- Le projet de test contient toujours zéro utilisateur Auth, zéro profil et zéro rôle. Il n'a donc pas été possible de valider une connexion réelle ni les parcours de plusieurs rôles.
- Le sélecteur de rôle est un filtre d'affichage parmi les rôles attribués ; les données métier ne sont pas encore raccordées à une base ERP, et les futures tables devront avoir leurs propres politiques RLS.
- L'historique distant des migrations n'enregistre pas le socle initial `20261206100000_security_foundation.sql`, alors que ses objets sont présents. Ce décalage doit être réconcilié avant un déploiement sur un environnement neuf ; ne pas réappliquer aveuglément ce socle sur la base de test existante.

**État de cette tranche :** socle d'accès renforcé dans le code et la base de test ; pas encore validé sur de vrais comptes, et pas encore prêt pour la production.


### Compléments livrés après cette première note
- La connexion vérifie désormais immédiatement le profil actif et la présence d'au moins un rôle ; un compte sans rôle reçoit un message explicite et sa session est fermée.
- Un contrôle réactif masque les routes privées non autorisées à chaque navigation, même lorsque le parent React reste monté.
- Une migration protège le dernier administrateur actif : suppression de son rôle, désactivation de son profil ou suppression du compte sont bloquées lorsqu'elles laisseraient l'organisation sans administrateur actif. Le contrôle utilise un verrou transactionnel pour sérialiser ces changements.
- La table de limitation de débit a été déplacée dans le schéma `private`, et les politiques UPDATE des profils ont été fusionnées.
- Les contrôles Supabase ne signalent plus d'alerte de sécurité de niveau warning ou critical. Les informations restantes sont des index non encore utilisés dans une base sans activité et l'absence volontaire de politique sur la table privée de limitation.
- Les workflows GitHub Actions des changements de connexion, routes, tests, migrations et documentation ont terminé avec succès sur les commits correspondants.

**Limite persistante :** ces contrôles n'ont pas été éprouvés avec des comptes Auth réels. Le projet de test contient encore zéro utilisateur, zéro profil et zéro rôle. Le guide `docs/security-bootstrap.md` décrit la création manuelle du premier administrateur de test.


### Avertissement ajouté dans l'espace privé
Les comptes Supabase réels voient maintenant un bandeau indiquant que les modules clients, interventions, devis, factures et planning ne sont pas encore persistés dans une base métier partagée. Cela évite de confondre une connexion réelle avec un ERP déjà prêt. Le mode démo conserve son avertissement distinct.
