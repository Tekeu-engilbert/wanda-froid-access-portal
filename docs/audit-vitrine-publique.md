# Audit de la vitrine publique WANDA FROID

Date : 7 décembre 2026  
Périmètre : navigation visible sur la capture fournie et implémentation des pages publiques dans `src/components/public-site.tsx`, `src/components/public-contact-page.tsx`, les routes publiques, les métadonnées et `docs/public-site-qa.md`.

## 1. Synthèse

La vitrine dispose déjà d'une structure cohérente : huit rubriques publiques, un parcours distinct professionnels / particuliers, des appels à l'action vers le contact, un pied de page, des pages légales, un formulaire public actif côté interface et relié à une fonction de réception Supabase et une navigation mobile dédiée.

**Conclusion : vitrine structurée et formulaire désormais actif côté interface, mais liaison métier incomplète.** Le formulaire transmet les demandes à une table d'entrée sécurisée et celles-ci sont consultables dans l'ERP par l'administration et le secrétariat. En revanche, la conversion d'une demande en fiche client, devis ou intervention n'est pas encore disponible. Les coordonnées et mentions légales restent incomplètes, les visuels de réalisations sont illustratifs et la recette réelle du site et de la réception reste à effectuer.

Cet audit est une revue du code et de la capture, pas une recette navigateur en production. Les comportements responsive, les performances réelles et les scores Lighthouse ne sont donc pas déclarés comme testés.

## 2. Audit de la barre de navigation

### Éléments conformes
- Les huit liens visibles sur la capture correspondent aux routes publiques présentes : Accueil, Professionnels, Particuliers, Services, Réalisations, Conseils, À propos et Contact.
- Le composant prévoit un logo cliquable vers l'accueil.
- Le bandeau supérieur donne accès à l'espace client.
- Un bouton « Devis / dépannage » est prévu sur ordinateur et dans le menu mobile.
- Le menu mobile dispose d'un bouton avec libellé accessible, `aria-expanded`, `aria-controls`, fermeture après sélection et fermeture avec Échap.
- Le lien d'évitement « Aller au contenu principal » est présent.
- L'en-tête reste visible pendant le défilement.

### Défauts et risques relevés
| Priorité | Constat | Conséquence |
|---|---|---|
| P1 | Le lien actif est identifié par `aria-current="page"` et une couleur dédiée ; le focus clavier dispose d'un anneau visible. Le repère animé de navigation reste toutefois principalement visuel. | Vérifier que l'état actif et le focus restent perceptibles avec les contrastes, le zoom et les préférences de mouvement du navigateur. |
| P1 | Le menu desktop est affiché au breakpoint `xl` (1280 px) ; en dessous, le bouton de navigation mobile prend le relais. | Vérifier les largeurs réelles autour de 1280 px et le comportement du menu mobile sur les tablettes et petits ordinateurs. |
| P2 | Les huit rubriques ont toutes le même poids visuel. Le bouton de conversion est séparé du groupe de navigation. | L'action principale « Devis / dépannage » peut être moins immédiatement repérable que les liens informatifs. |
| P2 | La capture fournie montre uniquement la rangée de liens et ne permet pas de vérifier le logo, le bandeau supérieur, le bouton d'action, ni le comportement mobile. | Validation visuelle incomplète à partir de la capture seule. |

### Améliorations prévues
1. Ajouter un état actif visible au lien correspondant à la page courante et un état `:focus-visible` homogène.
2. Tester les largeurs 1024, 1100, 1280, 1440 px ; ajuster le breakpoint, les espacements ou le menu compact si nécessaire.
3. Renforcer la hiérarchie : conserver les rubriques, mais faire ressortir « Devis / dépannage » comme action principale.
4. Vérifier le menu mobile sur 360, 390 et 430 px, y compris clavier, lecteur d'écran et fermeture après navigation.
5. Vérifier que le logo conserve une taille et une lisibilité suffisantes dans l'en-tête et le pied de page.

## 3. Audit des huit pages publiques

| Page | État constaté dans le code | Défaut / amélioration prévue |
|---|---|---|
| Accueil | Hero, deux publics, services, visuels, méthode et appel au contact. | Ajouter des preuves concrètes : zone couverte, délais réalistes, engagements vérifiés, coordonnées et réalisations. Éviter les promesses non confirmées. |
| Professionnels | Parcours ciblant restaurants, boulangeries, hôtels, commerces et entreprises. | Ajouter des cas d'usage détaillés, les équipements réellement pris en charge, les contrats de maintenance disponibles et la zone d'intervention. |
| Particuliers | Parcours climatisation résidentielle et froid domestique. | Préciser les types d'appareils pris en charge, les limites d'intervention et le secteur couvert. |
| Services | Froid commercial, chambres froides, climatisation, installation, maintenance et dépannage. | Clarifier les prestations réellement proposées, les exclusions, le processus de devis et les conditions de déplacement. |
| Réalisations | Galerie explicitement présentée comme illustrations métier provisoires. | Remplacer progressivement les illustrations par des chantiers authentiques, légendés et publiés avec autorisation. Ne jamais présenter une image générique comme une réalisation de l'entreprise. |
| Conseils | Quatre conseils statiques sur climatisation, froid commercial, chambre froide et dépannage. | Construire une bibliothèque d'articles datés, relus techniquement, catégorisés et reliés aux prestations. |
| À propos | Présentation de la démarche et des principes de travail. | Ajouter l'histoire, l'équipe, les compétences, les certifications et les assurances uniquement après vérification documentaire. |
| Contact | Formulaire détaillé adapté aux professionnels et particuliers, actif côté interface et relié à `public-intake`. | Vérifier la configuration réelle des secrets/origines et l'enregistrement effectif. La demande arrive dans une boîte d'entrée ERP, mais sa conversion en client/devis/intervention n'est pas encore intégrée. |

## 4. Blocages avant ouverture publique

### P0 — À résoudre avant publication commerciale
- Les coordonnées du pied de page sont encore des textes provisoires : téléphone, e-mail et adresse à confirmer.
- Les mentions légales contiennent des champs entre crochets : forme juridique, adresse du siège, immatriculation, directeur de publication, coordonnées et hébergeur.
- La politique de confidentialité indique que le responsable de traitement, les durées de conservation, les destinataires et le canal d'exercice des droits restent à confirmer.
- Le formulaire est actif côté interface. La fonction Edge peut toutefois refuser l'envoi si `PUBLIC_SITE_ORIGINS`, `PUBLIC_INTAKE_RATE_LIMIT_SALT` ou les paramètres Supabase ne sont pas configurés. La réception effective n'est pas certifiée par le seul affichage du formulaire.
- Les informations d'entreprise doivent être consolidées avant de remplacer les champs provisoires. Les informations déjà communiquées par le dirigeant ne remplacent pas les autres mentions obligatoires manquantes.

### P1 — À traiter pour une vitrine commerciale crédible
- Constituer une galerie de réalisations authentiques avec autorisations.
- Confirmer la zone géographique et les modalités de déplacement.
- Ajouter des coordonnées cliquables lorsque validées : téléphone, e-mail et éventuellement WhatsApp professionnel.
- Ajouter des preuves vérifiables : équipe, qualifications, assurances, références ou témoignages autorisés.
- Clarifier les délais de réponse et la gestion des urgences sans promettre une disponibilité non garantie.

## 5. Référencement, médias et performance

### Points déjà présents
- Les routes publiques disposent de titres et descriptions dédiés.
- Les balises Open Graph de base sont présentes.
- La langue du document est déclarée en français.
- Les images principales utilisent des attributs de chargement adaptés à plusieurs endroits.
- Le fichier robots.txt exclut les routes `/app` et `/connexion` de l'exploration.

### Améliorations à prévoir
1. Définir le domaine canonique final puis ajouter les URL canoniques et un sitemap.xml.
2. Ajouter une image Open Graph dédiée et vérifier les aperçus de partage.
3. Ajouter les données structurées adaptées à l'entreprise et aux services, uniquement avec des coordonnées et zones vérifiées.
4. Optimiser les images : formats modernes, dimensions adaptées, compression et textes alternatifs utiles.
5. Vérifier les images distantes Unsplash : pertinence réelle avec le froid/climatisation, droits/licences et disponibilité. Les remplacer par des photos de l'entreprise dès que possible.
6. Mesurer Lighthouse sur Accueil, Services et Contact, sur mobile et ordinateur ; corriger les problèmes observés plutôt que viser un score isolé.

