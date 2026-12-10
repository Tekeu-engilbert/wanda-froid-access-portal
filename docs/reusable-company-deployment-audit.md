# Audit de portabilité — logiciel de gestion froid & climatisation

Dernière mise à jour : 10 décembre 2026  
Dépôt : `Tekeu-engilbert/wanda-froid-access-portal`, branche `main`.

## 1. Objectif validé

Le produit suit le modèle **une installation indépendante par entreprise** :
- un déploiement applicatif propre à l'entreprise ;
- un projet Supabase et une base de données propres à l'entreprise ;
- la même base de code pour toutes les installations ;
- identité, coordonnées, logo, couleurs, paramètres régionaux, documents et contenu vitrine configurés depuis l'administration.

Ce n'est pas un système multi-entreprises partageant une base unique. Aucun `organization_id` transversal ne doit être ajouté sans nouvelle décision explicite.

## 2. Éléments réalisés

### 2.1 Découplage de l'identité

- `src/lib/company.ts` ne doit conserver que des valeurs neutres de compatibilité.
- Le client Supabase utilise `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`, sans URL ni clé de projet propre à WANDA FROID dans le code client.
- `supabase/config.toml` porte un identifiant local générique (`hvac-erp-template`) ; le projet distant est choisi explicitement par `supabase link --project-ref`. Les tests navigateur utilisent un hôte Supabase fictif séparé, jamais le projet WANDA FROID.
- Le nom, le pays, les coordonnées, les identifiants légaux, le logo public, l'accroche et les couleurs sont lus depuis `public.company_settings`.
- L'identité publique est partagée par la vitrine, l'écran de connexion, l'en-tête de l'espace privé, le menu latéral, le portail client et les documents concernés via `get_public_company_profile()`.
- Les exports PDF, les notifications et les messages de confirmation utilisent des libellés neutres ou les données configurées ; les replis WANDA FROID ont été supprimés des parcours actifs contrôlés.
- L'ancien logo et l'ancien favicon spécifiques ont été retirés des actifs utilisés ; un favicon générique est fourni par défaut.
- Les nouvelles installations disposent de valeurs neutres. Les données déjà configurées de WANDA FROID ont été conservées.
- Contrôle de la ligne actuelle `teko-test` : `public_logo_url`, `public_tagline` et `public_description` sont vides. Le logiciel affiche donc volontairement le symbole générique et les textes de repli jusqu'à ce que ces champs soient renseignés depuis l'administration.

### 2.2 Site vitrine administrable

La table `public.public_site_pages` et la RPC publique `get_public_site_content()` alimentent les pages du site. Les dix pages suivantes sont gérables depuis l'administration :
- Accueil
- Services
- Professionnels
- Particuliers
- Réalisations
- Conseils
- À propos
- Contact
- Mentions légales
- Confidentialité

L'administrateur peut modifier le libellé de navigation, le surtitre, le titre et le texte principal, les métadonnées SEO, la visibilité, l'ordre d'affichage et les blocs complémentaires (titre, paragraphe, liste, encadré avec lien interne, image HTTPS). Les blocs remplacent les sections statiques prévues comme contenu de démonstration. Le formulaire de contact reste fonctionnel et n'est pas remplacé par du texte éditorial.

La RPC publique expose uniquement les informations nécessaires au site et aux prestations publiables. Elle n'expose pas les coordonnées bancaires, les paramètres fiscaux internes, les coûts ni les journaux d'audit.

### 2.3 Paramètres métier et régionaux

- Fuseau horaire configurable par entreprise, avec UTC comme valeur neutre pour une nouvelle installation.
- Devise configurable au format ISO 4217 ; aucune conversion monétaire automatique n'est effectuée.
- Identité légale générique, avec contrôles SIREN/SIRET réservés à la France et identifiant générique pour les autres pays.
- Barème de taxes configurable par l'administrateur ; les taux ne sont pas inventés ni préremplis.
- Devis capables de conserver un instantané du taux appliqué par ligne.
- Devises historiques conservées sur les coûts horaires, frais opérationnels et pièces détachées.
- Contrôles RLS et fonctions RPC dédiées pour les accès autorisés.
- Les fonctions SQL métier remplacent les anciennes références fixes à `Europe/Paris` par le fuseau configuré via `get_company_timezone()` ; la migration `20261210140000_company_timezone_and_identity_in_functions.sql` est destinée aux nouvelles installations et n'a pas été appliquée à `teko-test`.

