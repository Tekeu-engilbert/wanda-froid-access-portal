# Phase 4 — Projets de factures

## Périmètre livré
- Table `invoices` et `invoice_items`, RLS activée et accès réservé aux comptes actifs admin/secrétaire.
- Création transactionnelle via `create_invoice_draft_from_quote`, uniquement depuis un devis accepté comportant au moins une ligne.
- Une seule facture projet par devis source (contrainte unique).
- Copie atomique des lignes, quantités, unités, prix, remises et devise ; total HT calculé en base.
- Référence `PROJET-AAAA-NNNNNN` explicitement interne, pas une numérotation fiscale.
- Interface connectée : liste, échéance facultative, sélection du devis accepté, consultation, impression.
- Le mode démo conserve un aperçu fictif séparé.

## Garde-fous
- Statut limité à `brouillon` par contrainte SQL.
- Aucun bouton d'émission, d'envoi, de paiement ou de lettrage.
- Aucun taux de TVA, taxe, pénalité ou délai légal présumé.
- Aucune donnée bancaire ou identité légale fictive ajoutée au document.
- Privilèges SQL limités : pas de mise à jour des factures et pas de modification des lignes après création via l'interface.
- RLS activée sur les deux tables ; aucune permission anon.

## Vérifications / limites
- Vérification SQL des privilèges : lecture facture autorisée à authenticated, mise à jour facture refusée, exécution RPC autorisée.
- Le flux réel nécessite des comptes Supabase admin/secrétaire actifs et des devis acceptés ; aucun compte de test n'était provisionné lors de l'intégration.
- Les tests navigateur de bout en bout et la validation fiscale restent à faire.
- Identité fournie par le dirigeant : WANDA FROID, France, NAF 43.22B, SIREN 130953920, SIRET 13095392000019, TVA FR35130953920. Ces identifiants sont enregistrés comme données déclarées, non vérifiées par consultation du registre.
- Avant l'émission définitive, compléter l'adresse du siège, la forme juridique, le capital social si applicable, le régime et les taux de TVA selon les opérations, les conditions d'escompte, les pénalités de retard et les modalités de paiement.
- Le SQL est exécuté sur le projet de test `teko-test`. La migration versionnée dans le dépôt doit être réconciliée avec l'historique existant avant tout déploiement CLI automatique.


## Traçabilité du rapport d’intervention — 7 décembre 2026
- Lorsqu’un projet de facture provient d’un devis lié à une intervention, la fiche de facture recherche le rapport validé associé à cette intervention.
- Le rappel du rapport (diagnostic, travaux, pièces, recommandations) est affiché comme contexte de traçabilité ; il ne modifie pas les lignes, montants, TVA ou totaux copiés depuis le devis.
- Sans intervention associée ou sans rapport validé, aucun contenu de rapport n’est ajouté.

## Suivi des projets — 8 décembre 2026
- La page présente des indicateurs distincts pour les brouillons actifs, les échéances indicatives dépassées, les échéances dans les sept jours et les projets sans échéance.
- Les échéances de brouillons ne sont jamais qualifiées d'impayés.
- La liste des projets affiche la référence interne, le statut brouillon et l'échéance éventuelle.
- Une aide-mémoire visible rappelle les informations encore absentes des paramètres avant toute émission : siège social, forme juridique, régime de TVA et conditions de paiement.
- Ces indicateurs ne constituent ni une émission de facture, ni un registre de paiements, ni une validation juridique ou fiscale.


## Renforcement de sécurité — 8 décembre 2026
- La création d'un projet de facture est désormais réalisée par une fonction privée contrôlée : compte actif, rôle admin/secrétaire, devis accepté, non archivé, avec au moins une ligne.
- Les insertions directes dans `invoices` et `invoice_items`, ainsi que les modifications/suppressions directes de lignes, sont retirées aux utilisateurs authentifiés. La RPC reste le seul point d'entrée de création.
- La fonction publique `create_invoice_draft_from_quote` reste `SECURITY INVOKER` et délègue à une fonction privée `SECURITY DEFINER` à `search_path` vide, avec contrôle explicite de l'utilisateur et de ses rôles.
- L'archivage et la restauration des projets sont horodatés par PostgreSQL ; `archived_by` est imposé à l'identifiant de la session authentifiée et ne peut pas être choisi par le navigateur.
- Les snapshots de versions restent générés automatiquement par les triggers sur la facture et ses lignes. Les versions ne sont pas modifiables par l'API client.
- Aucun projet, ligne ou snapshot fictif n'a été créé pour tester en production ; la vérification des droits et des triggers a été faite par inspection SQL.