## 6. Formulaire de contact : contrôle fonctionnel

### Déjà présent dans le code
- Choix professionnel / particulier.
- Nom, téléphone, ville, type de demande et description.
- Informations conditionnelles selon le type de demande.
- Niveau d'urgence, consentement et lien vers la politique de confidentialité.
- Limites de longueur et validation HTML côté navigateur.
- Le formulaire tente l'envoi vers la fonction Edge `public-intake` ; l'interface n'affiche un succès qu'après une réponse sans erreur du serveur.

### À compléter pour fiabiliser l'exploitation
- Recette complète de l'envoi vers la fonction sécurisée et contrôle des erreurs réseau, avec une demande fictive suivie jusqu'à la boîte ERP.
- Vérification du refus des demandes invalides, de l'origine non autorisée, du honeypot et du contrôle de débit.
- Vérification de la réception par les seuls profils habilités et du comportement en cas de configuration serveur manquante.
- Politique de conservation, suppression/anonymisation et procédure de réponse aux demandes relatives aux données.
- Test réel sur téléphone et ordinateur avec données fictives.

## 7. Plan d'amélioration priorisé

| Phase | Travaux | Critère de validation |
|---|---|---|
| 1 — Navigation et ergonomie | État actif, focus clavier, adaptation des breakpoints, contrôle du menu mobile. | Aucun chevauchement ni débordement sur les résolutions de recette ; navigation clavier claire. |
| 2 — Identité et crédibilité | Coordonnées validées, zone d'intervention, présentation de l'entreprise, preuves et photos autorisées. | Aucune donnée provisoire ou affirmation non vérifiée sur les pages publiques. |
| 3 — Contact opérationnel | Finaliser confidentialité, activer le service sécurisé, tester réception et traitement. | Une demande de test arrive dans la boîte interne autorisée, sans création automatique de documents ERP. |
| 4 — Contenu métier | Enrichir les pages de services, les réalisations et les conseils. | Contenu exact, utile, illustré et validé par l'entreprise. |
| 5 — SEO et performance | Domaine canonique, sitemap, Open Graph, données structurées, optimisation médias. | Contrôles SEO et Lighthouse documentés sur les pages principales. |
| 6 — Recette finale | Tests multi-navigateurs, mobiles, accessibilité, erreurs console, liens et formulaires. | Toutes les anomalies bloquantes corrigées et recette signée avant ouverture. |

## 8. État de validation

- Revue du code des pages publiques : effectuée.
- Revue du composant de navigation : effectuée.
- Revue du formulaire et des pages légales : effectuée.
- Tests réels sur navigateur et téléphone : non effectués dans cet audit.
- Mesures Lighthouse : non effectuées.
- Validation juridique finale : en attente des informations officielles de l'entreprise.
- Formulaire public : désactivé volontairement.

**Décision :** poursuivre les améliorations de navigation et de présentation, mais ne pas annoncer la vitrine comme prête à recevoir le public tant que les blocages P0 et la recette finale ne sont pas levés.
## 9. Correctifs engagés après l'audit

Date de mise à jour : 7 décembre 2026

- [x] Ajout d'un état actif sur les liens desktop et mobile, avec l'attribut accessible `aria-current="page"`.
- [x] Ajout d'un indicateur de focus clavier visible sur les liens desktop.
- [x] Déplacement du passage au menu desktop de `lg` (1024 px) à `xl` (1280 px), afin d'éviter de comprimer huit liens, le logo et le bouton d'action sur les largeurs intermédiaires. Le menu compact reste disponible en dessous de ce seuil.
- [ ] Vérifier visuellement les largeurs 1024, 1100, 1280 et 1440 px dans un navigateur réel.
- [ ] Vérifier le focus clavier et le menu mobile sur appareils réels.

Le correctif est enregistré dans `src/components/public-site.tsx`. La validation par les contrôles CI du commit doit être suivie séparément ; elle ne remplace pas les tests visuels sur navigateur.
### Correctif complémentaire — page d'accueil

- [x] Correction du contraste du bouton secondaire : sa variante claire utilise désormais un texte et une bordure foncés sur fond clair ; la variante sur fond sombre conserve le texte blanc.
- [x] Ajout d'un indicateur de focus clavier visible aux boutons d'appel à l'action.
- [ ] Vérifier le contraste réel et l'apparence des deux variantes sur navigateur, ordinateur et mobile.

Fichier modifié : `src/components/public-site.tsx`.
## 10. Page Services — audit et amélioration

Constats sur le code existant :
- Les six domaines de services sont présentés avec une description, mais les cartes de synthèse ne proposaient pas de passage direct vers la demande de contact.
- Les prestations détaillées, les questions fréquentes, les parcours professionnels/particuliers et les limites de disponibilité sont déjà présents.
- Les textes évitent de promettre des délais, tarifs ou zones non confirmés ; conserver cette prudence.
- Les visuels de la page sont des illustrations génériques et ne doivent pas être présentés comme des chantiers WANDA FROID.

Correctif enregistré :
- [x] Ajout d'un lien « Demander une étude » sur chacune des six cartes de service, dirigé vers la page Contact.
- [x] Style de focus clavier visible sur ces liens.

À tester :
- [ ] Vérifier les six liens sur ordinateur et mobile.
- [ ] Vérifier la bonne réception du formulaire Contact avant activation publique.
- [ ] Remplacer progressivement les illustrations génériques par des photos autorisées de réalisations réelles, sans les attribuer à WANDA FROID avant confirmation.
- [ ] Faire valider les intitulés et le périmètre technique réel des prestations par l'entreprise.

Fichier modifié : `src/components/public-site.tsx`.
## 11. Parcours Professionnels / Particuliers — amélioration

Constat : les cartes de besoins propres à chaque public décrivaient les contextes (restaurants, boulangeries, hôtels, commerces, entreprises ; ou besoins résidentiels) mais ne proposaient pas de lien direct depuis chaque carte vers la prise de contact.

Correctif :
- [x] Ajout d'un lien « Parler de ce besoin » sur chacune des six cartes du parcours professionnel et des six cartes du parcours particulier.
- [x] Liens dirigés vers Contact avec focus clavier visible.
- [x] Conservation des formulations prudentes : les interventions, disponibilités et zones restent à confirmer après étude.

À vérifier :
- [ ] Tester les douze liens et le rendu responsive.
- [ ] Faire confirmer par WANDA FROID le périmètre réel de chaque prestation et les catégories de clients effectivement desservies.
- [ ] Tester le formulaire et son acheminement avant activation publique.

Fichier modifié : `src/components/public-site.tsx`.
## 12. Page Réalisations — amélioration

Constats :
- La page indique déjà clairement que les visuels de la galerie sont des illustrations métier et non des chantiers attribués à WANDA FROID.
- Elle précise que les projets réels ne seront publiés qu'avec des informations vérifiées et les autorisations nécessaires.
- La galerie ne proposait pas encore de lien direct vers le formulaire depuis chaque carte illustrative.

Correctif enregistré :
- [x] Ajout du lien « Demander une étude similaire » sur chaque carte illustrative, vers Contact.
- [x] Focus clavier visible sur le nouveau lien.
- [x] Conservation de l'avertissement indiquant que les images ne représentent pas des réalisations confirmées de WANDA FROID.

À faire :
- [ ] Remplacer les illustrations par des photos de projets réels uniquement après vérification et autorisation écrite.
- [ ] Pour chaque réalisation, recueillir le type de site, le besoin, les équipements, le périmètre des travaux et les résultats constatés.
- [ ] Vérifier l'affichage responsive et tous les liens.

Fichier modifié : `src/components/public-site.tsx`.

## 13. Page Conseils — catégorisation et passage à l'intervention