### 2.4 Base Supabase

Les migrations nécessaires à l'identité publique, au fuseau horaire, aux paramètres fiscaux, aux devises des coûts et à la gestion éditoriale du site ont été appliquées au projet Supabase `teko-test` après autorisation explicite de l'utilisateur.

La ligne de paramètres WANDA FROID et les données métier existantes ont été conservées. La table de pages vitrine a été créée et alimentée avec des pages génériques. Les règles RLS de lecture/écriture du barème fiscal ont été corrigées pour éviter les politiques SELECT concurrentes.

Ne pas réinitialiser le projet ni rejouer manuellement les migrations déjà enregistrées. Pour toute migration future, vérifier d'abord l'historique Supabase et obtenir l'autorisation explicite avant application.

## 3. Déploiement d'une nouvelle entreprise

Chaque nouvelle installation doit recevoir :
1. son propre projet Supabase ;
2. les migrations du dépôt, appliquées dans l'ordre ;
3. les variables de build `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` ;
4. le déploiement des Edge Functions nécessaires ;
5. les secrets serveur requis ;
6. un premier compte administrateur et un profil actif avec rôle admin, en suivant `supabase/bootstrap/first-admin.sql` ;
7. l'URL du site et les redirections Auth configurées, ainsi qu'un SMTP testé pour les invitations et réinitialisations ;
8. la configuration de l'entreprise depuis l'espace administrateur ;
9. un domaine et les origines autorisées pour les demandes publiques.

### Secrets de la fonction de formulaire public

La fonction `public-intake` exige :
- `PUBLIC_SITE_ORIGINS` : liste exacte des origines autorisées, séparées par des virgules ;
- `PUBLIC_INTAKE_RATE_LIMIT_SALT` : secret aléatoire unique par installation.

Les valeurs doivent être définies dans les secrets Supabase Edge Functions, jamais dans le navigateur, les variables `VITE_*` ou le dépôt. Les variables système `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` restent côté serveur. Sans les secrets obligatoires ou sans origine autorisée, le formulaire refuse l'envoi.

La procédure détaillée est documentée dans le README.

## 4. Limites connues — ne pas annoncer comme terminées

### 4.1 Référencement SEO

- Les loaders des dix routes publiques appellent la RPC publique `get_public_site_content()` et transmettent le titre et la description administrés à la génération des métadonnées de route.
- Les métadonnées personnalisées peuvent ainsi figurer dans le HTML initial côté serveur ; en cas d'absence de configuration Supabase ou d'erreur RPC, chaque route conserve des métadonnées génériques et ne bloque pas son rendu.
- Les blocs éditoriaux et le profil public complet sont encore chargés/hydratés côté navigateur dans `PublicLayout`. Le rendu SSR du corps éditorial, des images et de toutes les données de navigation reste une amélioration SEO/performance possible.
- Vérifier les balises réelles dans le HTML publié et les aperçus sociaux de chaque domaine après déploiement.

### 4.2 Fiscalité et facturation

- L'émission définitive des factures reste volontairement bloquée tant que les informations légales et fiscales requises ne sont pas confirmées.
- Le projet de facture et le PDF de brouillon ne constituent pas une facture fiscale émise.
- Les paiements, avoirs et certaines obligations de facturation électronique ne sont pas encore un cycle complet.
- Le moteur actuel ne couvre pas toutes les combinaisons fiscales possibles (taxes composées, retenues, exonérations, taxes locales, règles propres à chaque pays).
- Les taux configurés doivent être validés par l'entreprise avec un professionnel compétent dans son pays.
- Le portail client ne doit jamais présenter le HT comme un TTC lorsque le taux d'une ligne est absent. La migration `20261210130000_client_quote_tax_totals_require_explicit_rates.sql` et l'affichage « TTC non calculé » sont préparés ; la migration n'a pas été appliquée à `teko-test`.

