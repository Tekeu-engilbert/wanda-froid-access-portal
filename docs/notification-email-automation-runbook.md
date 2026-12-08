# Mise en service de l'envoi automatique des notifications e-mail

## État préalable

L'envoi manuel est disponible pour les comptes actifs ayant le rôle admin ou secrétaire. Le traitement automatique n'est volontairement pas planifié tant que les secrets et le domaine d'expédition ne sont pas validés.

État contrôlé sur le projet Supabase :
- Supabase Vault est installé.
- `pg_cron` n'est pas activé.
- `pg_net` n'est pas activé.
- Les noms de secrets nécessaires ne doivent jamais être ajoutés au dépôt avec leurs valeurs.
- L'envoi réel nécessite `RESEND_API_KEY` et `EMAIL_FROM` dans les secrets Edge Functions, ainsi qu'un domaine d'expédition validé par Resend.

## Étapes de mise en service

### 1. Préparer l'expéditeur
1. Créer/ouvrir le compte Resend de WANDA FROID.
2. Vérifier un domaine contrôlé par l'entreprise et publier les enregistrements DNS demandés.
3. Générer une clé API avec les droits d'envoi strictement nécessaires.
4. Dans Supabase Dashboard → Edge Functions → Secrets, ajouter `RESEND_API_KEY` et `EMAIL_FROM`.
5. Ne jamais utiliser une adresse d'expédition sur un domaine qui n'appartient pas à WANDA FROID.

### 2. Vérifier avant toute automatisation
1. Envoyer un e-mail de test vers une boîte contrôlée par l'entreprise.
2. Contrôler l'acceptation du fournisseur, la réception réelle, les indésirables et les en-têtes SPF/DKIM/DMARC.
3. Vérifier que le destinataire a activé les notifications e-mail dans son espace.
4. Contrôler le résultat dans la file d'attente et conserver la preuve de test.

### 3. Préparer le déclencheur planifié
La planification cible est une exécution toutes les cinq minutes, avec un lot borné. Le déclencheur doit appeler un endpoint réservé au serveur, authentifié par un secret dédié, distinct de la clé Resend. Le secret d'appel doit être conservé dans Supabase Vault et dans les secrets Edge Functions, jamais dans le code, les paramètres d'entreprise ou le navigateur.

Avant de créer le job :
- activer `pg_cron` et `pg_net` dans Supabase ;
- créer les deux secrets de planification dans Vault (URL du projet et clé/secret d'appel approprié) ;
- vérifier que l'endpoint Edge Function accepte explicitement les appels serveur et rejette les appels anonymes ;
- vérifier l'idempotence du traitement et la limite de trois tentatives ;
- s'assurer qu'un environnement restauré ou de test ne peut pas déclencher des e-mails de production.

Le job doit être désactivé immédiatement si le domaine, la clé fournisseur ou l'endpoint ne sont plus valides.

### 4. Surveillance et arrêt
- Contrôler l'historique Cron et les erreurs HTTP.
- Surveiller les états en attente, en traitement, en échec et les traitements bloqués dans l'interface.
- Un statut « accepté » signifie que le fournisseur a accepté la requête ; il ne prouve pas la livraison en boîte de réception.
- En cas d'anomalie, désactiver le job Cron, conserver les journaux nécessaires et corriger avant réactivation.

## Sécurité et limites

- Ne pas désactiver la vérification JWT d'un endpoint sans authentification serveur alternative explicite et vérifiée dans le code.
- Ne jamais placer la clé service_role dans Vault puis la transmettre sans nécessité à une fonction.
- Ne jamais envoyer automatiquement les notifications aux utilisateurs qui ont désactivé cette option.
- Ne jamais inclure les notes internes, les absences d'autres techniciens ou des informations d'un autre client dans un e-mail.
- Ne pas considérer l'envoi automatique comme actif tant qu'un test de bout en bout n'a pas été validé.

## Configuration actuelle

Le projet est en phase de préparation : aucun job Cron d'envoi n'est activé et aucun e-mail réel n'est envoyé automatiquement. L'activation finale dépend des secrets et de la validation du fournisseur par l'administrateur.