Constats :
- La page présentait quatre conseils sous forme de cartes statiques, sans filtre par sujet.
- Les conseils ne proposaient pas de lien direct depuis chaque carte vers la demande d'intervention.

Correctifs enregistrés :
- [x] Classement des quatre conseils dans les catégories Climatisation, Froid commercial, Chambre froide et Dépannage.
- [x] Ajout d'un filtre interactif « Tous » / catégorie, avec état sélectionné accessible via `aria-pressed` et annonce du nombre de conseils affichés.
- [x] Refonte des cartes : catégorie visible, numérotation, hiérarchie typographique et encadré « À retenir ».
- [x] Ajout d'un lien « Demander une intervention » sur chaque conseil, vers la page Contact, avec focus clavier visible.
- [x] Conservation du bloc de sécurité et du rappel indiquant que les conseils ne remplacent pas la notice ni un diagnostic professionnel.

À vérifier :
- [ ] Tester le filtrage et les quatre liens sur ordinateur et mobile.
- [ ] Faire relire techniquement les conseils avant publication commerciale.
- [ ] Vérifier le parcours complet du formulaire Contact avant son activation publique ; celui-ci reste désactivé tant que les prérequis ne sont pas validés.

Fichier modifié : `src/components/public-site.tsx`.

## 14. Page À propos — présentation et crédibilité

Constats :
- La page expliquait la démarche de l'entreprise, mais sa présentation restait concentrée sur un texte introductif et trois principes.
- Les parcours professionnels et particuliers n'étaient pas directement accessibles depuis cette page.
- Les informations de crédibilité (références, certifications, garanties, équipe, ancienneté et zone de couverture) ne sont pas encore documentées ; elles ne doivent pas être inventées.

Correctifs enregistrés :
- [x] Refonte du bloc de présentation avec hiérarchie visuelle renforcée et appels à l'action vers Contact et Services.
- [x] Ajout de deux cartes d'orientation vers les parcours Professionnels et Particuliers.
- [x] Présentation de la prise en charge en quatre étapes : écoute, analyse du contexte, proposition, intervention et compte rendu.
- [x] Ajout d'un bloc listant les informations utiles à préparer avant le premier échange, sans les rendre obligatoires.
- [x] Ajout d'un accès direct au contact depuis le bloc de préparation.
- [x] Conservation d'une note de transparence : aucune certification, référence, garantie, assurance, ancienneté, équipe ou zone géographique n'est annoncée sans justificatif.
- [x] Mise en page responsive et styles de focus visibles sur les liens et boutons ajoutés.

À vérifier :
- [ ] Contrôler le rendu sur ordinateur et mobile, notamment le chevauchement visuel de l'encart superposé à la photo.
- [ ] Faire valider la description de la méthode par l'entreprise.
- [ ] Ajouter les éléments de preuve uniquement lorsque les documents et autorisations sont disponibles.
- [ ] Tester les liens et le parcours Contact ; le formulaire public reste désactivé tant que ses prérequis ne sont pas validés.

Fichier modifié : `src/components/public-site.tsx`.


## 15. Page Contact — clarification du parcours de demande

Correctifs enregistrés :
- [x] Organisation du formulaire en trois étapes lisibles : profil et coordonnées, demande et équipement, précisions et consentement.
- [x] Clarification visible des champs obligatoires (*) et facultatifs.
- [x] Ajout d'une aide pour préparer les informations utiles sans imposer les données facultatives inconnues.
- [x] Renforcement du focus clavier sur le choix Professionnel / Particulier.
- [x] Message d'indisponibilité explicite : lorsque la configuration d'envoi est désactivée, les données saisies ne sont ni transmises ni enregistrées.
- [x] Ajout d'un accusé de réception visible après un envoi réussi, précisant qu'il ne confirme ni rendez-vous ni délai d'intervention.
- [x] Rappel avant envoi qu'une demande ne vaut pas confirmation automatique d'un devis ou d'une intervention immédiate.

À vérifier avant activation :
- [ ] Tester chaque branche conditionnelle (professionnel / particulier et chaque nature de demande).
- [ ] Vérifier la validation des champs, le consentement, le honeypot et les retours d'erreur réseau.
- [ ] Réaliser un envoi de test contrôlé et vérifier la réception par les seuls profils habilités.
- [ ] Confirmer la politique de confidentialité et la durée de conservation avant toute collecte réelle.
- [ ] Contrôler le rendu du formulaire sur mobile et ordinateur avec un navigateur réel.

Fichier modifié : `src/components/public-contact-page.tsx`. Le formulaire reste désactivé tant que les prérequis techniques et juridiques ne sont pas validés.


## 16. Mentions légales et confidentialité — transparence des informations

Correctifs enregistrés :
- [x] Remplacement de la mention générique « identifiants à compléter » par les identifiants communiqués pour WANDA FROID : SIREN 130 953 920, SIRET 130 953 920 00019, code NAF 43.22B et TVA FR35 130 953 920.
- [x] Maintien explicite des champs non connus : forme juridique / dénomination exacte, adresse du siège, directeur de publication, contact officiel et coordonnées légales de l'hébergeur.
- [x] Ajout d'une note indiquant que les identifiants communiqués doivent être rapprochés d'un justificatif officiel avant publication définitive.
- [x] Réécriture de la description des données du formulaire pour correspondre aux champs effectivement présents et à la façon dont les précisions conditionnelles sont regroupées dans le message.
- [x] Ajout d'une information sur l'empreinte cryptographique d'adresse IP utilisée pour la limitation anti-abus, sans prétendre que sa durée de conservation est déjà définie.
- [x] Identification des éléments à documenter sur Supabase et les autres prestataires : entités juridiques, sous-traitants, région, transferts éventuels et garanties.
- [x] Clarification du rôle pressenti du responsable du traitement, de la finalité et du consentement prévu dans le formulaire, en laissant à confirmer la base juridique définitive.

Bloquants avant publication / collecte réelle :
- [ ] Vérifier les identifiants de l'entreprise avec un justificatif officiel et compléter forme juridique, dénomination et adresse.
- [ ] Renseigner les coordonnées du directeur de publication et un contact public fonctionnel.
- [ ] Confirmer l'hébergeur du site web, ses coordonnées légales et les informations de publication obligatoires.
- [ ] Faire valider la base juridique, les destinataires, les prestataires/sous-traitants, les régions d'hébergement et les transferts éventuels.
- [ ] Définir les durées de conservation distinctes pour les demandes et les données techniques anti-abus, ainsi que les procédures d'effacement.
- [ ] Définir le canal de contact et le processus de traitement des demandes relatives aux données personnelles.
- [ ] Faire relire les mentions par une personne compétente au regard des obligations applicables en France et, le cas échéant, dans les pays où l'entreprise traite des données.

Fichier modifié : `src/components/public-site.tsx`. Les pages restent signalées comme à finaliser ; le formulaire public demeure désactivé. Aucun texte ne doit être interprété comme une validation juridique définitive.


## 17. Audit du pied de page, des liens et de la navigation — 7 décembre 2026

### Contrôles du code effectués
- [x] Comparaison des destinations internes utilisées par la vitrine avec les fichiers de routes présents dans `src/routes`.
- [x] Confirmation des destinations publiques : Accueil, Professionnels, Particuliers, Services, Réalisations, Conseils, À propos, Contact, Mentions légales et Confidentialité.
- [x] Confirmation de la route `/connexion` utilisée par le lien « Espace client ».
- [x] Vérification des destinations de la navigation principale, des appels à l'action de la galerie et des liens du pied de page : aucune destination interne incorrecte n'a été relevée dans le composant audité.
- [x] Vérification de la présence du lien d'évitement vers `#contenu-principal` et de la cible correspondante sur l'élément `main`.

### Défauts corrigés
- [x] Le logo du pied de page est désormais un lien vers l'accueil, avec un nom accessible explicite.
- [x] Le groupe « Explorer » est désormais balisé comme une navigation distincte avec le libellé « Navigation de pied de page ».
- [x] Ajout d'indicateurs `focus-visible` contrastés aux liens du pied de page, y compris le lien vers le formulaire de contact.
- [x] Conservation des coordonnées provisoires comme telles : aucun numéro de téléphone, e-mail ou adresse n'a été inventé ni rendu cliquable.