### 4.3 Rentabilité dans la devise de l'entreprise

Les agrégats de rentabilité utilisent la devise de base configurée dans `company_settings.currency`. Les devis acceptés dans d'autres devises restent visibles dans des totaux commerciaux séparés, sans conversion implicite. Les pièces, frais directs et taux horaires dont la devise diffère de la devise de l'entreprise sont exclus des agrégats correspondants et rendent la contribution de l'intervention incomplète. Les exports hebdomadaires affichent la devise configurée. Si aucune devise de base n'est renseignée, les exports sont désactivés et un avertissement est affiché. Il n'y a pas de conversion automatique entre devises.

### 4.4 Informations légales et confidentialité

Les pages légales peuvent être administrées, mais chaque entreprise doit renseigner et valider ses propres mentions : éditeur, adresse, responsable de traitement, hébergeur, prestataires, finalités, bases juridiques, durées de conservation, droits et contacts. Les textes génériques d'attente ne remplacent pas une politique juridique validée. Ne jamais inventer ces données.

### 4.5 Images et stockage

Les blocs vitrine acceptent des URL d'images HTTPS. Le téléversement sécurisé de fichiers vers un espace de stockage privé/public géré par l'application reste à réaliser ; ne pas promettre un gestionnaire de médias complet.

## 4.6 Valeurs de marque par défaut

Le fichier `supabase/migrations/20261210120000_neutral_public_brand_defaults.sql` définit une palette neutre pour les installations créées à partir de l'ensemble actuel des migrations. Il modifie les valeurs par défaut des colonnes et les replis de la RPC, sans mettre à jour les valeurs déjà enregistrées d'une entreprise.

**Cette migration est préparée dans le dépôt, mais n'a pas été appliquée au projet Supabase `teko-test`.** Ne pas l'appliquer à ce projet sans accord explicite. Les couleurs WANDA FROID déjà enregistrées restent inchangées.


### 4.7 Écart entre le dépôt et le projet Supabase actuellement utilisé

Le dépôt main contient 171 migrations et les 171 versions correspondantes sont enregistrées dans teko-test : aucune migration du dépôt ne reste en attente. Le projet Supabase est ACTIVE_HEALTHY. Les tables contiennent actuellement un seul profil administrateur et un rôle, mais aucun client, équipement, intervention, devis, facture ni demande publique. Dix pages vitrine et une ligne de paramètres entreprise existent. Les tests avec de vrais dossiers métier et plusieurs comptes Auth restent donc à réaliser ; aucune donnée de démonstration n'a été injectée dans la base réelle.

La fonction admin-user-management est déployée en version 36. Les cinq Edge Functions sont actives et leurs fichiers index.ts distants ont été comparés aux fichiers main : les cinq contenus correspondent exactement.


### 4.8 Constats supplémentaires du contrôle global

- Le contrôle SQL ne trouve aucune table publique sans RLS activé ou sans politique déclarée. Cela vérifie la présence du mécanisme, pas la justesse de chaque autorisation ; les tests d'isolement par rôle et par client avec de vraies sessions restent obligatoires.
- Le contrôle de sécurité Supabase remonte deux fonctions SECURITY DEFINER exécutables par anon, quatre exécutables par authenticated et la protection des mots de passe compromis désactivée. Les RPC de vitrine sont publiques par conception et doivent être limitées à des champs publics ; les autres fonctions doivent conserver leurs contrôles internes d'identité active et de rôle. Les privilèges exacts et la configuration Auth restent à valider avant production.
- Le contrôle de performance remonte 26 clés étrangères sans index, 16 avertissements de réévaluation de fonctions Auth dans les politiques RLS et 101 index non utilisés. Les index non utilisés ne doivent pas être supprimés sans mesure réelle de charge ; les clés étrangères et politiques doivent être revues par priorité.
- ESLint passe sans erreur et signale maintenant 132 avertissements (types any, Fast Refresh et regex principalement), contre 138 avant correction des deux dépendances de hooks React. Le seuil CI reste fixé à 140 avertissements ; une marge de huit avertissements demeure.
- GitHub signale la dépréciation de Node.js 20 dans certaines actions du workflow et des avertissements de dépendances Deno. À planifier pour éviter une future rupture CI.
- La configuration réelle des secrets PUBLIC_SITE_ORIGINS, PUBLIC_INTAKE_RATE_LIMIT_SALT, de l'envoi d'e-mails et du SMTP n'est pas vérifiable par la seule comparaison du code ; le formulaire public et les e-mails ne sont donc pas certifiés en conditions réelles.

