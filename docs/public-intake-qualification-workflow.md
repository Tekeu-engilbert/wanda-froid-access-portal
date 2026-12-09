# Parcours complet des demandes publiques vers l’ERP et le commercial

## 1. Réception depuis le site vitrine

Le formulaire public transmet une demande à la fonction Edge `public-intake`. Cette fonction :
- n’accepte que les origines déclarées dans `PUBLIC_SITE_ORIGINS` ;
- valide la méthode HTTP, la taille et le format du corps, les champs, le téléphone, l’e-mail et le consentement ;
- applique un honeypot et une limitation de fréquence fondée sur un hash salé de l’adresse IP ;
- écrit uniquement dans `public_intake_requests`, avec les coordonnées et les informations techniques déclarées ;
- ne crée jamais directement un client, un site, un équipement, un devis ou une intervention.

Le formulaire public est activé dans le parcours normal. Si sa configuration serveur (origines, clé de limitation et secrets Supabase) est absente ou indisponible, il renvoie une erreur explicite au visiteur au lieu de prétendre avoir reçu la demande.

## 2. Qualification dans l’ERP

L’écran ERP **Demandes entrantes** présente les demandes du site public aux profils actifs autorisés. Il permet de rechercher et filtrer les demandes, de mettre à jour leur statut et d’enregistrer une qualification ainsi qu’une note interne. La note interne n’est pas visible par le demandeur.

Le suivi repose sur :
- `public_intake_workflows` : une fiche de qualification par demande ;
- `public_intake_workflow_events` : l’historique des opérations ;
- les états de qualification `a_qualifier`, `qualifiee`, `en_attente_client`, `convertie`, `sans_suite` ;
- les liens vers le client, le site, l’équipement, le devis et l’intervention.

Les demandes issues de l’espace client connecté restent un flux distinct et sont affichées dans leur propre section.

## 3. Rattachement des données ERP

L’équipe habilitée peut :
1. rechercher et rattacher la demande à un client ERP existant ;
2. ou créer une fiche client après vérification des coordonnées, avec détection des doublons par téléphone/e-mail ;
3. pour une demande de devis, créer un devis brouillon rattaché au client ;
4. saisir et confirmer le nom, l’adresse et la ville du site avant de créer un site ERP ;
5. rattacher un équipement existant appartenant exactement au client et au site, ou créer un équipement après confirmation humaine de sa catégorie et de sa désignation.

Les informations de marque, modèle, symptômes et période souhaitée sont des déclarations du demandeur. Elles ne constituent pas un diagnostic vérifié. Le modèle n’est jamais interprété comme un numéro de série. Les opérations sont historisées et conçues pour éviter les créations en double.

Les fonctions SQL de conversion, de création de site, de création/rattachement d’équipement et de préparation de brouillon utilisent `SECURITY INVOKER`, vérifient le profil actif et les rôles autorisés côté serveur, et ne reposent pas sur un simple sélecteur de rôle dans l’interface.

## 4. Préparation puis planification d’une intervention

Pour une demande opérationnelle (hors demande de devis), après rattachement à un client et à un site actifs, l’équipe peut créer un **brouillon d’intervention**. Ce brouillon distinct conserve la demande source, les informations utiles, l’urgence, le site et l’équipement éventuellement lié. Il ne crée pas encore de ligne dans `interventions`, ne réserve aucun créneau et n’affecte aucun technicien.

La planification suit deux étapes :
- **Prévisualisation** : l’administrateur ou le secrétariat choisit un technicien, une date et des heures locales Europe/Paris. Le contrôle serveur vérifie le compte actif, les horaires habituels, les pauses, les absences et les interventions déjà réservées. La prévisualisation est informative et ne réserve rien.
- **Confirmation** : une RPC distincte refait le contrôle de disponibilité côté serveur, vérifie que le client, le site et l’équipement liés au brouillon sont toujours cohérents et actifs, puis crée l’intervention, affecte le technicien, met à jour le brouillon et inscrit l’événement d’historique dans la même transaction.

Une demande classée sans suite ne peut pas être planifiée. Les opérations de confirmation sont idempotentes : une répétition ne crée pas une seconde intervention. Les contrôles de disponibilité et les protections transactionnelles de la table `interventions` restent la protection finale contre les conflits concurrents.