### Points restant à contrôler
- [ ] Parcourir réellement chaque lien sur navigateur après déploiement, y compris les liens légaux et l'accès à la connexion.
- [ ] Tester au clavier l'ordre de tabulation, le contraste des anneaux de focus et le retour à l'accueil depuis le logo.
- [ ] Vérifier le menu mobile sur plusieurs largeurs et après navigation ; le contrôle du code ne remplace pas le test sur appareil.
- [ ] Renseigner les coordonnées officielles avant d'ajouter des liens `tel:`, `mailto:` ou une adresse cartographique.

### Conclusion
Le contrôle statique des destinations internes n'a pas révélé de route manquante parmi les liens analysés. Le pied de page a été renforcé pour la navigation clavier et le logo est maintenant cliquable. La recette visuelle et fonctionnelle sur navigateur reste à effectuer ; aucune validation de déploiement ou de production n'est revendiquée.

Fichier modifié : `src/components/public-site.tsx`.


## 18. Contrôle complémentaire accessibilité des liens et commandes — 7 décembre 2026

### Défauts corrigés dans le code
- [x] Ajout d'un focus clavier visible sur le logo de l'en-tête, avec un libellé accessible « WANDA FROID — accueil ».
- [x] Ajout d'un focus clavier visible sur les liens Mentions légales et Confidentialité du pied de page.
- [x] Ajout d'un focus clavier visible sur le lien d'accès à l'espace client depuis la page Contact.
- [x] Ajout d'un focus clavier visible sur le bouton d'envoi du formulaire, sans modifier son état de désactivation ni ses conditions d'activation.

### Contrôles statiques des médias
- [x] Les images de fond des héros sont marquées décoratives (`alt=""`) : le titre et le texte du héros portent le contenu.
- [x] Les images de cartes métier disposent d'un texte alternatif descriptif dans les données de la galerie.
- [x] Les images de la galerie sont accompagnées d'une mention explicite indiquant qu'il s'agit d'illustrations métier et non de réalisations confirmées.
- [ ] Vérifier sur préproduction le chargement effectif des images distantes, leurs droits d'utilisation, leur pertinence visuelle et leur comportement en réseau lent.
- [ ] Prévoir des images locales optimisées et une solution de remplacement si une source distante devient indisponible.

### Limites de validation
Cette passe est une inspection statique du code. Elle ne confirme pas le contraste calculé, l'ordre de tabulation sur navigateur, le chargement réel des images, les performances, ni le rendu tactile. Le formulaire reste désactivé tant que les conditions techniques et juridiques ne sont pas validées.

Fichiers modifiés :
- `src/components/public-site.tsx`
- `src/components/public-contact-page.tsx`


## 19. Audit commercial — cohérence des promesses et conversion — 7 décembre 2026

### Constats sur le contenu
- Les deux publics sont bien distingués : professionnels (restauration, boulangeries, hôtellerie, commerces alimentaires, entreprises) et particuliers (climatisation et froid domestique).
- Les prestations affichées couvrent le froid commercial, la climatisation, les chambres froides, l'entretien, le dépannage et le conseil. Le site rappelle que la prise en charge dépend du matériel, des compétences, des moyens et de la zone d'intervention.
- Les textes ne donnent pas de prix, de délais garantis, de zone d'intervention précise ni de certifications non documentées.
- Une formulation « intervenant qualifié » affirmait toutefois un niveau de qualification qui n'a pas été documenté dans les informations disponibles.
- La formule « votre confort assuré » pouvait être comprise comme une promesse de résultat.
- Le pied de page et les visuels génériques pouvaient laisser croire que les photographies représentaient des chantiers de l'entreprise.
- Le formulaire utilisait le préfixe téléphonique « +237 », alors que les informations d'entreprise renseignent une société immatriculée en France. Le pays réel des clients et la zone d'intervention n'étant pas confirmés, imposer cet indicatif était injustifié.
- Le parcours Contact reste incomplet du point de vue commercial : le formulaire est volontairement désactivé et les coordonnées publiques officielles ne sont pas renseignées. Les appels à l'action aboutissent donc à une page de préparation, pas à une demande effectivement transmise.

### Correctifs enregistrés
- [x] Remplacement de « Le froid maîtrisé, votre confort assuré » par une formulation descriptive qui ne garantit pas un résultat.
- [x] Remplacement de « Des installations fiables pour votre activité » par une formulation centrée sur les domaines de service, sans promesse de fiabilité absolue.
- [x] Suppression de l'affirmation non documentée « intervenant qualifié » dans la description du diagnostic.
- [x] Remplacement de « Notre équipe » par « WANDA FROID » afin de ne pas affirmer un effectif non confirmé.
- [x] Remplacement des CTA « Contacter WANDA FROID » par « Préparer ma demande » dans les appels à l'action concernés.
- [x] Remplacement du placeholder téléphonique « +237 » par « Indicatif pays + numéro », sans présumer du pays d'intervention.
- [x] Ajout dans le pied de page d'une mention générale précisant que les photographies sont illustratives et ne constituent pas des références de chantiers WANDA FROID.

### Blocages commerciaux avant ouverture au public
- [ ] Définir et confirmer la zone géographique réelle d'intervention, les villes/pays desservis et les éventuelles limites de déplacement.
- [ ] Confirmer que chaque famille de prestations affichée correspond à une capacité réellement disponible (notamment chambres froides, froid domestique, ventilation et circuits frigorifiques).
- [ ] Renseigner au moins un canal de contact officiel et testé (téléphone et/ou e-mail), avec indicatif cohérent avec la clientèle ciblée.
- [ ] Finaliser la réception sécurisée du formulaire, la confidentialité et les durées de conservation avant activation.
- [ ] Remplacer les visuels génériques par des photos autorisées de l'entreprise si disponibles ; conserver la mention illustrative tant que les images ne sont pas des références authentifiées.
- [ ] Faire valider les textes métier par le responsable technique, en particulier les limites des opérations proposées et les qualifications nécessaires.

### Décision
Le discours commercial est plus prudent et cohérent, mais la vitrine ne constitue pas encore un canal de conversion opérationnel : sans coordonnées publiées et avec un formulaire désactivé, un visiteur ne peut pas transmettre sa demande. Ne pas annoncer le site comme prêt à recevoir des prospects avant résolution de ce blocage.

Fichiers modifiés :
- `src/components/public-site.tsx`
- `src/components/public-contact-page.tsx`


## 20. Décision d'environnement et préparation de la production ERP — 7 décembre 2026

### Décision du responsable
- Le responsable a confirmé qu'aucun projet Supabase distinct n'a été créé pour la production.
- Décision : réutiliser le projet existant `teko-test` comme backend cible de production WANDA FROID, plutôt que créer un nouveau projet.
- Identifiant du projet : `gfvsdjtnbupckfuxrozy`.
- URL API : `https://gfvsdjtnbupckfuxrozy.supabase.co`.
- Le code de l'application référence déjà ce même projet dans `src/integrations/supabase/client.ts` et `supabase/config.toml` : aucun changement d'identifiant Supabase n'est requis pour cette décision.
- Le nom affiché dans Supabase reste `teko-test` ; le renommage du projet n'est pas disponible via les outils connectés utilisés pendant cet audit. Il faudra le renommer dans le tableau de bord Supabase si cette option est proposée, afin d'éviter toute confusion opérationnelle.

### Inventaire en lecture seule avant bascule
Vérification directe du projet actif :
- Statut Supabase : `ACTIVE_HEALTHY`.
- PostgreSQL : version 17.12.
- 20 tables métier dans les schémas `public` et `private`, toutes avec zéro ligne.
- Aucun utilisateur Auth (`auth.users` : 0).
- Un bucket Storage `intervention-attachments`, privé, sans fichier.
- Les migrations du socle WANDA FROID sont présentes dans l'historique Supabase.
- La fonction Edge `public-intake` est active, avec vérification JWT désactivée conformément à son usage public ; son contrôle d'origine, de débit et sa recette réelle restent à valider avant ouverture.
- Les tables métier auditées ont RLS activé.
- Un avertissement de performance reste signalé : plusieurs politiques permissives `UPDATE` sur `public.intervention_reports`. Il doit être examiné et corrigé ou justifié avant la recette finale.

