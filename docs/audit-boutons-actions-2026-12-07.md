# Audit fonctionnel des boutons et actions — WANDA FROID

**Mise à jour :** 8 décembre 2026  
**Dépôt :** `Tekeu-engilbert/wanda-froid-access-portal`  
**Branche :** `main`  
**Révision de référence :** `9750993bae0a4e83ef3d8e916699d913bb557396`  
**Projet Supabase observé :** `teko-test` (`gfvsdjtnbupckfuxrozy`)

## 1. Objet et règle de validation

Cet audit remplace l'inventaire du 7 décembre, devenu obsolète après le raccordement progressif des modules métier à Supabase.

Une action est considérée comme réellement opérationnelle uniquement si son effet est cohérent avec son libellé et vérifiable : lecture/écriture serveur, transition métier autorisée, navigation, génération de document, impression ou ouverture d'un lien. Une notification de succès isolée ne prouve pas la persistance.

Les statuts ci-dessous distinguent :
- **Connecté au backend** : le code appelle Supabase ou une fonction serveur ; cela ne certifie pas à lui seul tous les parcours.
- **Opération locale** : effet limité au navigateur ou à l'appareil.
- **À éprouver** : le code et/ou le schéma existent, mais les scénarios réels multi-comptes ou bout en bout ne sont pas encore validés.
- **Non configuré / bloqué** : l'action ne doit pas être présentée comme disponible en production.

## 2. État actualisé des principales zones

| Zone / action | État observé au 8 décembre | Validation restante |
|---|---|---|
| Navigation publique, menus, liens et CTA | Pages publiques présentes ; navigation frontend | Vérifier tous les liens sur ordinateur et mobile |
| Formulaire public de demande | Edge Function `public-intake` déployée ; table de réception et limitation de débit présentes | Vérifier secrets, origine autorisée, activation frontend et soumission réelle |
| Connexion / déconnexion | Supabase Auth et contrôle du profil actif / rôles intégrés | Recette avec comptes réels et scénarios d'expiration |
| Sélecteur d'espace / rôles | Rôles réels issus de `user_roles` ; choix limité aux rôles attribués | Tester les comptes multi-rôles et refus d'accès |
| Administration des utilisateurs | Edge Function d'administration déclarée active | Tester invitation, activation, désactivation, attribution et retrait de rôles |
| Paramètres de l'entreprise | Page d'administration consultative ; valeurs de base dans `src/lib/company.ts` | **Édition et sauvegarde par l'administrateur non encore raccordées** |
| Clients et sites | Tables et politiques RLS présentes ; composants métier raccordés | Tester création, modification, recherche, archivage et séparation des clients |
| Équipements et fluides | Tables et règles métier présentes | Tester calcul CO₂e, historique des fluides et autorisations |
| Planning / disponibilités / absences | Tables de disponibilités de travail et d'absences présentes | Tester chevauchements, fuseau Europe/Paris et affectations simultanées |
| Interventions / événements | Tables et composants métier présents | Tester cycle complet, changements d'état, réaffectation et journal |
| Rapports d'intervention / pièces jointes | Table de rapports, bucket privé et politiques Storage présents | Tester dépôt, lecture, suppression autorisée, validation et verrouillage |
| Contrats / visites | Tables et relations de visites présentes | Tester échéances, visites dues et génération d'interventions |
| Devis / lignes / communications | Tables, RPC de création et journal des communications présents | Tester calculs, transitions, historique et envoi réellement confirmé |
| Factures / lignes / archivage | Tables et création de brouillon depuis devis accepté présentes | L'émission fiscale définitive reste conditionnée aux paramètres légaux et TVA confirmés |
| Pièces détachées / mouvements | Tables, composants et politiques de gestion présents | Tester inventaire, ajustements, consommation par intervention et interdiction de stock négatif |
| Coûts / rentabilité / heures supplémentaires | Tables de coûts et historiques présents | Réconcilier les calculs avec des cas réels et des règles validées |
| Portail client / demandes de service | Tables et règles d'accès client présentes | Tester l'isolation stricte entre deux clients et le parcours réel de demande |
| Exports de rapports et documents | Edge Functions d'export déclarées actives | Tester autorisations, contenu, format, téléchargement et journalisation |
| E-mails / WhatsApp / SMS | Journal des échanges disponible ; envoi automatique non confirmé | Ne déclarer un envoi que lorsque le fournisseur confirme réellement la livraison ou l'acceptation |

