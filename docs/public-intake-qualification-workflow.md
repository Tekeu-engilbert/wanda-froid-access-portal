# Workflow de qualification et de reprise des demandes publiques

## Chaîne vitrine → ERP

Le formulaire public écrit uniquement dans `public_intake_requests`. Il ne crée jamais directement de client, devis ou intervention. La demande d'origine reste conservée et liée à son suivi ERP.

## Fonctionnalités livrées

Les migrations `20261209090000_public_intake_qualification_workflow.sql`, `20261209100000_public_intake_conversion_rpc.sql`, `20261209101500_fix_public_intake_conversion_insert_policy.sql`, `20261209110000_public_intake_site_creation_rpc.sql` et les correctifs de contrainte/déduplication ajoutent :

- `public_intake_workflows` : fiche interne de qualification unique par demande ;
- `public_intake_workflow_events` : historique des opérations ;
- les états `a_qualifier`, `qualifiee`, `en_attente_client`, `convertie`, `sans_suite` ;
- les liens vers client, site, devis et intervention ;
- une note interne, inaccessible au visiteur ;
- RLS et politiques limitées aux profils actifs Administrateur et Secrétaire.

Dans l'écran ERP **Demandes**, l'équipe peut enregistrer l'étape et une note interne, puis :

1. rechercher et rattacher la demande à un client ERP existant ;
2. ou créer une fiche client à partir des coordonnées validées de la demande ;
3. si la demande est de type **devis**, générer un devis en brouillon lié au client ;
4. recueillir l'adresse exacte et la ville, puis créer un site ERP lié au client ;\n5. retrouver la demande source et l'opération dans l'historique.

La conversion passe par la fonction SQL `convert_public_intake_request`, exécutée avec les droits de l'utilisateur connecté (SECURITY INVOKER). Elle vérifie le rôle actif, verrouille la demande pendant l'opération, contrôle les doublons sur téléphone/e-mail, effectue les écritures dans une transaction et évite une seconde création si le client est déjà rattaché. Les droits ne reposent pas sur le sélecteur de rôle de l'interface.

## Garde-fous métier

- Une fiche client déjà existante doit être sélectionnée ; la création est refusée si le téléphone ou l'e-mail correspond à un client actif.
- Le devis créé automatiquement reste **brouillon**. Il doit être contrôlé, chiffré et complété avant envoi.
- Le site est créé uniquement après saisie et validation manuelle d'un nom, d'une adresse précise et d'une ville. Une contrainte composite garantit qu'il appartient au client lié ; une recherche par adresse et ville évite de créer un doublon pour le même client.\n- Aucun équipement n'est créé à partir du seul libellé libre reçu du formulaire.
- Aucune intervention n'est planifiée automatiquement : le schéma intervention exige un site valide, un créneau de début/fin et des contrôles d'affectation. L'adresse précise du site et le créneau doivent être confirmés avant cette étape.
- Aucun e-mail ou SMS n'est envoyé au client lors de la conversion.
- Les demandes publiques et les demandes envoyées depuis l'espace client restent deux flux distincts.

## Prochaines étapes

- Permettre de rattacher un site ERP existant sans ressaisie de son adresse.
- Préparer une intervention non planifiée tant que le site et le créneau ne sont pas validés, ou ouvrir le formulaire d'intervention prérempli.
- Ajouter l'affectation interne et les rappels/notifications après validation du canal d'envoi.
- Ajouter une vue de l'historique dans le détail de chaque demande.

## Contrôles effectués

- Les migrations de workflow et de conversion ont été appliquées au projet Supabase `teko-test`.
- RLS est activée sur les deux tables de suivi.
- La fonction de conversion est SECURITY INVOKER, avec `search_path` fixé et EXECUTE réservé à `authenticated`.
- Aucune donnée de test client ou demande artificielle n'a été créée.
- La validation GitHub Actions de l'interface mise à jour est en cours ; la conversion n'a pas encore été testée de bout en bout avec un compte Administrateur/Secrétaire sur une demande réelle.