**Conséquence : aucune remise à zéro n'est nécessaire à ce stade.** Les tables métier, comptes et objets Storage contrôlés sont déjà vides. Il faut conserver les migrations, les politiques RLS et le bucket privé, et ne pas supprimer le schéma existant.

### Sécurité de l'accès de démonstration
- Le traitement de l'accès de démonstration et l'affichage de ses identifiants sont limités aux builds de développement via `import.meta.env.DEV`.
- En build de production, les identifiants de démonstration ne sont plus affichés et une ancienne session stockée dans le navigateur ne peut plus ouvrir l'espace privé.
- Cette mesure ne transforme pas les modules de maquette en modules métier réels.

Commits de sécurité :
- `3f4b481` — accès de démonstration affiché et accepté uniquement en développement.
- `289d176` — session de démonstration refusée en build de production.

### État fonctionnel et limites
- Le dépôt contient encore des collections fictives (`mock-data.ts`, `mock-equipments.ts`, `mock-interventions.ts`, `mock-planning.ts`, `mock-contracts.ts`, `mock-documents.ts`, etc.) et un stockage navigateur `demo-store.ts`. Ces données ne doivent jamais être présentées comme des données métier partagées.
- La connexion Supabase réelle, les profils et les rôles sont présents. Aucun utilisateur Auth réel n'est encore créé ; les parcours E2E par rôle restent à réaliser.
- Plusieurs parcours métier sont reliés à la base (clients, sites, équipements, interventions, rapports, planning, contrats, devis et brouillons de factures), mais certains tableaux de bord, vues client et espaces secondaires restent des maquettes ou sont bloqués pour les comptes réels.
- Les factures ne sont pas encore émises fiscalement. Conserver cette limite tant que les mentions légales et paramètres de facturation ne sont pas validés.
- Le formulaire public possède une fonction Edge, mais son activation et ses tests de bout en bout restent à faire.
- Le workflow GitHub Actions observé est un workflow de validation (tests/build), pas une preuve de déploiement automatique.
- Aucun test navigateur/E2E en production ni déploiement public n'est revendiqué.

### Travaux obligatoires avant ouverture réelle
1. **Clarifier l'environnement** : confirmer dans le tableau de bord Supabase que le projet réutilisé est bien réservé à WANDA FROID ; éviter tout usage futur de ce projet pour des essais sans rapport avec l'entreprise.
2. **Sécurité DB** : traiter l'avertissement sur les politiques permissives de `intervention_reports`, exécuter les contrôles security/performance/health et vérifier RLS, privilèges, vues et fonctions.
3. **Identités** : créer les comptes Auth réels, attribuer les rôles réels et tester les parcours admin, technicien, secrétaire, employé et client. Ne jamais simuler les rôles dans le navigateur.
4. **Données** : initialiser les vrais clients, sites, équipements, collaborateurs et référentiels. Ne pas importer les jeux fictifs de démonstration.
5. **Modules** : terminer ou retirer du menu les écrans encore en maquette ; vérifier chaque bouton, formulaire, action, écriture réelle et refus d'accès.
6. **Facturation** : garder les factures en brouillon tant que l'adresse, la forme juridique, le régime/taux de TVA, les conditions de paiement, pénalités, mentions obligatoires et règles de numérotation ne sont pas confirmés.
7. **Formulaire public** : finaliser les secrets Edge Function, les origines CORS exactes, les règles de conservation/suppression et les tests d'envoi/réception.
8. **Exploitation** : choisir l'hébergement frontend, le domaine, HTTPS, les variables de configuration, les sauvegardes et tests de restauration, la surveillance et la procédure de support.
9. **Recette** : tests unitaires/build, navigateur responsive, E2E par rôle, pièces jointes privées, contrôle RLS, restauration et validation métier avant ouverture.

### Conclusion
Le projet Supabase existant est vide côté données métier et contient déjà le socle de schéma et de sécurité WANDA FROID. La décision de réutilisation est enregistrée. Le projet est désormais le backend cible choisi, mais **l'application complète n'est pas encore prête à être annoncée comme en production** : les modules maquette, les comptes réels, les contrôles de sécurité restants, la facturation, la configuration d'exploitation et la recette E2E doivent encore être terminés. Aucun déploiement public ni émission de facture n'a été effectué.


### Vérification opérationnelle complémentaire du backend — 7 décembre 2026

Contrôles exécutés en lecture seule sur le projet Supabase actif :

- Le projet est bien `ACTIVE_HEALTHY`, PostgreSQL 17.12, région `eu-north-1`.
- Les 20 tables du schéma `public` et les deux tables du schéma `private` sont vides (estimations PostgreSQL : 0 ligne). Les 82 entrées de migration Storage ne sont pas des données métier.
- Aucun utilisateur Auth et aucun objet Storage n'existent.
- Le bucket `intervention-attachments` est privé, limité à 8 Mio, avec les types JPEG, PNG, WebP et PDF. Les règles Storage contrôlent l'accès par rapport d'intervention et technicien assigné.
- Les tables publiques refusent le privilège SELECT au rôle `anon`. Le rôle `authenticated` dispose des privilèges SQL nécessaires, puis RLS restreint les lignes selon le profil et les rôles.
- La fonction Edge `public-intake` est active en version 2 avec `verify_jwt=false`, ce qui correspond à son endpoint public. Le code contrôle l'origine, la méthode, la taille, les champs, le consentement et le débit, et exige les secrets serveur. La présence effective et la valeur des secrets, les origines autorisées et l'envoi de bout en bout restent à vérifier ; ne pas activer le formulaire tant que ces contrôles ne sont pas faits.
- Le contrôle Supabase signale une seule anomalie de performance : deux politiques permissives `UPDATE` sur `public.intervention_reports` (`intervention_reports_review` et `intervention_reports_update_draft`). Elles correspondent à deux parcours métier distincts (validation par admin/secrétaire et mise à jour du brouillon par technicien assigné). Ne pas les supprimer sans fusion SQL conservant exactement les deux branches d'autorisation.
- Deux tables internes du schéma `private` ont RLS activé sans politiques : `equipment_fluid_change_log` et `public_intake_rate_limits`. Leur accès doit être revu au niveau des privilèges et des fonctions qui les utilisent ; ne pas leur ajouter de politique client par défaut.

Point de vigilance Supabase : depuis le 30 octobre 2026, les nouvelles tables publiques ne sont plus automatiquement exposées à la Data API. Les droits SQL ci-dessus ont été vérifiés, mais l'exposition effective du schéma doit aussi être contrôlée dans les paramètres Data API avant la recette client.

Aucune suppression de table, de migration, de compte, de bucket ou de fichier n'a été exécutée. Le nettoyage demandé n'est pas nécessaire : les données métier contrôlées sont déjà absentes. Le socle existant doit être conservé.


## 21. Revue complémentaire — Réalisations, Conseils, À propos et Contact — 9 décembre 2026

### Réalisations
- [x] Vérification du texte du héros et de la galerie : les visuels sont identifiés comme des illustrations métier, pas comme des chantiers WANDA FROID.
- [x] La page précise que les projets authentiques ne seront publiés qu'avec des informations vérifiées et les autorisations nécessaires.
- [x] Les cartes disposent d'un accès vers Contact et la page ne fabrique ni références clients, ni résultats de travaux.
- [ ] Ajouter les premières réalisations réelles uniquement après collecte des photos, descriptions techniques et autorisations écrites.
- [ ] Vérifier les droits d'utilisation et le chargement des images externes sur le domaine de préproduction.

### Conseils
- [x] Vérification des quatre conseils disponibles : climatisation, froid commercial, chambre froide et préparation d'une demande de dépannage.
- [x] Le filtre de catégorie utilise des boutons avec état sélectionné aria-pressed et une annonce du nombre de résultats.
- [x] Les conseils renvoient vers Contact et rappellent les limites des gestes accessibles au public.
- [x] Le bloc sécurité déconseille l'ouverture des circuits frigorifiques et le démontage des composants électriques ; les conseils sont explicitement présentés comme généraux.
- [ ] Faire relire les conseils par le responsable technique avant publication commerciale.
- [ ] Enrichir la bibliothèque avec des articles datés, une source ou un auteur identifié et une date de révision, sans publier de consigne technique non validée.

