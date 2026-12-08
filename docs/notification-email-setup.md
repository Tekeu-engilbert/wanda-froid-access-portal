# Notifications e-mail — configuration

## Fonctionnement

- Chaque utilisateur active ou désactive lui-même les alertes e-mail dans le menu de notifications.
- Les notifications restent disponibles dans l'application, même si l'e-mail est désactivé.
- Les événements futurs des utilisateurs ayant activé l'e-mail sont placés dans `notification_email_outbox`.
- L'envoi est déclenché depuis le menu par un administrateur ou un secrétaire actif.
- La fonction `send-notification-emails` vérifie le JWT et le rôle avant de réserver les messages.
- Les adresses sont lues depuis les comptes Auth ; elles ne sont pas copiées dans la file.
- Les tentatives sont limitées à trois. Les erreurs sont consignées sans exposer de clé API.
- L'administration et le secrétariat disposent d'un résumé agrégé de la file (attente, traitement, échecs, acceptations fournisseur et traitements bloqués), sans accès aux adresses des destinataires.
- Le statut « accepté par le fournisseur » signifie que Resend a accepté la demande ; il ne prouve pas que le message a été livré ou ouvert.

## Configuration fournisseur requise

Le fournisseur prévu est Resend. Avant d'activer l'envoi réel :

1. Créer un compte Resend.
2. Vérifier un domaine d'expédition appartenant à WANDA FROID et publier les enregistrements DNS demandés par Resend.
3. Créer une clé API d'envoi.
4. Dans Supabase Dashboard → Edge Functions → Secrets, ajouter :
   - `RESEND_API_KEY` : clé API Resend.
   - `EMAIL_FROM` : expéditeur vérifié, par exemple `WANDA FROID <notifications@votre-domaine-verifie.fr>`.
5. Ne jamais placer ces valeurs dans le dépôt Git, le navigateur ou `company_settings`.

Tant que ces secrets ne sont pas configurés, la fonction répond avec un statut de service non configuré et aucun e-mail n'est envoyé.

## Limite actuelle

Le traitement est lancé par un administrateur ou un secrétaire depuis la cloche de notifications. L'envoi en arrière-plan sans intervention humaine nécessitera ensuite un déclencheur planifié sécurisé. Ne pas activer de tâche planifiée avant d'avoir configuré les secrets et validé un envoi test vers une adresse contrôlée.
