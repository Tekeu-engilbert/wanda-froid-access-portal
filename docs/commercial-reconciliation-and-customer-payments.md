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

## Contrôle de préparation du dossier entreprise — 9 décembre 2026

La page Factures affiche désormais un contrôle détaillé du profil documentaire sécurisé :
- les champs requis pour la confirmation fiscale sont contrôlés individuellement ;
- les éléments complémentaires à vérifier avant une future émission sont séparés des champs bloquants ;
- une erreur de lecture ou l'absence de profil est explicitement signalée ;
- le message rappelle que même un profil complet ne déclenche pas l'émission : le cycle fiscal n'est pas encore implémenté.

Les règles de préparation sont centralisées dans `src/lib/company-fiscal-readiness.ts` et couvertes par des tests unitaires : profil complet, statut TVA à confirmer, confirmation explicite manquante, adresse incomplète, éléments complémentaires manquants et profil absent.

### État constaté dans `company_settings`

Le profil actif contient la dénomination WANDA FROID, le pays France, le code NAF 43.22B, le SIREN 130953920, le SIRET 13095392000019, le numéro de TVA FR35130953920, la devise EUR et le fuseau Europe/Paris. L'adresse du siège, le code postal, la ville, la forme juridique et le régime fiscal ne sont pas renseignés. La situation TVA reste `a_confirmer` et `fiscal_information_confirmed` est à `false`.

Aucune de ces informations manquantes n'a été inventée ou modifiée. L'émission fiscale demeure désactivée.


## Conservation des taux de TVA dans les projets de facture — 9 décembre 2026

L'audit a révélé que les lignes de devis possédaient un taux de TVA et des montants HT/TVA/TTC, mais que les lignes de facture ne conservaient que le HT. La création d'un projet de facture perdait donc le taux du devis accepté.

La migration `20261209195000_invoice_vat_snapshots.sql` corrige cette perte :
- `invoice_items.tax_rate` conserve le taux issu de la ligne du devis ;
- `line_tax_amount` et `line_total_ttc` sont calculés par PostgreSQL et restent NULL si le taux n'est pas renseigné ;
- le RPC de création copie le taux source sans inventer de taux à 0 % ;
- les projets déjà existants restent non classés fiscalement : aucune TVA rétroactive n'est supposée.

La page Factures affiche désormais le taux et les montants de TVA/TTC uniquement quand toutes les lignes disposent d'un taux. Sinon, elle indique clairement que le TTC n'est pas calculable. L'export PDF des projets suit la même règle.

Cela ne permet toujours pas l'émission fiscale : le statut des factures reste limité à `brouillon`, le profil d'entreprise n'est pas confirmé et le workflow de facture émise n'est pas activé. Aucun encaissement ni chiffre d'affaires facturé n'est créé par cette amélioration.


## Prévisualisation serveur avant émission — contrôle en lecture seule

Le RPC `preview_customer_invoice_issue(uuid)` est réservé aux profils actifs admin/secrétariat et utilise `SECURITY INVOKER`. Il contrôle côté serveur le brouillon, l'absence d'archivage, le devis accepté, le client actif et son adresse de facturation, les lignes, les taux de TVA, la devise EUR et les champs requis du profil entreprise sécurisé.

Il renvoie séparément les blocages de préparation propres au document, les avertissements complémentaires et les blocages structurels qui empêchent encore toute émission dans cette version.

La page Factures permet de lancer cette vérification sur le projet sélectionné. Elle n'attribue aucun numéro fiscal, ne change aucun statut, ne fige pas le document et ne crée aucun paiement. Même si les contrôles de préparation passent, `issuance_enabled` reste explicitement à `false` tant que le workflow officiel n'est pas livré.


## Durcissement du contrôle de préparation — cohérence devis/client

La migration `20261209201500_harden_customer_invoice_issue_preview.sql` ajoute deux contrôles côté serveur :
- le client du projet de facture doit rester identique au client du devis accepté ;
- le profil documentaire doit confirmer le pays France et la devise EUR.