### À propos
- [x] La page présente une démarche en quatre étapes et distingue les parcours professionnels et particuliers.
- [x] Les références, certifications, assurances, effectifs, ancienneté et zones de couverture ne sont pas inventés ; un avertissement indique qu'ils restent à documenter.
- [ ] Compléter l'histoire et les preuves de crédibilité seulement après validation par l'entreprise.

### Contact et formulaire
- [x] Le formulaire est organisé en trois sections, distingue professionnels et particuliers et adapte certains champs au motif de la demande.
- [x] Le téléphone est obligatoire et contrôlé côté navigateur ; l'adresse e-mail reste facultative. Le formulaire comporte une validation de consentement, des limites de longueur et un champ honeypot.
- [x] Le niveau d'urgence précise qu'il ne garantit ni intervention immédiate ni délai de prise en charge.
- [x] Lorsque la configuration désactive le formulaire, un message visible explique que les données saisies ne sont ni transmises ni enregistrées et le bouton d'envoi est désactivé.
- [ ] Ne pas activer le formulaire avant validation des origines autorisées, secrets serveur, règles de conservation, réception par les seuls profils habilités et essai réel de bout en bout.
- [ ] Faire valider la base juridique et les mentions de consentement/confidentialité par le responsable compétent ; ne pas assimiler le simple contrôle CI à une validation juridique.

### Mentions légales et confidentialité
- [x] Les identifiants d'entreprise connus sont présentés comme des informations communiquées, avec demande de rapprochement à un justificatif officiel.
- [x] Les champs inconnus (forme juridique, adresse, directeur de publication, contact, hébergeur) restent explicitement à compléter.
- [x] La politique de confidentialité décrit les catégories de données du formulaire et signale les durées de conservation, prestataires, transferts et modalités d'exercice des droits qui restent à confirmer.
- [ ] Compléter les informations officielles et faire valider l'ensemble avant toute ouverture publique.
- [ ] Confirmer les informations juridiques et opérationnelles sur les prestataires, l'hébergement et les éventuels transferts de données.

### Validation technique
- Le workflow GitHub Actions 48248024032 associé au commit 07138c1e835005991c229ab3a3946a9500af358d est terminé avec succès.
- Ce résultat valide les contrôles automatisés exécutés dans ce workflow ; il ne constitue pas une recette visuelle sur téléphone, un test Lighthouse, une validation juridique ni une preuve de réception réelle du formulaire.

### Décision
Les pages Réalisations, Conseils, À propos et Contact présentent un contenu prudent et des parcours cohérents dans le code examiné. Les principaux blocages avant ouverture restent inchangés : informations officielles et légales à compléter, validation technique/juridique du formulaire et recette réelle sur appareils. **Le site vitrine ne doit toujours pas être annoncé comme prêt pour une ouverture commerciale publique.**


## 22. Métadonnées globales et cohérence linguistique — 9 décembre 2026

### Constats
- [x] Le document HTML racine déclare le français avec lang="fr".
- [x] Les pages publiques examinées disposent de titres, descriptions et balises Open Graph propres à leurs routes.
- [x] Le fichier robots.txt autorise l'exploration des pages publiques et exclut /app et /connexion.
- [ ] Aucun sitemap.xml n'est présent dans le dépôt.
- [ ] Aucun domaine définitif n'a été communiqué ; ne pas inventer de canonical, de sitemap avec URL absolue ni de données structurées LocalBusiness avec coordonnées non vérifiées.
- [x] La métadonnée Open Graph globale contenait encore l'ancien slogan « Le froid maîtrisé, votre confort assuré », déjà abandonné car il pouvait être interprété comme une promesse de résultat.
- [x] Le lien de retour de la page d'erreur racine était resté en anglais alors que l'interface est en français.

### Correctifs enregistrés
- [x] Remplacement du titre Open Graph global par « WANDA FROID | Froid, climatisation et maintenance ».
- [x] Traduction du lien « Go home » en « Retour à l’accueil ».

Fichier modifié : src/routes/__root.tsx.

### À faire après confirmation du domaine
- [ ] Définir les URL canoniques des pages publiques.
- [ ] Générer et publier un sitemap.xml avec uniquement les routes publiques canoniques.
- [ ] Vérifier les aperçus de partage social avec le domaine et une image Open Graph définitifs.
- [ ] Ajouter les données structurées d'entreprise uniquement après validation de l'adresse, du téléphone, du site et de la zone réellement desservie.

Ces correctifs sont des changements de métadonnées et de libellé. Ils ne remplacent pas la recette navigateur, la mesure Lighthouse ni la validation des informations officielles.


## 23. Contrôle SEO technique et indexation des espaces — 9 décembre 2026

### Pages publiques et liens internes
- [x] Les routes publiques principales examinées existent : Accueil, Services, Professionnels, Particuliers, Réalisations, Conseils, À propos, Contact, Mentions légales et Confidentialité.
- [x] Les liens internes repérés dans le composant de vitrine pointent vers ces routes publiques ou vers la connexion ; aucun lien interne manifestement orphelin n'a été relevé dans cette inspection statique.
- [x] Les pages publiques ont des titres et descriptions dédiés ; les descriptions distinguent les contenus et publics visés.
- [ ] Vérifier tous les liens depuis un navigateur déployé, y compris les liens du pied de page, les ancres, les retours arrière et les erreurs réseau. L'inspection du code ne prouve pas la disponibilité HTTP de chaque route.

### Espaces privés et indexation
- [x] La route /app déclare une directive robots noindex.
- [x] La route /connexion déclare une directive robots noindex.
- [x] Les routes /mot-de-passe-oublie et /reinitialiser-mot-de-passe déclarent également noindex.
- [x] Le fichier robots.txt interdit l'exploration de /app et /connexion.
- [x] L'accès aux pages de gestion reste protégé par authentification, vérification du profil actif et contrôle des rôles ; robots.txt et noindex ne sont pas des mécanismes de sécurité et ne remplacent pas ces contrôles.
- [ ] Vérifier les balises robots rendues dans le HTML final après déploiement et s'assurer qu'aucune page privée n'est exposée dans un sitemap.

### Domaine, sitemap et partage
- [x] Aucun sitemap.xml n'est actuellement présent dans le dépôt.
- [ ] Ne pas créer un sitemap avec une URL de domaine supposée : le domaine final n'est pas confirmé.
- [ ] Après confirmation du domaine, créer un sitemap contenant uniquement les URL publiques canoniques, puis vérifier qu'il ne référence aucune route privée.
- [ ] Ajouter une image Open Graph dédiée et vérifier le rendu sur les plateformes de partage lorsque le domaine et l'image finale seront disponibles.
- [ ] Vérifier les URL canoniques, les redirections HTTP/HTTPS et les réponses 404 sur l'hébergement final.

### Correctif enregistré
- [x] La couleur de thème du navigateur a été alignée sur la palette de marque communiquée : #0B2545 au lieu de #0B1F36.

Fichier modifié : src/routes/__root.tsx.

### Limites de cette passe
Cette vérification repose sur les routes, métadonnées et liens présents dans le dépôt. Elle ne constitue pas un crawl HTTP du site déployé, un test Search Console, une mesure Lighthouse ou une vérification des aperçus sociaux. Le domaine final restant à confirmer, les canonical, sitemap et données structurées d'entreprise sont volontairement différés.


## 24. Accessibilité clavier et mouvement réduit — 9 décembre 2026

