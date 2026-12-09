# Workflow de qualification des demandes publiques

## Périmètre livré

Le formulaire public continue d'écrire uniquement dans `public_intake_requests`. Les dossiers opérationnels (clients, sites, équipements, devis, interventions) ne sont pas créés par le formulaire.

La migration `20261209090000_public_intake_qualification_workflow.sql` ajoute :

- `public_intake_workflows` : une fiche de suivi interne par demande publique ;
- `public_intake_workflow_events` : un historique append-only des actions de qualification ;
- les états `a_qualifier`, `qualifiee`, `en_attente_client`, `convertie`, `sans_suite` ;
- les champs de rattachement futurs vers le client, le site, le devis et l'intervention ;
- des droits limités aux profils actifs Administrateur et Secrétaire, avec RLS activée ;
- une note interne qui n'est jamais renvoyée au formulaire public.

Dans l'écran ERP **Demandes**, l'équipe peut enregistrer l'état de qualification et une note interne. La demande originale reste intacte.

## Limites connues de cette étape

La conversion réelle n'est pas encore activée : pas de création automatique de client, site, équipement, devis ou intervention ; pas d'affectation à un collaborateur depuis l'interface ; pas de notification client. Le statut `convertie` est conservé dans le modèle pour la prochaine étape, mais n'est pas proposé dans le sélecteur utilisateur.

La création opérationnelle devra être atomique, idempotente et soumise à une validation explicite. Il faudra également vérifier les doublons avant de créer un client et exiger une adresse de site ainsi qu'un créneau confirmé avant toute intervention planifiée.

## Contrôles effectués

- Migration appliquée au projet Supabase `teko-test`.
- Tables de workflow présentes et RLS activée.
- Politiques SELECT/INSERT/UPDATE limitées aux rôles actifs Administrateur et Secrétaire.
- Tables vides au moment du contrôle ; aucune donnée client ou demande de test n'a été créée.
- La recette GitHub Actions de la dernière modification est à vérifier après exécution.