## 3. Contrôles de sécurité observés

- Les tables métier et de sécurité examinées ont RLS activé.
- Aucune table publique examinée n'est dépourvue de politique RLS.
- Aucun privilège direct de lecture/écriture n'a été relevé pour le rôle `anon` sur les tables publiques examinées.
- Les fonctions privilégiées sont déplacées dans le schéma privé ; les politiques s'appuient sur les contrôles de profil actif et de rôles.
- Le bucket `intervention-attachments` est privé et les politiques Storage contrôlent l'accès par rapport au rapport et à l'intervention.
- La protection du dernier administrateur est présente dans le socle SQL.

**Point à corriger :** activer dans Supabase Auth la protection contre les mots de passe compromis, signalée comme désactivée lors du contrôle.

Ces vérifications statiques et SQL ne remplacent pas un test d'intrusion ni une recette avec plusieurs comptes.

## 4. Paramètres de l'entreprise : règle fonctionnelle à respecter

Les informations officielles qui ne sont pas encore disponibles (adresse du siège, forme juridique, capital et mentions complémentaires, régime fiscal/TVA confirmé, coordonnées bancaires éventuelles) doivent être **saisies par un administrateur depuis son espace Paramètres**.

Exigences :
1. Le formulaire doit être réservé au rôle `admin`, avec contrôle serveur/RLS et non uniquement un masquage de bouton.
2. Les valeurs doivent être persistées dans Supabase et réutilisées par les devis, factures, bons et exports.
3. Chaque champ doit distinguer valeur renseignée, à confirmer et non applicable.
4. Ne jamais inventer une adresse, une forme juridique, un IBAN/BIC ou un régime fiscal.
5. Les changements doivent être historisés (auteur, date, champs modifiés).
6. Les champs fiscaux doivent être validés avant d'autoriser l'émission d'une facture définitive.

**État du code au moment de cette mise à jour :** `src/components/admin-settings-page.tsx` affiche la synthèse et les champs manquants ; `src/lib/company.ts` contient encore les valeurs statiques. Le formulaire d'édition persisté par l'administrateur reste à développer. Les factures définitives doivent donc rester verrouillées.

## 5. Tests de recette à exécuter

1. Exécuter les parcours avec un compte de chaque rôle : admin, secrétaire, technicien, employé et client.
2. Vérifier les accès directs par URL et les refus côté serveur, pas seulement dans les menus.
3. Créer deux clients distincts et vérifier qu'aucun utilisateur client ne peut consulter les données de l'autre.
4. Créer un client, un site, un équipement puis une intervention ; affecter un technicien et vérifier son planning.
5. Déclarer une absence et une disponibilité ; vérifier les conflits et les fuseaux horaires autour des changements d'heure.
6. Créer, enregistrer, valider et consulter un rapport avec pièces jointes.
7. Créer un devis, le faire accepter, générer un brouillon de facture et contrôler les totaux.
8. Vérifier les mouvements de stock et la consommation de pièces sur une intervention.
9. Tester les exports avec des utilisateurs autorisés et non autorisés.
10. Tester les formulaires publics avec origine autorisée/interdite, limitation de débit et erreurs réseau.
11. Vérifier les doublons, doubles clics, interruptions réseau et reprises après expiration de session.
12. Tester l'application compilée dans un navigateur et sur des appareils mobiles physiques.

## 6. CI et limites

Le workflow GitHub associé à la révision de référence a terminé avec succès : contrôles Deno de la fonction Edge, installation des dépendances, tests unitaires, compilation et tests navigateur automatisés présents dans le workflow.

Un workflow réussi ne certifie pas tous les scénarios métier ni la configuration du domaine public, des secrets, des e-mails, du stockage et de la production.

## 7. Conclusion

L'ancien constat « seule la boîte des demandes publiques est connectée » n'est plus exact. Le dépôt contient désormais un socle métier Supabase beaucoup plus large : clients, sites, équipements, interventions, rapports, planning, absences, contrats, devis, factures, pièces, coûts et portail client.

La bonne conclusion est : **modules raccordés en profondeur, recette métier multi-rôles et validation de production encore à terminer**. Les écrans et actions ne doivent être déclarés définitivement opérationnels qu'après des essais de bout en bout avec des comptes et données de test réels.