## 5. Exécution technique et rapport d’intervention

Le technicien voit les interventions qui lui sont affectées et peut faire évoluer leur statut dans les transitions autorisées. Il ne peut pas modifier librement les informations d’affectation ou les champs administratifs.

Le rapport terrain suit son propre cycle :
- brouillon créé et modifié par le technicien affecté ;
- soumission du rapport ;
- revue par l’administration ou le secrétariat ;
- validation ou demande de correction ;
- rapport validé rendu immuable.

Les contrôles serveur empêchent le technicien de falsifier les métadonnées de revue et vérifient les données temporelles. Les mouvements de fluide frigorigène sont enregistrés dans le registre dédié à partir d’un rapport validé ; ils ne modifient pas automatiquement la charge actuelle de l’équipement ni le stock.

## 6. Passage du rapport au devis

Le transfert commercial est réservé à l’administration et au secrétariat. Il exige :
- une intervention terminée ;
- un rapport d’intervention validé ;
- un client actif.

La RPC `create_quote_draft_from_validated_intervention_report` crée un devis brouillon en EUR, lié à l’intervention et au rapport source. Le lien au rapport est unique et immuable ; une nouvelle demande de création renvoie le devis existant. Le brouillon reprend les éléments descriptifs du rapport (constat, travaux, préconisations et suite à prévoir).

Aucun prix, quantité facturable, taux de TVA, numéro de facture, envoi client ou paiement n’est inventé. Les pièces utilisées ne sont importées comme lignes facturables que si leur prix de vente catalogue est renseigné. Le devis doit être contrôlé, chiffré et complété avant tout envoi.

## 7. Passage du devis accepté au projet de facture

Le parcours existant permet de créer un **projet de facture brouillon** à partir d’un devis accepté, sous réserve des contrôles métier. Les lignes conservent les taux de TVA et les montants calculables depuis le devis source. Si un taux manque, le TTC global n’est pas calculé et aucun taux implicite de 0 % n’est appliqué.

Le projet de facture reste un document interne non fiscal. La prévisualisation serveur de préparation à l’émission est en lecture seule et renvoie les blocages, mais `issuance_enabled` reste à `false`. Il n’existe pas encore de cycle complet de facture client émise, de numérotation fiscale, de journal d’émission, de registre de règlements clients, d’avoirs ou de remboursements clients. Les projets de facture ne doivent donc pas être présentés comme du chiffre d’affaires facturé ou comme des sommes encaissées.

## 8. Sécurité et limites opérationnelles

- Les demandes publiques sont insérées par la fonction Edge avec la clé de service conservée côté serveur ; cette clé n’est jamais exposée au navigateur.
- Les opérations ERP sensibles sont protégées par les rôles actifs, les RPC contrôlées et les politiques RLS.
- Les demandes, clients, sites, équipements, interventions, rapports et devis restent liés par des identifiants réels ; les opérations importantes sont historisées.
- Aucun e-mail ou SMS de confirmation n’est envoyé automatiquement à ce stade.
- L’écran des demandes publiques affiche actuellement les 100 demandes les plus récentes ; ce plafond d’affichage ne signifie pas que les demandes plus anciennes sont supprimées de la base.
- Les tables commerciales de test du projet `teko-test` étaient vides lors du dernier contrôle. Les validations automatisées ne remplacent donc pas un essai métier complet avec une vraie demande et des comptes de chaque rôle.
- Les informations juridiques manquantes de WANDA FROID (adresse du siège, forme juridique, régime fiscal et confirmation de situation TVA) ne sont pas inventées. L’émission fiscale demeure désactivée.

## 9. Contrôles automatisés et état de validation

Le dépôt contient des tests unitaires de rapprochement commercial et des tests navigateur multi-rôles. Le workflow GitHub Actions `48310845148`, exécuté sur le commit `d5006deed6a6780b8e154e001531367c1eabcf5f`, a terminé avec succès :
- vérification des Edge Functions ;
- ESLint ;
- tests unitaires ;
- compilation de l’application ;
- installation de Chromium et démarrage du serveur de prévisualisation ;
- tests Playwright multi-rôles.

Ce succès valide les contrôles automatisés du dépôt, mais ne prouve pas à lui seul la réception réelle du formulaire sur le domaine public ni l’exécution complète du parcours avec des données et des comptes de production.
