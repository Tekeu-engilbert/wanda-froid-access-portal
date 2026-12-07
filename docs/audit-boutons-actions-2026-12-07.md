# Audit fonctionnel des boutons et actions — WANDA FROID

Date : 7 décembre 2026  
Périmètre : interface publique, authentification, espace interne, espace client, documents et boîte des demandes publiques.

## Règle de validation

Un bouton est considéré comme réellement opérationnel uniquement si son action a un effet vérifiable et cohérent avec son libellé : navigation vers la bonne page, validation puis persistance des données, génération locale annoncée comme telle, impression, ouverture d'un lien ou appel d'un service réel. Une notification « succès » ne suffit pas si aucune opération réelle n'a eu lieu.

Les fonctions locales de démonstration sont autorisées uniquement dans le mode Démonstration, clairement signalé. Elles ne doivent pas être présentées comme des actions serveur.

## Correctif de sécurité fonctionnelle appliqué

Les comptes Supabase réels ne peuvent désormais plus interagir avec les écrans métier qui contiennent encore des jeux de données fictifs ou du stockage navigateur. Seule la boîte **Demandes reçues** (`/app/demandes`) reste accessible aux rôles autorisés, car elle est reliée à la table Supabase `public_intake_requests`.

Sur les autres routes, un écran « Fonctionnalité non connectée » remplace les maquettes et bloque leurs boutons. Le mode Démonstration conserve les interactions locales afin de permettre les essais de parcours.

Fonction commune : `isRealWorkflowEnabled()` dans `src/lib/role-access.ts`.  
Garde d'interface : `src/routes/app.tsx`.  
Test unitaire : `src/test/role-access.test.ts`.

## Inventaire par zone

| Zone / bouton ou action | Comportement constaté dans le code | Statut |
|---|---|---|
| Navigation du site public, menu mobile, liens CTA | Navigation interne vers les pages ciblées ; fermeture du menu mobile après sélection | Fonctionnel côté navigation |
| « Devis / dépannage », « Préparer une demande » | Ouvre la page Contact ; ne transmet aucune demande tant que le formulaire public est désactivé | Navigation fonctionnelle, envoi non activé |
| Formulaire public Contact | Soumission bloquée par défaut ; l'activation dépend de la configuration et des secrets du backend | Désactivé volontairement |
| Connexion Démo | Vérifie les identifiants de démo et ouvre une session locale fictive | Fonctionnel en mode Démo |
| Connexion compte réel | Authentification Supabase, contrôle du profil actif et des rôles attribués | Fonctionnel sous réserve d'un compte configuré |
| « Remplir les identifiants de démonstration » | Préremplit les champs sans soumettre le formulaire | Fonctionnel |
| Mot de passe oublié | Appelle Supabase Auth et demande l'envoi d'un lien de récupération | Dépend de la configuration e-mail Supabase |
| Réinitialiser le mot de passe | Vérifie la session/lien, contrôle les deux mots de passe et appelle Supabase Auth | Fonctionnel sous réserve du lien valide |
| Déconnexion | Vide le cache de requêtes, termine la session puis revient à la connexion | Fonctionnel |
| Sélecteur de rôle | En Démo, change le rôle de simulation ; compte réel, ne propose que les rôles attribués | Fonctionnel avec limitation de sécurité |
| Recherche globale de l'espace interne | Oriente vers une page selon les mots-clés ; ce n'est pas une recherche dans les données | Navigation seulement, libellé à améliorer ultérieurement |
| Boîte « Demandes reçues » — Actualiser / Réessayer | Recharge les demandes depuis Supabase | Fonctionnel si backend disponible |
| Boîte « Demandes reçues » — changement de statut | Met à jour le statut de la demande dans Supabase avec gestion d'état de chargement et d'erreur | Fonctionnel si RLS et session autorisent l'action |
| Devis — nouveau, préparer depuis rapport, enregistrer, marquer envoyé/accepté/refusé, créer facture | Modifie les collections de démonstration dans le navigateur ; aucun envoi réel au client | Démo uniquement |
| Factures — créer, enregistrer règlement, imprimer | Données locales de démonstration ; l'impression utilise la boîte de dialogue du navigateur ; aucune facture légale/écriture comptable n'est produite | Démo uniquement |
| Demandes internes — prendre en charge / marquer traitée | Change un jeu de demandes fictives dans le navigateur | Démo uniquement |
| Utilisateurs — ajouter / activer / désactiver | Modifie une liste fictive locale ; ne crée ni compte Auth ni rôle Supabase | Démo uniquement ; bloqué pour comptes réels |
| Paramètres — enregistrer / interrupteurs | Préférences conservées localement dans le navigateur ; aucun paramétrage serveur | Démo uniquement |
| Messages — ajouter à l'historique | Ajoute une entrée locale simulée ; aucun e-mail, SMS ou WhatsApp n'est envoyé | Démo uniquement |
| Profil — enregistrer | Met à jour un profil local de démonstration ; ne modifie pas le profil Supabase | Démo uniquement |
| Espace client — actualiser, nouvelle demande, sélectionner offre, enregistrer profil | Données fictives/locales et navigation ; aucune demande n'est enregistrée dans le système métier | Démo uniquement |
| Espace client — télécharger/imprimer documents | Génération/affichage local à partir de données de démonstration | Démo uniquement |
| Planning — nouvelle intervention / enregistrer | Crée une intervention dans la collection de démonstration du navigateur | Démo uniquement |
| Interventions — enregistrer brouillon / valider / supprimer photo / imprimer | Sauvegarde le rapport dans le stockage local du navigateur ; l'impression ouvre la boîte de dialogue système | Démo uniquement |
| Clients — ajouter | Ajoute un client à la collection locale de démonstration | Démo uniquement |
| Équipements — ajouter | Ajoute un équipement à la collection locale de démonstration | Démo uniquement |
| Contrats — créer | Ajoute un contrat à la collection locale de démonstration | Démo uniquement |
| Boutons de retour, fermer, annuler, onglets et filtres | Changent l'affichage, la navigation ou l'état du formulaire | Fonctionnels côté interface |

