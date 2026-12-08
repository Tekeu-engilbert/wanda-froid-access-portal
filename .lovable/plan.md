# Animations de navigation du site public

Ajouter les 4 animations proposées sur le site public (Accueil, Professionnels, Particuliers, Services, Réalisations, Conseils, À propos, Contact), sans toucher à l'espace de gestion.

## 1. Indicateur coulissant du menu
- Une ligne cyan sous le lien actif glisse d'un lien à l'autre lors d'un changement de page.
- Au survol, l'indicateur suit le lien survolé, puis revient sur la page active quand la souris quitte le menu.
- Remplace le soulignement fixe actuel.

## 2. Transitions entre les pages
- Le contenu de chaque nouvelle page apparaît en fondu avec une légère remontée (10 px, 250 ms).
- L'en-tête et le pied de page restent fixes, seul le contenu s'anime.

## 3. Micro-interactions
- Bouton « Devis / dépannage » : la flèche avance légèrement au survol, léger halo cyan.
- Menu téléphone : le volet se déploie en douceur et les liens apparaissent l'un après l'autre.

## 4. Apparition au défilement
- Les cartes, photos et chiffres-clés des pages apparaissent en fondu quand ils entrent à l'écran, une seule fois.

## Accessibilité
- Toutes les animations sont désactivées pour les visiteurs qui ont réglé « réduire les animations » sur leur appareil.
- Le contenu reste visible même si les animations ne se lancent pas.

## Détails techniques
- Fichier principal : `src/components/public-site.tsx` (navigation, `main`, `ButtonLink`).
- Indicateur : refs sur chaque lien, mesure `offsetLeft/offsetWidth`, élément absolu animé en `transform`/`width` (CSS transition), recalcul au resize.
- Transition de page : `key={pathname}` sur un wrapper du `main` avec une classe `animate-in fade-in slide-in-from-bottom-2 duration-250` (tw-animate-css déjà installé), aucun nouveau package.
- Scroll reveal : petit composant `Reveal` avec `IntersectionObserver` (côté client uniquement, état visible par défaut au rendu serveur pour éviter tout contenu caché), appliqué aux grilles de sections.
- `motion-reduce:` / `@media (prefers-reduced-motion)` dans `src/styles.css`.
- Vérification : navigation entre pages et menu téléphone dans le navigateur de test, ordinateur et 390 px.