Le contrôle vérifie aussi que le client est actif et que son adresse de facturation est renseignée. La vue `company_document_profile` a été vérifiée en `security_invoker=true`, avec lecture autorisée aux profils authentifiés actifs et refusée à `anon`. Le RPC reste `SECURITY INVOKER` et ne renvoie aucun champ bancaire ou détail privé du profil.

Ces contrôles ne modifient aucun document et ne rendent pas l'émission disponible.


## Récapitulatif de TVA par taux sur les projets

Lorsque toutes les lignes d'un projet de facture possèdent un taux confirmé, l'écran Factures et le PDF affichent maintenant le récapitulatif par taux : base HT et montant de TVA pour chaque taux distinct, puis total TVA et total TTC indicatifs. Les lignes sans taux continuent de bloquer le calcul global TTC ; aucun taux implicite n'est appliqué.

Ces montants sont des aides de préparation issues du devis accepté, pas une validation fiscale ni une émission.


## Audit de sécurité du cycle de brouillon — 9 décembre 2026

Un contrôle direct des privilèges PostgreSQL, politiques RLS et déclencheurs a été réalisé sur `invoices`, `invoice_items`, `commercial_document_versions` et `audit_log`.

Constats vérifiés sur le projet Supabase :
- `invoices` est protégée par RLS ; les profils authentifiés ne disposent pas de suppression directe et leurs seuls champs modifiables directement sont `archived_at` et `archived_by`, avec horodatage et acteur imposés par le déclencheur serveur ;
- la création d'un projet de facture passe par la RPC contrôlée qui vérifie le devis accepté, non archivé, le client source et l'absence de projet déjà lié ;
- les champs d'identité du projet (devis source, client, devise, statut, dates et référence interne) ne sont pas directement modifiables par le client applicatif ;
- les écritures directes authentifiées sur `invoice_items` sont révoquées ; les lignes sont créées par le chemin contrôlé côté serveur et les politiques RLS ne permettent pas de modifier les lignes d'un document non brouillon ;
- `commercial_document_versions` est lisible par les profils actifs admin/secrétariat, mais aucune permission INSERT/UPDATE/DELETE n'est accordée aux rôles authentifiés ; les snapshots sont produits par le déclencheur privé `private.snapshot_commercial_document()` ;
- `audit_log` reste en lecture admin seulement. Il n'existe pas encore de journal d'émission de facture client, ce qui confirme que le workflow fiscal ne doit pas être activé.

Le contrôle des avis de sécurité Supabase n'a relevé qu'un avertissement déjà connu : la protection Auth contre les mots de passe compromis est désactivée. Aucun nouvel avertissement de sécurité lié aux factures n'a été détecté.

### Limites maintenues volontairement

Les snapshots de versions conservent l'évolution des brouillons ; ils ne remplacent pas un futur événement d'émission immuable. Aucun numéro fiscal, statut émis, PDF fiscal figé, encaissement client ou avoir client n'est créé. L'étape d'émission reste bloquée jusqu'à validation des informations juridiques manquantes et livraison du workflow complet.


## Audit complémentaire des lignes et exports PDF — 9 décembre 2026

Le contrôle a été étendu aux lignes de facture et à la fonction Edge d'export.

- Les lignes `invoice_items` sont protégées par RLS : lecture réservée aux profils actifs admin/secrétariat ; les politiques d'écriture sont limitées aux factures au statut `brouillon`.
- Les privilèges SQL directs d'insertion, de modification et de suppression restent révoqués pour le rôle `authenticated`. La création initiale des lignes est effectuée dans la fonction privée contrôlée qui transforme un devis accepté.
- Les modifications de lignes déclenchent `private.snapshot_commercial_document()`. Cette fonction prend un verrou transactionnel par document et enregistre un instantané JSON du document et de ses lignes, avec un numéro de version séquentiel.
- L'export PDF vérifie le jeton d'authentification, le profil actif et le rôle admin/secrétariat avant de charger le document. Pour une facture, il refuse tout statut autre que `brouillon`.
- Le PDF de facture porte explicitement les mentions « PROJET — BROUILLON NON FISCAL — NON ÉMIS » et « AUCUNE PREUVE DE PAIEMENT ». Le nom du fichier reste une référence interne ; aucun numéro fiscal n'est attribué.
- Le PDF reprend les taux et montants de TVA des lignes lorsque disponibles, et précise que les totaux sont indicatifs. Si un taux manque, le TTC global n'est pas calculé.