## Audit de préparation à l’émission — 8 décembre 2026
- Le schéma SQL impose actuellement `invoices.status = 'brouillon'` par contrainte CHECK. Il ne comporte pas de numéro fiscal, de date d’émission définitive, de date de paiement ni de statut de règlement.
- L’export serveur vérifie le statut brouillon avant de générer le PDF. Le document est intitulé « PROJET DE FACTURE », affiche « PROJET — BROUILLON NON FISCAL — NON ÉMIS » et rappelle qu’il ne constitue pas une facture fiscale ni une preuve de paiement.
- La table de paramètres indique actuellement `fiscal_information_confirmed = false`, `profile_completed = false` et `vat_status = 'a_confirmer'`. L’adresse du siège, le code postal, la ville, la forme juridique, le régime fiscal et les conditions de paiement sont absents. Aucun de ces champs n’a été rempli avec une valeur inventée.
- Aucun module/table de paiements ou d’avoirs n’a été identifié dans le schéma audité. Les échéances de projets restent indicatives et ne doivent pas être assimilées à des créances émises ou à des impayés.
- Aucune procédure d’émission définitive ne doit être ajoutée avant validation des mentions légales et fiscales applicables, des règles de TVA, de la numérotation chronologique, de l’archivage légal et du processus de correction par avoir.
- Vérification de données : zéro facture, zéro ligne de facture et zéro snapshot de facture présents au moment de l’audit. Aucun jeu de données fictif n’a été créé.

## Sécurisation de la fiche entreprise — 8 décembre 2026
- La vue `company_document_profile` utilise désormais `security_invoker = true` : les droits et la RLS de l’appelant s’appliquent.
- Les comptes actifs admin/secrétaire peuvent consulter les seules colonnes de profil nécessaires aux documents ; la lecture générale de `company_settings` a été retirée.
- Les colonnes `bank_name`, `iban` et `bic` ne sont plus lisibles directement par le rôle `authenticated`.
- L’écran administrateur lit les coordonnées bancaires via `get_company_bank_details`, wrapper `SECURITY INVOKER` appelant une fonction privée `SECURITY DEFINER` qui contrôle explicitement une session active et le rôle admin.
- L’enregistrement de l’écran de paramètres utilise une mise à jour de la ligne singleton existante, sans `upsert` qui nécessiterait la lecture des colonnes bancaires.
- La migration effective Supabase est `20261208165845_company_settings_view_security_and_bank_rpc`. Les coordonnées bancaires restent absentes du journal d’audit.
- Les tables privées `equipment_fluid_change_log` et `public_intake_rate_limits` conservent leurs privilèges SQL réservés à `postgres` et disposent maintenant de policies explicites de refus pour `anon` et `authenticated`. Les fonctions internes propriétaires restent le seul chemin d’accès applicatif prévu.
- La confirmation fiscale est maintenant protégée aussi par une contrainte SQL : elle ne peut pas être activée tant que la dénomination, l’adresse du siège, le code postal, la ville, la forme juridique, le SIREN, le SIRET, le régime fiscal et le statut TVA ne sont pas renseignés. L’interface applique le même prérequis avant d’autoriser la case de confirmation.
- Migration effective : `20261208170055_company_fiscal_confirmation_requires_complete_identity`. La ligne de paramètres actuelle reste non confirmée ; aucune donnée manquante n’a été remplie.

## Dernier contrôle de sécurité Auth — 8 décembre 2026
- Après correction de la vue company_document_profile et ajout des policies de refus sur les tables privées, le contrôle Supabase ne signale plus ces trois éléments.
- Le seul avertissement sécurité restant dans le contrôle Auth/Database est la protection des mots de passe compromis désactivée.
- La documentation Supabase indique que cette protection interroge l'API Pwned Passwords de Have I Been Pwned et qu'elle est disponible sur les projets Supabase Pro et supérieurs.
- Aucun outil de cette session ne permet de modifier directement le paramétrage Auth hébergé. Ne pas prétendre que le réglage est activé : l'administrateur du projet doit ouvrir Authentication → Sign In / Providers → Email (Auth settings), puis activer « Leaked password protection » si l'offre du projet le permet.
- Une fois le réglage effectué, relancer le contrôle de sécurité Supabase. Aucun mot de passe utilisateur n'a été lu ou modifié.

