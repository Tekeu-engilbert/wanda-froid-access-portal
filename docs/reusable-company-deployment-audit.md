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

### 4.3 Rentabilité multi-devises

La rentabilité opérationnelle reste limitée aux agrégats EUR. Les coûts exprimés dans une autre devise sont exclus des sommes EUR et signalés comme incomplets. Il n'y a pas de conversion implicite. Les contributions en XAF ou dans une autre devise ne sont donc pas encore calculées de manière consolidée.

### 4.4 Informations légales et confidentialité

Les pages légales peuvent être administrées, mais chaque entreprise doit renseigner et valider ses propres mentions : éditeur, adresse, responsable de traitement, hébergeur, prestataires, finalités, bases juridiques, durées de conservation, droits et contacts. Les textes génériques d'attente ne remplacent pas une politique juridique validée. Ne jamais inventer ces données.

### 4.5 Images et stockage

Les blocs vitrine acceptent des URL d'images HTTPS. Le téléversement sécurisé de fichiers vers un espace de stockage privé/public géré par l'application reste à réaliser ; ne pas promettre un gestionnaire de médias complet.

## 4.6 Valeurs de marque par défaut

Le fichier `supabase/migrations/20261210120000_neutral_public_brand_defaults.sql` définit une palette neutre pour les installations créées à partir de l'ensemble actuel des migrations. Il modifie les valeurs par défaut des colonnes et les replis de la RPC, sans mettre à jour les valeurs déjà enregistrées d'une entreprise.

**Cette migration est préparée dans le dépôt, mais n'a pas été appliquée au projet Supabase `teko-test`.** Ne pas l'appliquer à ce projet sans accord explicite. Les couleurs WANDA FROID déjà enregistrées restent inchangées.

## 5. Vérifications déjà passées

Les workflows CI du dépôt exécutent :
- vérification des Edge Functions ;
- ESLint ;
- tests unitaires ;
- build ;
- tests navigateur Playwright multi-rôles.

Les exécutions des commits de gestion éditoriale des pages (dont les pages d'accueil, services et audiences) ont réussi, y compris les tests navigateur multi-rôles.

Le commit de correction du formulaire public et le commit de correction des textes génériques sont en cours de validation CI au moment de cette mise à jour documentaire. Ne pas annoncer leur réussite avant la fin de tous les jobs.

Les tests navigateur multi-rôles utilisent des réponses Supabase contrôlées ; ils ne prouvent pas à eux seuls qu'une nouvelle installation Supabase indépendante fonctionne réellement.

## 6. Contrôles encore obligatoires avant déclaration « prêt »

- [ ] Terminer la CI du dernier commit et vérifier tous les jobs.
- [ ] Faire un inventaire final des noms, URL, logos, identifiants et valeurs propres à WANDA FROID qui resteraient codés en dur dans les parcours actifs.
- [ ] Tester une installation vierge sur un projet Supabase distinct, sans toucher au projet `teko-test`.
- [ ] Créer un compte administrateur sur cette instance propre et terminer l'assistant/configuration initiale.
- [ ] Configurer une entreprise fictive et vérifier l'affichage de son identité sur la vitrine, l'ERP, les devis, les rapports et les PDF.
- [ ] Tester les cinq rôles et les comptes multi-rôles avec de vraies sessions Auth et les règles RLS.
- [ ] Tester l'envoi réel du formulaire public avec les secrets et domaines autorisés, puis vérifier la création de la demande dans l'ERP.
- [ ] Vérifier les créations, modifications, affectations, absences, interventions et rapports sur des données de test.
- [ ] Finaliser le SEO côté serveur et contrôler les balises HTML initiales.
- [ ] Tester ordinateur et téléphone, navigation clavier, formulaires, liens, images et erreurs réseau.
- [ ] Faire valider les informations légales/fiscales et la politique de confidentialité propres à l'entreprise.
- [ ] Vérifier hébergement réel, domaine, HTTPS, sauvegardes et restauration.

## 7. Règles de protection des données existantes

- Ne pas supprimer, réinitialiser ou vider le projet Supabase `teko-test`.
- Ne pas modifier les données métier WANDA FROID pendant les essais de portabilité.
- Toute démonstration d'une nouvelle entreprise doit se faire sur une instance de test séparée.
- Ne pas appliquer de migration future sans accord explicite.
- Ne jamais exposer de clé service-role, de mot de passe ou de secret serveur au navigateur.

## 8. Critère de fin compréhensible

Le système ne sera déclaré **terminé et prêt à être remis** que lorsque les contrôles obligatoires de la section 6 auront été passés ou, pour les éléments qui dépendent d'informations que seule l'entreprise peut fournir, clairement identifiés et validés par l'utilisateur. Une CI verte seule ne suffit pas à prouver une mise en production complète.