### Conclusion de l'audit

Le modèle actuel fournit une piste de versions des brouillons et un export interne contrôlé. Il ne constitue pas encore un système d'émission : il manque toujours le gel immuable de la facture émise, l'identifiant fiscal définitif, le journal d'émission et de transmission, ainsi que le traitement des avoirs et règlements clients. Le workflow d'émission demeure donc désactivé.


### Vérification de l'isolation du portail client

Les politiques RLS actuelles de `invoices`, `invoice_items` et `commercial_document_versions` ne donnent aucune lecture directe au rôle client. Les projets de facture et leurs snapshots restent donc réservés aux profils actifs admin/secrétariat ; ils ne sont pas exposés dans le portail client par une politique générique.

La table `invoices` comporte une politique d'insertion réservée à l'équipe, mais les privilèges SQL directs d'insertion et de modification des champs métier sont révoqués pour `authenticated`. La politique RLS ne suffit donc pas à autoriser une écriture sans privilège SQL. Les seules colonnes de facture modifiables directement par ce rôle sont les champs d'archivage, eux-mêmes contrôlés par le déclencheur serveur.

Cette séparation doit être conservée lors de la future mise en place des factures émises : le portail client devra disposer d'une projection dédiée, qui ne publiera que les factures réellement émises et les données strictement nécessaires, jamais les brouillons internes.


## Contrôles du rapprochement opérationnel — 9 décembre 2026

Le panneau de rentabilité inclut maintenant des contrôles de cohérence du parcours opérationnel et commercial, en lecture seule :

- intervention terminée (détection par `completed_at` renseigné) sans rapport d'intervention validé ;
- rapport validé sans devis source associé via `quotes.source_intervention_report_id` ;
- devis accepté non archivé sans intervention liée ;
- devis accepté sans projet de facture associé ;
- devis accepté dont le projet de facture associé est archivé ;
- facture dont le client ou la devise ne correspond pas au devis source.

Les lectures sont paginées par lots de 500 lignes pour éviter la limite de réponse standard. Les contrôles n'effectuent aucune correction automatique et ne modifient aucune donnée. Les anomalies sont présentées comme des éléments à examiner, sans créer artificiellement un lien ni réactiver un document archivé.

### État de la base au moment du contrôle

Sur le projet Supabase `teko-test`, les tables `quotes`, `interventions`, `intervention_reports` et `invoices` contenaient chacune zéro ligne au moment de la vérification. Les compteurs d'anomalies à zéro sont donc uniquement un état initial vide ; ils ne prouvent pas que le cycle complet a été testé avec des données réelles. Un test métier de bout en bout restera nécessaire après création de données de recette représentatives.

Les statuts financiers restent inchangés : aucune facture client émise, aucun encaissement client, aucun impayé et aucun chiffre d'affaires facturé ne sont calculés par ce panneau.


### Tests automatisés du rapprochement

La logique des contrôles a été extraite dans `src/lib/commercial-reconciliation.ts` afin d'être testée indépendamment de l'interface et de la base. Le fichier `src/test/commercial-reconciliation.test.ts` couvre le parcours cohérent, les liens manquants, les interventions terminées sans rapport validé, les factures dont le devis source est introuvable, les documents archivés et le cas d'une base vide. Ces tests ne créent aucune donnée dans Supabase.

Une correction de robustesse accompagne cette extraction : les devis archivés sont également chargés pour vérifier les factures historiques et la cohérence de leur client/devise ; ils restent exclus des compteurs de devis actifs. Cela évite qu'un devis archivé fasse apparaître à tort une facture sans source.
