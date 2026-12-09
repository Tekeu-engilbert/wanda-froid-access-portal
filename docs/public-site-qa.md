# Contrôle qualité du site public WANDA FROID

Ce document prépare la recette fonctionnelle et visuelle avant ouverture publique. Les tests décrits ci-dessous doivent être exécutés sur le site déployé, avec les vrais appareils et navigateurs ciblés. Une compilation réussie ne remplace pas cette recette.

## 1. Préparation

- [ ] Déployer une version de préproduction représentative de la production.
- [ ] Vérifier le domaine final, le certificat HTTPS et les redirections HTTP vers HTTPS.
- [ ] Utiliser des données de test, jamais les coordonnées ou demandes réelles d'un client.
- [ ] Vérifier que le formulaire public est visible et actif côté interface ; tester avec des données fictives et confirmer l'enregistrement réel dans la boîte ERP. Ne jamais utiliser de données clients réelles pendant la recette.
- [ ] Vérifier que les coordonnées et mentions légales affichées correspondent aux informations officielles validées par l'entreprise.

## 2. Parcours à tester sur ordinateur

Résolutions de référence : 1366 × 768 et 1920 × 1080, avec Chrome, Firefox et Edge à jour.

- [ ] Ouvrir l'accueil et vérifier l'alignement du logo, du menu, du hero, des cartes et du pied de page.
- [ ] Parcourir chaque page : Accueil, Professionnels, Particuliers, Services, Réalisations, Conseils, À propos et Contact.
- [ ] Ouvrir les mentions légales et la politique de confidentialité ; relever les champs à compléter avant publication.
- [ ] Vérifier tous les liens internes, les CTA et le retour à l'accueil.
- [ ] Vérifier l'absence de débordement horizontal, de texte tronqué et d'images déformées.
- [ ] Vérifier les états de survol, le focus clavier et le lien « Aller au contenu principal ».
- [ ] Envoyer une demande fictive depuis la page Contact ; vérifier le message de succès uniquement après confirmation serveur et le message d'erreur en cas de refus ou d'indisponibilité.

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

## 6. Recette du formulaire public actif et de sa liaison ERP

- [ ] Vérifier les variables et secrets côté serveur, notamment les origines publiques autorisées et le sel de limitation de débit.
- [ ] Appliquer les migrations sur l'environnement prévu et déployer la fonction Edge.
- [ ] Vérifier le refus des champs invalides, du consentement absent, du honeypot rempli et des origines non autorisées.
- [ ] Vérifier le contrôle de débit, les erreurs réseau et l'absence d'exposition de la clé service_role.
- [ ] Envoyer une demande fictive depuis la vitrine et confirmer sa réception dans `/app/demandes` avec un compte administrateur puis secrétaire.
- [ ] Vérifier qu'aucun client, devis, facture ou intervention n'est créé automatiquement à la soumission ; la conversion doit rester une action métier explicite.
- [ ] Valider les durées de conservation, la suppression/anonymisation et les informations de confidentialité avant activation publique.

## 7. Compte rendu de recette

Pour chaque anomalie, consigner : page, appareil, navigateur et version, résolution, étapes de reproduction, résultat attendu, résultat observé, capture d'écran et niveau de priorité.

Statut de chaque test : À faire / Conforme / À corriger / Non applicable.

**État initial :** préparation documentaire uniquement. Aucun test physique sur téléphone, aucune mesure Lighthouse en production et aucune validation de l'envoi réel ne sont déclarés comme effectués par ce document.


## 8. Recette de la liaison ERP

- [ ] Vérifier qu'une demande publique est visible par un administrateur et un secrétaire actifs.
- [ ] Vérifier qu'un technicien, un employé et un client ne peuvent pas consulter la boîte des demandes publiques.
- [ ] Vérifier les statuts Nouvelle, En cours, Traitée et Archivée.
- [ ] Vérifier que les demandes des clients connectés apparaissent dans la section dédiée et restent distinctes des demandes anonymes du site.
- [ ] Vérifier la recherche et les filtres sur les deux catégories de demandes.
- [ ] Tester la qualification et la note interne ; vérifier qu'elles ne sont jamais visibles dans le formulaire public ni dans l'espace client.
- [ ] Rattacher une demande à un client existant, puis vérifier le lien dans le workflow et l'historique.
- [ ] Créer une fiche client depuis une demande fictive ; vérifier le contrôle des doublons téléphone/e-mail et le refus de création si un client actif correspondant existe.
- [ ] Pour une demande de type devis, vérifier la création d'un devis brouillon lié au client, sans envoi automatique.
- [ ] Saisir une adresse de site fictive et vérifier la création/rattachement du site au bon client ; vérifier qu'une seconde tentative ne crée pas un site doublon.
- [ ] Vérifier qu'une demande sans client ne peut pas créer un site et qu'un technicien/employé/client ne peut pas exécuter les fonctions de conversion.
- [ ] Vérifier qu'aucune intervention n'est planifiée automatiquement et que le futur parcours exige un site valide, un créneau et une validation de disponibilité.
- [ ] Vérifier qu'une reprise après erreur ou un double clic ne crée pas un deuxième client, devis ou site pour la même demande.