## Préparation du registre des règlements et des avoirs — 8 décembre 2026
### État constaté
- Le schéma public contient les tables `invoices`, `invoice_items`, `quotes`, `quote_items` et `commercial_document_versions`.
- Aucune table dédiée aux paiements, aux allocations de paiement ou aux avoirs n'existe actuellement.
- La table `invoices` ne possède ni numéro fiscal, ni date d'émission, ni date de paiement, ni montant réglé, ni statut de solde.
- La contrainte actuelle maintient chaque facture au statut `brouillon`. La référence `internal_reference` est une référence de projet et ne doit jamais être réutilisée comme numéro fiscal.
- Les échéances des projets sont des dates de travail indicatives. Elles ne créent pas de créance comptable et ne permettent pas de calculer des impayés.
- Aucun enregistrement de paiement ou d'avoir ne doit être simulé pour peupler les écrans ou tester les parcours en environnement de production.

### Architecture cible, non déployée
- Séparer les documents fiscaux émis des projets internes. Une facture émise doit conserver un instantané immuable de l'identité entreprise, du client, des lignes, des taux de TVA, des totaux, des mentions et de la date/heure d'émission.
- Prévoir un registre de paiements indépendant du document, avec date effective, montant positif, devise, moyen, référence externe facultative, auteur et horodatage. Les références bancaires et justificatifs ne doivent pas être publiés par défaut.
- Prévoir une table d'affectation des règlements afin de permettre plusieurs paiements pour une facture et, si les règles métier le valident, un règlement réparti entre plusieurs factures. Chaque affectation doit être bornée par le montant disponible du paiement et le solde restant du document.
- Les statuts de règlement (non réglée, partiellement réglée, réglée, trop-perçu à traiter) doivent être dérivés des montants émis et des affectations validées, jamais modifiés manuellement dans le navigateur.
- Un avoir doit être un document distinct, lié à la facture d'origine, avec ses propres lignes et totaux négatifs ou un modèle de montant de correction strictement défini. Il ne doit jamais réécrire ni supprimer la facture d'origine. La validation doit empêcher qu'un cumul d'avoirs dépasse le montant corrigible de la facture, selon les règles à confirmer.
- Les écritures de paiement validées et les documents émis doivent être corrigés par une opération compensatrice traçable, pas par suppression ou modification silencieuse.
- Les permissions doivent être distinctes : consultation, saisie d'un règlement, validation d'un règlement, création d'un avoir, validation d'un avoir et émission fiscale. Les rôles autorisés restent à confirmer avant migration.
- Toutes les nouvelles tables exposées devront avoir RLS activée, des privilèges minimaux et des policies fondées sur le compte actif et le rôle métier. Les opérations sensibles devront passer par des fonctions contrôlées côté base.
- Les snapshots documentaires et le journal d'audit devront conserver l'auteur et l'horodatage, sans inclure les IBAN/BIC ou données bancaires sensibles dans les journaux.

### Conditions préalables à toute mise en œuvre
- Validation des mentions fiscales et légales de WANDA FROID, de la configuration TVA et des conditions de paiement.
- Validation du processus métier : paiement partiel, acompte, trop-perçu, remboursement, mode de règlement, rapprochement et autorité de validation.
- Validation du traitement des avoirs : motif, référence à la facture, correction totale/partielle, avoir d'avoir et archivage.
- Validation des rôles pouvant saisir, vérifier et valider ces opérations.
- Tests automatisés des limites de montant, doubles soumissions, concurrence, arrondis, devises, droits RLS et traçabilité avant toute activation.

### Décision de sécurité
- Aucun schéma de paiement/avoir n'a été créé dans cette étape : les règles métier et fiscales ne sont pas encore confirmées.
- Aucun écran ne doit afficher un montant « payé », « restant dû » ou « impayé » tant qu'il n'est pas calculé à partir d'une facture effectivement émise et de règlements validés.
- L'émission fiscale reste bloquée par les garde-fous existants tant que les informations légales et fiscales ne sont pas complètes et confirmées.