### Vérifications et améliorations
- [x] Le site public possède déjà des indicateurs de focus dédiés sur plusieurs liens et contrôles interactifs.
- [x] Ajout d'un indicateur de focus clavier global pour les liens, boutons, champs, éléments summary et éléments explicitement tabulables : contour cyan visible avec décalage.
- [x] Renforcement de la prise en compte de `prefers-reduced-motion: reduce` : les animations et transitions non essentielles sont fortement réduites et le défilement fluide est neutralisé.
- [x] Les éléments décoratifs de l'image de couverture utilisent un texte alternatif vide ; les images informatives des sections ont un texte alternatif descriptif.
- [x] Les images de contenu repérées utilisent le chargement différé et le décodage asynchrone ; l'image de couverture principale est prioritaire.

Fichier modifié : src/styles.css.

### Limites et contrôles restant à faire
- [ ] Vérifier au clavier réel l'ordre de tabulation, l'absence de piège clavier, l'ouverture/fermeture du menu mobile et la visibilité du focus sur tous les fonds.
- [ ] Mesurer les contrastes effectifs de chaque combinaison de couleurs, notamment les textes cyan sur fond blanc et les textes secondaires.
- [ ] Vérifier avec un lecteur d'écran les titres, régions, libellés, annonces de filtres et messages d'erreur.
- [ ] Mesurer les décalages de mise en page (CLS) et les performances réseau sur le site déployé ; aucune valeur Lighthouse n'est affirmée dans cet audit.

### Performance des médias
Les images du site utilisent plusieurs URL Unsplash externes et des paramètres de taille. Le lazy loading est présent sur les images de contenu observées. Il reste à confirmer les dimensions réellement servies, la stabilité des URL, le cache, le poids transféré et le comportement en réseau mobile. Une migration vers des médias optimisés et maîtrisés par l'entreprise pourra être planifiée lorsque les visuels définitifs seront disponibles.


## 25. Lisibilité de l'indicateur de focus — 9 décembre 2026

Le contrôle du style global a révélé qu'un contour cyan clair seul pouvait manquer de contraste sur certains fonds blancs. Le contour clavier global a donc été corrigé : liseré marine avec halo blanc, afin de conserver une séparation visible sur surfaces claires et foncées.

Fichier modifié : src/styles.css.

Ce correctif améliore la visibilité du focus, mais ne constitue pas une certification WCAG de l'ensemble du site. Les contrastes de tous les textes, états actifs, placeholders, icônes et composants doivent encore être mesurés sur les pages rendues.


## 26. Contraste des textes d'accent et sémantique du choix de profil — 9 décembre 2026

### Corrections appliquées
- [x] Les textes d'accent cyan/bleu utilisés sur les surfaces claires des pages publiques ont été assombris vers `#076B8D`. Le cyan de marque reste utilisé pour les éléments décoratifs, fonds, contours et accents qui ne portent pas de texte courant.
- [x] Le même ajustement a été appliqué aux liens et libellés colorés du formulaire de contact.
- [x] Le choix « Professionnel / Particulier » du formulaire est désormais exposé comme un groupe nommé aux technologies d'assistance (`role="group"`, `aria-label="Type de client"`), tandis que les boutons conservent leur état `aria-pressed`.

### Contraste indicatif
Le rapport de contraste calculé entre `#076B8D` et le blanc est d'environ 6,0:1, au-dessus du seuil WCAG AA de 4,5:1 pour du texte normal. Cette valeur porte uniquement sur cette paire de couleurs et ne certifie pas toutes les combinaisons présentes sur le site.

Fichiers modifiés :
- src/components/public-site.tsx
- src/components/public-contact-page.tsx

### Vérifications restantes
- [ ] Contrôler visuellement chaque état sur les pages rendues et les fonds réellement utilisés.
- [ ] Tester les boutons de choix du profil au clavier et avec un lecteur d'écran.
- [ ] Exécuter une analyse automatisée axe/WAVE et compléter par une recette manuelle.


## 27. Contraste des boutons d'action principaux — 9 décembre 2026

Les boutons principaux utilisaient un fond cyan `#159FCB` avec du texte blanc, combinaison dont le contraste calculé est d'environ 3,1:1 et insuffisant pour du texte normal WCAG AA. Le fond des actions principales a été assombri vers `#087FA8` (environ 4,55:1 avec le blanc) et l'état survolé utilise `#075F7A` pour conserver une différence visuelle nette.

Fichiers modifiés :
- src/components/public-site.tsx
- src/components/public-contact-page.tsx

La vérification porte sur le texte blanc des boutons principaux. Les états désactivés et les autres composants nécessitent encore une mesure sur l'interface rendue.


## 28. Transparence de la galerie et sémantique des filtres — 9 décembre 2026

### Corrections appliquées
- [x] Le titre de la page Réalisations a été reformulé : « Des environnements au cœur de nos métiers ». Il ne suggère plus que la galerie actuelle prouve un savoir-faire déjà exécuté sur des chantiers WANDA FROID. Le texte d'introduction et les cartes continuent d'indiquer explicitement que les visuels sont des illustrations.
- [x] Le conteneur des filtres de la page Conseils expose désormais un groupe nommé (role="group" et aria-label) afin que l'intitulé du filtre soit correctement associé aux boutons pour les technologies d'assistance. Les boutons conservent leur état aria-pressed et l'annonce du nombre de résultats.

Fichier modifié : src/components/public-site.tsx.

### Contrôles restant à effectuer
- [ ] Vérifier la navigation clavier dans les filtres, notamment la lisibilité de l'état sélectionné.
- [ ] Tester le rendu des pages Réalisations et Conseils sur petits écrans et avec un lecteur d'écran.
- [ ] Remplacer les visuels génériques par des photos de chantiers authentiques uniquement après vérification et autorisation.

Ces corrections améliorent la précision éditoriale et la sémantique accessible. Elles ne constituent ni une validation juridique des pages légales ni une recette visuelle sur appareils réels.

## 29. Restitution du focus à la fermeture du menu mobile — 9 décembre 2026

### Constat et correction
- [x] Le menu mobile pouvait être fermé avec Échap, mais le focus clavier n'était pas explicitement replacé sur le bouton qui ouvre le menu.
- [x] Ajout d'une référence au bouton du menu et restitution du focus sur ce bouton lorsque l'utilisateur ferme le menu avec Échap.
- [x] La fermeture par activation du bouton conserve le comportement natif du focus ; la navigation par lien continue de fermer le menu lors du changement de route.

Fichier modifié : `src/components/public-site.tsx`.

### Vérifications restantes
- [ ] Vérifier au clavier et avec un lecteur d'écran l'ouverture, la fermeture par Échap, la fermeture par activation du bouton et la navigation par lien sur un téléphone réel.
- [ ] Contrôler le comportement avec zoom navigateur et clavier virtuel sur petits écrans.

Ce correctif améliore la restitution du focus dans le parcours clavier. Il ne constitue pas une recette complète d'accessibilité du menu.

## 30. Mise à jour des constats de navigation — 9 décembre 2026

La relecture du composant `PublicLayout` a permis de corriger deux constats devenus inexacts dans le tableau initial :
- Le menu desktop bascule au breakpoint Tailwind `xl` (1280 px), et non `lg` (1024 px).
- Les liens desktop possèdent déjà un état `focus-visible` et exposent la page active via `aria-current="page"` avec une couleur dédiée.

Le menu mobile est un menu de navigation de type divulgation (bouton qui affiche/masque une liste de liens), pas une fenêtre modale : aucun piège de focus n'est requis. La fermeture avec Échap restitue désormais le focus au bouton déclencheur. Les tests manuels sur appareils et lecteurs d'écran restent à effectuer.

### Lacune de tests automatisés
Le répertoire `src/test` contient des tests unitaires et de routage, mais aucun test ciblé du composant de navigation publique n'a été identifié lors de cette revue. La suite CI ne suffit donc pas à prouver le bon fonctionnement clavier du menu. Ajouter un test de composant pour vérifier l'ouverture, `aria-expanded`, la fermeture avec Échap et la restitution du focus est une amélioration à prévoir.


## 31. Audit de liaison vitrine → ERP / logiciel métier — 9 décembre 2026

### Verdict exécutif

**La liaison technique de réception existe ; la liaison métier de bout en bout n'est pas terminée.** La vitrine n'est donc plus isolée de l'ERP, mais une demande entrante ne devient pas encore automatiquement un prospect qualifié, un client, un devis ou une intervention.