## 5. Vérifications déjà passées

Les workflows CI du dépôt exécutent désormais :
- contrôle des 171 migrations SQL du dépôt : noms conformes, versions uniques et ordre chronologique ;
- garde-fou statique sur les formulaires et opérations principales de 11 modules métier (création, modification, suppression ou RPC selon le module) ;
- vérification Deno des Edge Functions ;
- contrôle automatique des identifiants WANDA FROID, des chemins de logos spécifiques et des fuseaux horaires fixes dans le code actif ;
- ESLint ;
- tests unitaires ;
- build ;
- tests navigateur Playwright multi-rôles, avec scénarios supplémentaires sur un viewport mobile de 390 × 844 ;
- 61 scénarios navigateur : navigation par rôle, restrictions d'accès, tableaux de bord administrateur et technicien, boîte de réception des demandes publiques pour administrateur et secrétaire, huit rubriques client, dix pages publiques, création d'un client simulée, transmission du formulaire public simulée, accès aux devis/factures par la secrétaire, refus d'accès du technicien et redirections des documents/anciens liens terrain ;
- contrôle statique empêchant un employé non autorisé d'exporter un rapport d'intervention ;
- parcours mobile sans connexion sur les dix pages publiques, avec contrôle du titre principal, des erreurs JavaScript et du débordement horizontal ;
- navigation de la vitrine vers la vraie route de connexion, puis vers la récupération du mot de passe (navigation contrôlée, sans envoi réel d'e-mail).

Le workflow CI 48540011089 a réussi le 10 décembre 2026 : les 171 migrations du dépôt ont été appliquées sur une instance Supabase locale vierge, puis le schéma public,private a passé supabase db lint. Le même workflow a validé les cinq Edge Functions avec Deno, les garde-fous statiques, ESLint (0 erreur, 132 avertissements), 65 tests unitaires dans 11 fichiers, les builds et 61 scénarios Playwright multi-rôles. Les deux avertissements de dépendances React useEffect identifiés dans les checklists et le suivi des devis ont été corrigés ; le nombre total d'avertissements ESLint est passé de 138 à 132. Les tests navigateur interceptent les appels Supabase et simulent les réponses : ils vérifient les écrans, les permissions d'interface, la création client et le transfert du formulaire, mais ne prouvent pas que les écritures réussissent dans la base cloud réelle.

Le projet Supabase teko-test est synchronisé : statut ACTIVE_HEALTHY, 171 migrations enregistrées et aucune en attente. Les cinq Edge Functions sont actives et leur source distante correspond au dépôt main. Le projet Lovable connecté pointe sur le commit c9b8bcb34068bd8934a970d09bd2113fe08f5f57 ; l'aperçu à utiliser reste l'adresse id-preview--..., pas l'ancien id-preview-1--....

Les anciens pipelines restent un historique ; le contrôle de référence est `48537858301` et couvre 171 migrations sur une base locale vierge.

Les tests navigateur utilisent des réponses Supabase contrôlées ; ils ne prouvent pas à eux seuls qu'une nouvelle installation Supabase indépendante fonctionne réellement.

## 6. Contrôles encore obligatoires avant déclaration « prêt »

- [x] Terminer la CI des dernières modifications de rentabilité et vérifier les jobs du pipeline, y compris le scénario mobile.
- [x] Retirer les identifiants WANDA FROID des parcours actifs contrôlés et ajouter un garde-fou CI pour empêcher leur réintroduction.
- [x] Contrôler les 171 migrations du dépôt et confirmer que les 171 versions correspondantes sont enregistrées dans teko-test.
- [x] Ajouter un garde-fou CI sur les opérations de base des 11 modules métier ; ce contrôle est statique et ne prouve pas les écritures réelles.
- [x] Parcourir les dix pages publiques sur un viewport mobile Playwright et contrôler les erreurs JavaScript et débordements.
- [x] Vérifier par Playwright les 61 scénarios de navigation, restrictions d'accès et formulaires simulés, y compris les tableaux de bord, la boîte de réception des demandes, les huit rubriques du portail client, les documents et les redirections.
- [x] Corriger le blocage d'accès à l'éditeur du site vitrine pour l'administrateur.
- [x] Corriger et tester les redirections des rubriques Documents et des anciens liens terrain pour éviter leur blocage par le contrôle de fonctionnalités.
- [x] Corriger le code source de l'export des rapports pour limiter les droits aux administrateurs, secrétaires et techniciens affectés ; le rôle employé est exclu. La version Edge Function active doit encore être comparée au code et redéployée si nécessaire.
- [x] Appliquer les 171 migrations sur une instance Supabase locale vierge et contrôler le schéma public,private avec supabase db lint (workflow 48538348752, réussite le 10 décembre 2026).
- [ ] Tester une installation vierge sur un projet Supabase cloud distinct, sans toucher aux données de `teko-test` (aucune branche payante n'a été créée).
- [ ] Créer le premier administrateur avec `supabase/bootstrap/first-admin.sql`, puis vérifier une connexion réelle.
- [ ] Configurer une entreprise fictive et vérifier son identité sur la vitrine, la connexion, l'ERP, le portail client, les devis, les rapports et les PDF.
- [ ] Tester les cinq rôles et les comptes multi-rôles avec de vraies sessions Auth et les règles RLS ; les 61 scénarios Playwright utilisent des identités et réponses Supabase simulées.
- [x] Déployer admin-user-management en version 36 et comparer les cinq Edge Functions actives au dépôt : leurs fichiers index.ts correspondent exactement.
- [ ] Tester l'envoi réel du formulaire public avec ses secrets et domaines autorisés ; le test CI ne fait qu'une simulation.
- [ ] Vérifier la création d'une demande publique dans l'ERP, puis les créations, modifications, affectations, absences, interventions et rapports sur des données de test.
- [x] Charger les titres et descriptions SEO configurés dans les métadonnées des routes côté serveur ; il reste à vérifier le HTML publié.
- [ ] Vérifier le rendu du contenu éditorial complet, encore hydraté côté navigateur, et contrôler les aperçus sociaux.
- [ ] Tester sur de vrais ordinateurs et téléphones, navigation clavier, formulaires, liens, images et erreurs réseau. Les tests mobiles Playwright ne remplacent pas ces essais physiques.
- [ ] Faire valider les informations légales/fiscales et la politique de confidentialité propres à l'entreprise.
- [ ] Vérifier l'hébergement réel, le domaine, HTTPS, les sauvegardes et la restauration.
- [x] Appliquer les 12 migrations initialement en attente et la migration corrective RLS 20261210180000 sur teko-test, sans réinitialiser les données.
- [x] Vérifier que les migrations de palette neutre et de consolidation RLS sont appliquées et que les couleurs WANDA FROID déjà enregistrées sont conservées.

## 7. Règles de protection des données existantes

- Ne pas supprimer, réinitialiser ou vider le projet Supabase `teko-test`.
- Ne pas modifier les données métier WANDA FROID pendant les essais de portabilité.
- Toute démonstration d'une nouvelle entreprise doit se faire sur une instance de test séparée.
- Ne pas appliquer de migration future sans accord explicite.
- Ne jamais exposer de clé service-role, de mot de passe ou de secret serveur au navigateur.

## 8. Critère de fin compréhensible

Le système ne sera déclaré **terminé et prêt à être remis** que lorsque les contrôles obligatoires de la section 6 auront été passés ou, pour les éléments qui dépendent d'informations que seule l'entreprise peut fournir, clairement identifiés et validés par l'utilisateur. Une CI verte seule ne suffit pas à prouver une mise en production complète.
