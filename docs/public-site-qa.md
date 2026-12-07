# Contrôle qualité du site public WANDA FROID

Ce document prépare la recette fonctionnelle et visuelle avant ouverture publique. Les tests décrits ci-dessous doivent être exécutés sur le site déployé, avec les vrais appareils et navigateurs ciblés. Une compilation réussie ne remplace pas cette recette.

## 1. Préparation

- [ ] Déployer une version de préproduction représentative de la production.
- [ ] Vérifier le domaine final, le certificat HTTPS et les redirections HTTP vers HTTPS.
- [ ] Utiliser des données de test, jamais les coordonnées ou demandes réelles d'un client.
- [ ] Confirmer que le formulaire public reste désactivé tant que la fonction backend, les secrets, les origines autorisées, la politique de conservation et les tests de sécurité ne sont pas validés.
- [ ] Vérifier que les coordonnées et mentions légales affichées correspondent aux informations officielles validées par l'entreprise.

## 2. Parcours à tester sur ordinateur

Résolutions de référence : 1366 × 768 et 1920 × 1080, avec Chrome, Firefox et Edge à jour.

- [ ] Ouvrir l'accueil et vérifier l'alignement du logo, du menu, du hero, des cartes et du pied de page.
- [ ] Parcourir chaque page : Accueil, Professionnels, Particuliers, Services, Réalisations, Conseils, À propos et Contact.
- [ ] Ouvrir les mentions légales et la politique de confidentialité ; relever les champs à compléter avant publication.
- [ ] Vérifier tous les liens internes, les CTA et le retour à l'accueil.
- [ ] Vérifier l'absence de débordement horizontal, de texte tronqué et d'images déformées.
- [ ] Vérifier les états de survol, le focus clavier et le lien « Aller au contenu principal ».
- [ ] Parcourir les formulaires désactivés : aucun envoi ne doit être possible et le message d'information doit être explicite.

## 3. Parcours à tester sur téléphone

Résolutions de référence : 360 × 800, 390 × 844 et 430 × 932, sur Android Chrome et Safari iOS si disponible.

- [ ] Vérifier le menu mobile : ouverture, fermeture par bouton, fermeture après sélection et fermeture avec Échap lorsqu'un clavier est disponible.
- [ ] Vérifier que les boutons et champs sont faciles à toucher et ne se chevauchent pas.
- [ ] Vérifier les formulaires, les listes déroulantes, les zones de texte et le clavier virtuel.
- [ ] Vérifier les titres longs, les cartes en une colonne, les images et le pied de page.
- [ ] Vérifier qu'aucun élément ne provoque de défilement horizontal.
- [ ] Tester en connexion mobile lente et vérifier que le contenu textuel reste utilisable pendant le chargement des images.

## 4. Accessibilité et qualité

- [ ] Parcourir le site uniquement au clavier (Tab, Maj+Tab, Entrée, Espace et Échap).
- [ ] Vérifier les intitulés des liens et boutons, les titres hiérarchisés et les textes alternatifs utiles.
- [ ] Vérifier les contrastes du texte, des boutons, des liens et des messages d'état.
- [ ] Contrôler les erreurs console et les requêtes réseau en échec.
- [ ] Exécuter Lighthouse sur les pages publiques représentatives (Accueil, Services, Contact), en mobile et ordinateur.
- [ ] Examiner séparément Performance, Accessibilité, Bonnes pratiques et SEO ; corriger les problèmes réellement observés plutôt que viser un score artificiel.

## 5. Référencement technique

- [ ] Confirmer un domaine canonique définitif avant d'ajouter canonical, sitemap.xml et une propriété Search Console.
- [ ] Vérifier un titre et une description uniques pour chaque page publique.
- [ ] Vérifier les aperçus Open Graph et Twitter avec le domaine et les visuels définitifs.
- [ ] Vérifier robots.txt après déploiement ; ses règles d'exclusion ne remplacent jamais l'authentification ni les politiques RLS.
- [ ] Vérifier les réponses HTTP, les pages 404 et l'absence de pages de démonstration ou privées indexables.
- [ ] Ajouter un sitemap uniquement après confirmation du domaine et de la liste définitive des routes publiques.

## 6. Recette du formulaire public (à effectuer uniquement après autorisation)

- [ ] Configurer les variables et secrets côté serveur, l'origine publique autorisée et le contrôle de débit.
- [ ] Appliquer les migrations sur l'environnement prévu et déployer la fonction Edge.
- [ ] Vérifier le refus des champs invalides, du consentement absent, du honeypot rempli et des origines non autorisées.
- [ ] Vérifier le contrôle de débit, les erreurs réseau et l'absence d'exposition de la clé service_role.
- [ ] Envoyer une demande de test et confirmer sa réception dans la boîte réservée aux profils habilités.
- [ ] Vérifier qu'aucun client, devis, facture, intervention, e-mail ou SMS n'est créé automatiquement.
- [ ] Valider les durées de conservation, la suppression/anonymisation et les informations de confidentialité avant activation publique.

## 7. Compte rendu de recette

Pour chaque anomalie, consigner : page, appareil, navigateur et version, résolution, étapes de reproduction, résultat attendu, résultat observé, capture d'écran et niveau de priorité.

Statut de chaque test : À faire / Conforme / À corriger / Non applicable.

**État initial :** préparation documentaire uniquement. Aucun test physique sur téléphone, aucune mesure Lighthouse en production et aucune validation de l'envoi réel ne sont déclarés comme effectués par ce document.
