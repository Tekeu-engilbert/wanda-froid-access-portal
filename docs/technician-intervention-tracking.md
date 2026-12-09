# Suivi opérationnel des interventions côté technicien

## Parcours existant
- La liste des interventions s'appuie sur la table `interventions` et les politiques RLS : un technicien ne voit que les interventions dont `assigned_technician_id` correspond à son compte.
- La fiche détail présente le client, le site, l'équipement, le créneau en heure `Europe/Paris`, les actions de statut, le rapport terrain, le suivi des pièces et l'historique interne.
- Les transitions terrain sont : `confirmée → en route → en cours → en attente / terminée`, avec reprise possible `en attente → en cours`.
- La saisie du rapport reste portée par `intervention_reports`, avec ses propres politiques RLS et son historique de soumission / validation.

## Renforcement serveur
La migration `20261209170000_restrict_technician_intervention_updates.sql` ajoute un garde-fou BEFORE UPDATE :
- le technicien doit avoir un profil actif, le rôle technicien et être le technicien affecté sur l'ancienne ligne ;
- il peut uniquement faire évoluer le statut dans les transitions terrain autorisées ;
- il ne peut pas modifier l'affectation, le client, le site, l'équipement, le rendez-vous, le titre, la description, l'urgence, les notes internes ou les métadonnées de création ;
- les administrateurs et secrétaires conservent le workflow de gestion existant ;
- le déclencheur d'audit existant continue d'enregistrer chaque changement de statut.

Ce contrôle est effectué en base, indépendamment de l'interface. Les rapports terrain et les pièces restent soumis à leurs politiques propres.
