# Workflow de qualification et de reprise des demandes publiques

## Chaîne vitrine → ERP

Le formulaire public écrit uniquement dans `public_intake_requests`. Il ne crée jamais directement de client, devis ou intervention. La demande d'origine reste conservée et liée à son suivi ERP.

## Fonctionnalités livrées

Les migrations `20261209090000_public_intake_qualification_workflow.sql`, `20261209100000_public_intake_conversion_rpc.sql`, `20261209101500_fix_public_intake_conversion_insert_policy.sql`, `20261209110000_public_intake_site_creation_rpc.sql`, les correctifs de contrainte/déduplication et `20261209120000_public_intake_structured_equipment_details.sql`, `20261209130000_public_intake_equipment_creation.sql` et `20261209131500_public_intake_equipment_creation_guardrails.sql` et `20261209133000_public_intake_link_existing_equipment.sql` complètent le flux :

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
4. recueillir l'adresse exacte et la ville, puis créer un site ERP lié au client ;
5. rechercher un équipement déjà enregistré sur le même client et le même site, puis le rattacher ;
6. ou créer une nouvelle fiche équipement après vérification humaine de la désignation et de la catégorie ;
7. retrouver la demande source et l'opération dans l'historique.

La conversion passe par la fonction SQL `convert_public_intake_request`, exécutée avec les droits de l'utilisateur connecté (SECURITY INVOKER). Elle vérifie le rôle actif, verrouille la demande pendant l'opération, contrôle les doublons sur téléphone/e-mail, effectue les écritures dans une transaction et évite une seconde création si le client est déjà rattaché. Les droits ne reposent pas sur le sélecteur de rôle de l'interface.

## Garde-fous métier

- Une fiche client déjà existante doit être sélectionnée ; la création est refusée si le téléphone ou l'e-mail correspond à un client actif.
- Le devis créé automatiquement reste **brouillon**. Il doit être contrôlé, chiffré et complété avant envoi.
- Le site est créé uniquement après saisie et validation manuelle d'un nom, d'une adresse précise et d'une ville. Une contrainte composite garantit qu'il appartient au client lié ; une recherche par adresse et ville évite de créer un doublon pour le même client.
- Le formulaire transmet séparément le libellé d'équipement, l'adresse/quartier du site, la marque, le modèle, les symptômes déclarés et la période ou fréquence souhaitée. Ces champs sont enregistrés dans des colonnes dédiées de `public_intake_requests` et affichés séparément dans l'ERP ; le message libre reste intact.
- La marque, le modèle et les symptômes sont des déclarations du demandeur, pas des données techniques vérifiées. L'équipe doit confirmer la désignation et choisir explicitement la catégorie avant toute création.
- La création d'équipement passe par `create_equipment_from_public_intake_request` (SECURITY INVOKER). Elle exige un profil actif Administrateur ou Secrétaire, un client et un site actif appartenant à ce client, refuse les demandes classées sans suite et rattache l'équipement à la demande de façon idempotente.
- Le modèle déclaré reste dans le champ `model` : il n'est jamais interprété comme un numéro de série. Aucun numéro de série n'est inventé.
- Le rattachement d'un équipement existant passe par `link_equipment_to_public_intake_request` (SECURITY INVOKER). La fonction vérifie que l'équipement appartient exactement au client et au site liés à la demande et refuse les équipements retirés. Le sélecteur ERP ne propose que les équipements du site concerné.
- La fonction `create_public_intake_intervention_draft` prépare un brouillon distinct, sans insérer dans `interventions`. Elle exige un client et un site actif, conserve l'équipement éventuellement lié, les symptômes, le message, l'urgence et le créneau souhaité. Les demandes de devis sont exclues de ce parcours ; les demandes classées sans suite sont refusées. La création est idempotente et historisée.\n- Le brouillon ne comporte ni date/heure planifiée ni technicien affecté. Aucune intervention réelle, réservation de créneau, notification ou ordre de travail n'est créé. Le contrôle des disponibilités et absences des techniciens devra précéder la planification effective.
- Aucun e-mail ou SMS n'est envoyé au client lors de la conversion.
- Les demandes publiques et les demandes envoyées depuis l'espace client restent deux flux distincts.

## Prochaines étapes

- Permettre de rattacher un site ERP existant sans ressaisie de son adresse.
- Préparer une intervention non planifiée tant que le site et le créneau ne sont pas validés, ou ouvrir le formulaire d'intervention prérempli.
- Ajouter l'affectation interne et les rappels/notifications après validation du canal d'envoi.
- Ajouter une vue de l'historique dans le détail de chaque demande.

## Contrôles effectués

- Les migrations de workflow, de conversion, de création de site, de données structurées, de création/rattachement contrôlés d'équipement et de brouillon d'intervention ont été appliquées au projet Supabase `teko-test`.
- Les fonctions `create_equipment_from_public_intake_request` et `link_equipment_to_public_intake_request` sont SECURITY INVOKER ; leur exécution est refusée à `anon` et autorisée à `authenticated`, avec contrôle du rôle actif dans chaque fonction.
- La fonction Edge `public-intake` a été redéployée en version 21 (JWT non requis, conformément au formulaire public) pour enregistrer les nouveaux champs.
- RLS est activée sur les tables de suivi et sur `public_intake_intervention_drafts`. La RPC de brouillon est SECURITY INVOKER, inaccessible à `anon` et exécutable par `authenticated` avec contrôle de rôle actif.
- La fonction de conversion est SECURITY INVOKER, avec `search_path` fixé et EXECUTE réservé à `authenticated`.
- Aucune donnée de test client ou demande artificielle n'a été créée.
- La validation GitHub Actions de l'interface de préparation du brouillon est en cours. Le formulaire public, le rattachement et le brouillon doivent encore être vérifiés de bout en bout avec une demande réelle et un compte Administrateur/Secrétaire.


## Contrôle serveur de disponibilité des techniciens

- La RPC `check_technician_assignment_availability(p_technician_id, p_planned_start, p_planned_end)` centralise le contrôle du compte technicien actif, du rôle, des horaires habituels, des pauses, des absences et des interventions déjà réservées.
- Elle est `SECURITY INVOKER`, utilise un `search_path` fixé, refuse l'exécution anonyme et limite un technicien à la vérification de son propre planning. Administrateurs et secrétaires actifs peuvent vérifier l'équipe.
- Le formulaire de création d'intervention affiche la raison de refus et désactive l'enregistrement si le contrôle n'est pas disponible ou retourne un créneau incompatible. Il relance aussi le contrôle immédiatement avant l'insertion.
- Les triggers de la table `interventions` demeurent la protection finale contre les écritures concurrentes ; la pré-vérification d'interface ne remplace pas les verrous transactionnels.
- Vérification de structure effectuée sur `teko-test` : fonction présente, `SECURITY INVOKER`, `anon` sans EXECUTE, `authenticated` avec EXECUTE.
- Un test fonctionnel avec une session authentifiée de chaque rôle reste nécessaire pour confirmer les scénarios métier en conditions réelles.