## État réel de l'application

- Le parcours de collecte des demandes publiques est le seul flux métier interne actuellement connecté à Supabase.
- La gestion des utilisateurs n'est pas encore reliée à Supabase Auth et à `user_roles`.
- Clients, équipements, interventions, rapports, planning, contrats, devis, factures, paiements, rentabilité, messagerie et portail client restent des maquettes/local stores.
- Les documents affichés dans les aperçus sont des exemples statiques ; ils ne doivent pas être utilisés comme documents commerciaux ou réglementaires.
- Le formulaire public demeure désactivé tant que domaines autorisés, secrets, politique de conservation et tests de bout en bout ne sont pas finalisés.

## Tests à exécuter dans un navigateur avant mise en production

Ces essais exigent un environnement déployé et des comptes de test. Ils ne sont pas réputés exécutés par le seul contrôle statique du code.

1. Ouvrir chaque page publique sur ordinateur et mobile ; vérifier chaque lien, menu et CTA.
2. Tester le formulaire public après activation contrôlée : champs obligatoires, consentement, erreurs réseau, anti-spam, limitation de débit, réception effective dans la boîte interne.
3. Tester connexion, compte inactif, compte sans rôle, rôles multiples, mot de passe oublié, lien expiré, nouveau mot de passe et déconnexion.
4. Tester la boîte des demandes avec administrateur et secrétaire : chargement, actualisation, changement de statut, erreur RLS, session expirée.
5. Pour chaque écran métier restant en maquette, vérifier qu'un compte réel voit l'écran de blocage et ne peut pas atteindre les boutons via navigation directe.
6. En mode Démonstration, vérifier chaque création/modification, fermeture/annulation, filtre, impression et persistance après rechargement.
7. Vérifier l'absence de notifications de succès lorsqu'une opération échoue ; vérifier les doubles clics, états de chargement et erreurs réseau.

## Limites de cet audit

L'audit de code confirme les destinations et les gestionnaires d'événements identifiés. Il ne remplace pas un test navigateur automatisé ou manuel. Aucun compte utilisateur réel n'était disponible dans le projet Supabase de test lors de l'audit ; les scénarios d'authentification réelle, les e-mails et les autorisations avec plusieurs profils restent à tester avec des comptes de test dédiés.