### 31.1 Parcours public constaté

1. Le visiteur arrive sur `/contact` depuis les boutons « Devis / dépannage », les pages Services, Professionnels ou Particuliers.
2. `PublicContactPage` collecte le profil, le nom, le téléphone, l'e-mail facultatif, la ville, l'entreprise éventuelle, le type de demande, l'urgence, l'équipement et les précisions.
3. Le navigateur appelle `supabase.functions.invoke("public-intake")`.
4. La fonction Edge contrôle l'origine, la méthode, la taille du corps, les champs, le consentement, le honeypot et la fréquence des demandes.
5. La fonction utilise la clé service role côté serveur et insère la demande dans `public_intake_requests`.
6. L'interface n'affiche la confirmation qu'après une réponse sans erreur de la fonction.

**État :** liaison formulaire → fonction Edge → table de réception présente dans le code. La configuration des secrets et l'enregistrement réel sur le domaine public restent à confirmer par un test de bout en bout.

### 31.2 Parcours interne ERP constaté

- La rubrique `Demandes` est présente dans les menus Administrateur et Secrétaire.
- La route `/app/demandes` affiche `PublicIntakeInbox`.
- La boîte charge les demandes du site depuis `public_intake_requests` et les demandes des clients connectés depuis `client_service_requests`.
- Les rôles autorisés à consulter et modifier le statut des demandes publiques sont l'administrateur et le secrétaire ; les règles RLS et les privilèges SQL limitent les accès.
- Les statuts des demandes publiques sont Nouvelle, En cours, Traitée et Archivée.

**État :** réception visible et suivi de statut disponibles dans l'ERP. Le traitement opérationnel reste limité à la consultation et au changement de statut.

### 31.3 Ruptures de liaison métier identifiées

| Priorité | Rupture | Conséquence |
|---|---|---|
| P0 | Aucune action de conversion d'une demande publique en prospect/fiche client. | L'équipe doit ressaisir les informations dans le module Clients ; risque de doublon et de perte de contexte. |
| P0 | Aucun bouton de création d'un devis ou d'une intervention depuis la demande. | Le type « devis », « dépannage », « installation » ou « maintenance » ne déclenche pas le bon processus métier. |
| P1 | Aucune affectation à un secrétaire, commercial ou responsable de traitement, ni note interne structurée. | Pas de responsable clairement identifié ni d'historique de qualification dans la boîte. |
| P1 | Aucun événement de notification visible dans le composant de boîte ; actualisation manuelle. | Une nouvelle demande peut rester sans traitement si l'équipe ne consulte pas régulièrement la rubrique. |
| P1 | Les demandes publiques et les demandes de clients connectés sont affichées dans la même boîte, mais restent dans deux tables distinctes et deux parcours de traitement. | Le secrétariat doit comprendre la provenance et traiter deux modèles de données différents. |
| P1 | Adresse du site, marque, modèle, symptômes et délai/fréquence sont concaténés dans le texte du message avant enregistrement. | Les données sont lisibles, mais difficilement filtrables, réutilisables pour l'équipement ou transférables sans ressaisie. |
| P1 | Pas de champs de rapprochement client, de doublon potentiel, de client créé ou de date de conversion dans `public_intake_requests`. | Impossible de suivre nativement la transformation d'une demande publique en dossier client. |
| P2 | Aucun accusé de réception e-mail/SMS au demandeur n'est déclenché par le parcours public constaté. | Le visiteur voit une confirmation dans le navigateur, mais ne reçoit pas de référence durable de suivi par e-mail/SMS. |

### 31.4 Liaison déjà disponible avec les modules métier

- **Clients :** le référentiel clients permet de créer des fiches professionnelles ou particulières, mais aucune action ne préremplit cette fiche depuis une demande publique.
- **Devis :** la table des devis exige un `client_id` existant et peut être liée à une intervention ; une demande publique ne fournit pas encore ce rattachement.
- **Interventions :** la création exige un client et un site valides, et peut rattacher un équipement et un technicien actif ; la demande publique n'est pas convertie en intervention.
- **Équipements / sites :** les données de marque, modèle et adresse du formulaire ne créent pas de site ni d'équipement dans le référentiel.
- **Espace client :** un compte connecté doit avoir un profil actif lié à une fiche client. Il peut envoyer une demande dans `client_service_requests`, qui apparaît également dans la boîte ERP. Les pages client disposent de suivis réels pour appareils, interventions, devis et contrats via les requêtes/RPC du portail.
- **Notifications :** la base du système possède des notifications pour d'autres événements métier, mais le parcours public ne montre pas de déclenchement de notification à la création d'une demande publique.

### 31.5 Sécurité et qualité des données

Points positifs constatés :
- Aucun accès SQL direct anonyme à la table de demandes publiques ; insertion réservée à la fonction serveur.
- Accès de lecture réservé aux profils internes habilités, avec RLS.
- Clé service role utilisée côté fonction Edge, jamais dans le composant navigateur.
- Validation des types de demande, niveaux d'urgence, téléphone, e-mail, consentement et longueur du corps.
- Honeypot et limitation de fréquence avec empreinte IP salée.

Points à surveiller :
- La fonction dépend de `PUBLIC_SITE_ORIGINS`, `PUBLIC_INTAKE_RATE_LIMIT_SALT`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`. Leur disponibilité doit être vérifiée dans l'environnement réellement utilisé.
- Le honeypot est la seule protection anti-robot explicitement visible dans le formulaire ; aucune vérification CAPTCHA n'a été constatée.
- Les données de limitation de fréquence et les demandes ont besoin de durées de conservation et de procédures de purge documentées.
- La page Confidentialité contient encore des mentions « à valider avant activation » alors que le formulaire est désormais actif côté interface : le texte public doit être rendu cohérent et les informations juridiques manquantes doivent être complétées.
- Les champs structurés de la demande doivent être séparés du texte libre pour éviter la perte de capacité de recherche et de conversion.

### 31.6 Parcours cible recommandé dans le logiciel métier

1. **Nouvelle demande** : enregistrer la demande publique avec son identifiant, sa source, sa date, son consentement et toutes ses données structurées.
2. **Qualification** : le secrétariat vérifie les coordonnées, le besoin, l'urgence, le secteur et les doublons ; il ajoute une note interne et s'attribue la demande.
3. **Rapprochement client** : proposer les fiches existantes correspondantes (téléphone/e-mail/nom) ; permettre de rattacher un client ou de créer une nouvelle fiche sans doublon.
4. **Conversion métier selon le motif :**
   - Devis / installation : créer ou rattacher le client et le site, puis ouvrir un brouillon de devis prérempli.
   - Dépannage : créer ou rattacher le client, le site et l'équipement si connu, puis préparer une intervention à planifier.
   - Maintenance : proposer un devis de contrat ou une étude de contrat, sans créer automatiquement un contrat actif.
   - Autre : conserver la demande et créer une tâche de rappel.
5. **Suivi** : conserver le lien entre la demande initiale et le client, le devis, l'intervention ou le contrat créés ; journaliser l'auteur, la date et les changements.
6. **Retour visiteur/client** : envoyer un accusé de réception fiable puis, après qualification, donner accès au suivi dans l'espace client si un compte actif est créé et rattaché.

### 31.7 Conclusion de l'audit

La vitrine et l'ERP partagent bien une infrastructure de réception Supabase et une boîte interne protégée. **Le raccordement technique est partiel et le raccordement métier reste à développer.** Le prochain chantier prioritaire n'est donc pas de refaire le formulaire : c'est de construire le workflow de qualification et de conversion depuis `Demandes`, sans création automatique de client ou d'intervention à la simple soumission publique.

### 31.8 Limites de vérification

Cet audit repose sur le code du dépôt, les migrations et la documentation de déploiement disponibles. Il ne prouve pas que le site actuellement servi sur le domaine public utilise ce dernier commit, ni que les secrets et origines sont correctement configurés. L'ouverture directe du domaine public n'a pas pu être vérifiée dans cette session. Aucun test navigateur réel, envoi de production, mesure Lighthouse ou test sur téléphone n'est déclaré comme effectué.
