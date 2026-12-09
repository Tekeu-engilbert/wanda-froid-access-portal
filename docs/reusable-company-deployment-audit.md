# Audit — rendre le logiciel réutilisable par une autre entreprise

Date : 9 décembre 2026  
Périmètre : dépôt `Tekeu-engilbert/wanda-froid-access-portal`, branche `main`.

## 1. Cible de déploiement retenue

Le besoin est une **installation indépendante par entreprise** : chaque entreprise reçoit le même code source, crée/utilise son propre projet Supabase, déploie l'application sur son propre hébergement et configure son identité depuis son espace administrateur.

Ce n'est pas, à ce stade, un SaaS multi-entreprises partageant une seule base. Il ne faut donc pas ajouter artificiellement un `organization_id` à toutes les tables. L'isolation est obtenue par une instance applicative et une base Supabase distinctes par entreprise. Cette approche est plus simple et correspond au besoin exprimé.

## 2. Éléments déjà présents et réutilisables

- `public.company_settings` existe comme profil unique par installation (clé `id = 1`).
- La page `src/components/admin-settings-page.tsx` permet déjà à l'administrateur de modifier des champs d'identité, d'adresse, juridiques, fiscaux, de contact, bancaires, de paiement, de fuseau horaire et de devise.
- Les accès à ces paramètres sont limités par RLS aux administrateurs actifs.
- Les exports PDF commerciaux et rapports d'intervention lisent les données de `company_settings`.
- Les secrets de service des Edge Functions sont lus depuis les variables d'environnement Supabase, pas depuis le navigateur.

## 3. Éléments encore liés à WANDA FROID ou à une installation précise

### Configuration d'entreprise
- `src/lib/company.ts` contient des valeurs WANDA FROID en dur (nom, pays, NAF, SIREN, SIRET, TVA, devise) et des champs fiscaux incomplets.
- `supabase/migrations/20261208180000_company_settings_admin_configuration.sql` crée la ligne initiale avec des valeurs par défaut WANDA FROID. Une nouvelle installation hériterait donc de ces valeurs si on ne neutralise pas ce seed.
- `src/components/admin-settings-page.tsx` initialise également le formulaire avec les valeurs WANDA FROID. Le formulaire devrait être alimenté par les paramètres de l'installation et utiliser des valeurs neutres lors d'une installation vierge.
- Les exports PDF utilisent encore parfois « WANDA FROID » comme valeur de repli. Une installation vierge ne doit jamais afficher le nom d'une autre entreprise.

### Connexion à Supabase et déploiement
- `src/integrations/supabase/client.ts` contient l'URL du projet Supabase actuel et sa clé publishable en constantes.
- `src/lib/commercial-pdf.ts` reconstruit directement l'URL Edge Function et transmet la clé publishable du projet actuel.
- Les Edge Functions sont déjà conçues pour lire `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` depuis l'environnement, ce qui est le bon modèle.
- Il manque donc une procédure standardisée pour fournir les variables publiques au build de chaque déploiement, vérifier leur présence et éviter qu'un nouveau client reste connecté au projet Supabase de WANDA FROID.

### Identité visuelle et site public
- `public/logo-wanda-froid.svg` est un actif de marque propre à WANDA FROID.
- `src/components/public-site.tsx` contient le nom, les textes, les couleurs, les offres, les publics cibles et les mentions descriptives de WANDA FROID directement dans le composant.
- `src/routes/mentions-legales.tsx` contient des titres et métadonnées SEO nommés WANDA FROID.
- Les coordonnées et contenus des pages publiques doivent être alimentés par une configuration éditoriale de l'installation, avec des pages légales personnalisables. Le contenu métier générique (ex. froid commercial, climatisation) peut rester comme modèle de départ modifiable.

### Règles métier et paramètres sectoriels
- `src/lib/business-time.ts` fixe le fuseau à `Europe/Paris`. Le fuseau doit provenir de la configuration de l'entreprise.
- `src/lib/fgas.ts` contient une table de fluides/PRG et des seuils/périodicités réglementaires codés en dur. Il faut séparer les références réglementaires communes et versionnées des paramètres opérationnels de l'entreprise. Ne pas laisser un administrateur modifier librement une valeur réglementaire sans traçabilité.
- Les valeurs comme les devises, taux de TVA, numérotation documentaire, horaires, durées, coûts et marges doivent être configurables lorsque leur variation dépend de l'entreprise ou de son pays.

## 4. Architecture cible — installation autonome

1. **Code commun** : aucune donnée d'identité WANDA FROID ne doit être nécessaire au fonctionnement du produit.
2. **Configuration d'installation** : une ligne de paramètres d'entreprise par base, créée vide ou avec des valeurs neutres et un assistant de première configuration.
3. **Configuration chargée depuis la base** : interface, en-têtes, pied de page, PDF, rapports, vitrine, SEO, e-mails et fuseau horaire utilisent la même source de configuration.
4. **Variables de déploiement** : URL Supabase et clé publishable injectées au build via variables d'environnement ; URL de fonctions construite depuis le client Supabase plutôt que copiée dans chaque module.
5. **Secrets serveur** : clés service-role, SMTP et autres secrets restent dans les secrets de l'hébergement/Supabase Edge Functions ; jamais dans le code client ni dans les paramètres ordinaires affichables.
6. **Assistant de démarrage administrateur** : tant que l'identité, les coordonnées et les paramètres indispensables ne sont pas configurés, afficher un état de configuration et empêcher seulement les opérations qui nécessitent réellement ces données (par exemple l'émission fiscale), sans bloquer l'utilisation des autres modules.
7. **Modèles modifiables** : le site vitrine, les textes, les logos, les couleurs, les documents et les mentions légales sont personnalisables par l'entreprise.
8. **Données de référence** : catalogues sectoriels et règles réglementaires sont fournis comme références versionnées, avec possibilité de gérer les catalogues propres à l'entreprise sans altérer les règles légales.

## 5. Plan de réalisation proposé

### Phase A — Découplage de l'identité
- Créer un service central de lecture de la configuration d'entreprise.
- Remplacer les imports de `company.ts` par les données chargées depuis `company_settings`.
- Supprimer les valeurs de repli « WANDA FROID » dans les écrans et documents.
- Ajouter logo, identité visuelle et informations de contact dans la configuration.
- Rendre les pages publiques, les métadonnées SEO et les mentions légales personnalisables.

### Phase B — Déploiement reproductible
- Remplacer les constantes de connexion Supabase par les variables d'environnement supportées par le build.
- Utiliser le client Supabase configuré pour invoquer les Edge Functions.
- Ajouter un fichier modèle d'environnement sans secret et un guide d'installation sur un nouveau projet Supabase.
- Documenter migrations, secrets, domaine, DNS, stockage, sauvegardes et premier compte administrateur.

### Phase C — Paramètres métier
- Rendre le fuseau horaire dynamique et le propager aux contrôles de planning et aux exports.
- Séparer les paramètres d'entreprise des références réglementaires F-Gas.
- Rendre configurables les catalogues, tarifs, TVA, coûts, horaires, numérotation et modèles documentaires.
- Vérifier les e-mails, notifications, QR codes et pièces jointes.

### Phase D — Tests de portabilité
- Déployer une copie propre sur un projet Supabase de test distinct.
- Vérifier qu'aucun nom, logo, identifiant, URL, adresse ou secret WANDA FROID n'apparaît.
- Configurer une entreprise fictive de test uniquement dans cette instance séparée.
- Tester les parcours admin, secrétaire, technicien, employé, client, site public, PDF et Edge Functions.
- Vérifier que les données de la nouvelle installation ne peuvent pas être lues dans l'instance WANDA FROID.

## 6. Garde-fous

- Ne pas supprimer ni réinitialiser le projet Supabase actuel.
- Ne pas modifier les données métier WANDA FROID pendant le découplage.
- Ne pas migrer vers un modèle multi-tenant partagé tant que le besoin reste une base et un hébergement par entreprise.
- Ne jamais mettre une clé `service_role`, un mot de passe ou un secret d'envoi dans le navigateur.
- Ne jamais inventer les informations légales d'une entreprise.
- Ne pas annoncer le logiciel comme portable tant qu'une installation indépendante propre n'a pas passé les tests.

## 7. État de cet audit

Les constats ci-dessus proviennent de fichiers effectivement consultés sur la branche `main`. Il s'agit d'un audit initial ciblé, pas encore d'une recherche exhaustive de toutes les chaînes et constantes du dépôt. La prochaine étape technique est l'inventaire complet des références à la marque, aux URLs de projet, aux valeurs d'entreprise, aux paramètres réglementaires et aux textes publics avant de modifier les modules.


## 8. Avancement — identité publique configurable

- La configuration administrateur comporte désormais l'accroche, la présentation publique, l'URL HTTPS du logo et les trois couleurs de marque.
- Le site public lit une projection limitée via `get_public_company_profile()`. Cette fonction n'expose que les coordonnées et informations légales destinées à être publiques, ainsi que les paramètres visuels. Les données bancaires, fiscales internes et journaux restent exclues.
- L'en-tête, le pied de page, les coordonnées affichées, le logo, l'accroche et la présentation utilisent cette configuration. Les mentions légales affichent les informations d'identité disponibles au lieu d'inscrire WANDA FROID dans le code.
- Les métadonnées génériques des pages publiques et plusieurs titres d'écrans ERP ne dépendent plus du nom WANDA FROID.
- Migration ajoutée au dépôt : `supabase/migrations/20261209203000_public_company_branding.sql`.

**Important :** la migration est préparée dans le dépôt mais n'a pas été appliquée au projet Supabase connecté. Aucune donnée existante n'a été modifiée. Le site de l'installation actuelle ne pourra utiliser ces nouveaux champs qu'après application contrôlée de cette migration.
- La vitrine comporte encore des textes de présentation métier et des couleurs de composants à généraliser. Le logo est actuellement configurable par URL HTTPS ; un véritable téléversement sécurisé dans Supabase Storage reste à réaliser.
- La portabilité complète n'est pas encore validée : il reste notamment à rendre le fuseau horaire réellement dynamique dans tous les parcours et à effectuer un déploiement propre sur une seconde instance isolée.


## 9. Audit ciblé — propagation du fuseau horaire (9 décembre 2026)

Le dernier pipeline CI du commit `b0c2e24ba2f097022b1510f11f041e0f73d5d2c2` est terminé avec succès : Edge Functions, ESLint, tests unitaires, build et tests navigateur multi-rôles.

L'inspection des usages de `src/lib/business-time.ts` confirme que le fuseau `Europe/Paris` reste codé en dur dans plusieurs couches :
- `src/lib/business-time.ts` : conversion date/heure locale vers UTC, formatage et calcul du jour de semaine.
- `src/components/real-planning.tsx` : grille calendrier, libellés et conversion des créneaux.
- `src/components/real-interventions-list.tsx` : date du jour, création et prévisualisation de rendez-vous.
- `src/components/real-intervention-detail.tsx` : modification d'un rendez-vous, affichage de l'historique et messages de fuseau.
- `src/components/real-intervention-report.tsx` : date de visite et dates affichées sur le rapport.
- `src/lib/technician-capacity.ts` : conversion des horaires hebdomadaires et calcul de capacité.

**Décision technique :** ne pas remplacer globalement le fuseau par UTC et ne pas changer la valeur par défaut tant que le paramètre d'entreprise n'est pas propagé dans tous ces consommateurs. Une modification isolée ferait diverger l'affichage, la conversion UTC, les contrôles de disponibilité et les rapports. La prochaine modification doit fournir une source de configuration unique, validée avec `Intl.DateTimeFormat`, puis transmettre explicitement le fuseau à ces fonctions et composants. Les tests doivent couvrir au minimum `Europe/Paris`, `Africa/Douala` et les transitions d'heure d'été/hiver.

Aucun changement de fuseau ni aucune migration Supabase n'a été appliqué pendant cet audit. Les paramètres actuels de WANDA FROID restent donc inchangés.


## 10. Devise configurable — coûts internes des techniciens

Le module de rentabilité utilisait auparavant EUR de manière fixe dans le formulaire, dans l'enregistrement et dans l'affichage des coûts horaires. Il utilise désormais la devise et le fuseau horaire de `company_settings` pour :
- déterminer la date métier du jour et les dates d'effet des tarifs ;
- enregistrer la devise courante avec un nouveau coût horaire ;
- afficher les montants de l'historique selon la devise réellement enregistrée pour chaque période ;
- afficher la devise de l'entreprise dans la saisie des coûts et frais.

Une migration additive `20261209210000_company_currency_for_labor_costs.sql` retire la contrainte qui limitait ces deux tables à EUR. Les anciennes lignes restent libellées dans leur devise enregistrée ; aucun montant n'est converti automatiquement lors d'un changement de devise. Les anciennes lignes EUR restent donc EUR.

**Non appliqué :** cette migration est uniquement dans le dépôt. Elle n'a pas été exécutée sur le projet Supabase actuel. Le changement ne rend pas encore tous les écrans et tous les documents multi-devises : d'autres composants de facturation, devis et rentabilité doivent encore être audités avant de considérer la devise comme généralisée.


## Avancement — fuseau horaire métier configurable

- Les conversions entre dates/heures locales et UTC utilisent désormais le fuseau horaire chargé depuis `company_settings.timezone`.
- Le planning, la saisie des interventions, le détail d’intervention, les rapports terrain et les calculs de capacité technicien utilisent le même fuseau configuré.
- Les libellés de planning ne supposent plus que toutes les entreprises travaillent en heure de Paris.
- Le paramètre est validé avec l’API IANA/Intl avant enregistrement ; un identifiant invalide est refusé.
- Les techniciens et autres rôles non administrateurs ne lisent pas directement la table `company_settings` (qui reste protégée par RLS). Une fonction RPC `get_company_timezone()` ne leur retourne que le fuseau horaire, après vérification du profil actif. Tant que la migration n’est pas appliquée, un repli compatible lit uniquement le champ `timezone` de la vue `company_document_profile` déjà utilisée par les rapports.
- Les tests couvrent explicitement `Europe/Paris`, le changement d’heure et `Africa/Douala`.
- Le fuseau horaire par défaut d’une installation neutre reste `UTC`. Une entreprise configure son fuseau dans l’espace administrateur ; WANDA FROID conserve sa valeur existante `Europe/Paris`.
- La migration additive `20261209220000_company_timezone_access.sql` est préparée dans le dépôt pour créer cette RPC. Elle n’a pas été appliquée au projet Supabase.
- Aucun changement de données métier Supabase n’a été appliqué. Le code lit la valeur existante et n’écrit rien en base hors de l’action normale de sauvegarde des paramètres par l’administrateur.

### Vérifications restant à effectuer

- Attendre la CI sur cette série de commits.
- Vérifier manuellement dans un environnement de test une journée de planning, une absence et une affectation sous `Africa/Douala`, puis sous `Europe/Paris` autour des changements d’heure.
- Vérifier les autres écrans et fonctions Edge qui affichent encore des dates afin d’éliminer les derniers fuseaux codés en dur.


## Avancement — fiscalité, identité légale et barème de taxes configurables

- L’identité légale n’impose plus les identifiants français à toutes les entreprises : les contrôles SIREN/SIRET ne s’appliquent que si le code pays est FR (ou si le pays renseigné est France). Les autres pays utilisent un libellé et un numéro d’immatriculation génériques (ex. RCCM).
- Le code pays ISO 3166-1 alpha-2 est configurable et validé. Les mentions SIREN/SIRET/NAF ne sont plus affichées comme identifiants universels sur les PDF ; les identifiants génériques sont utilisés hors France.
- Le contrôle préalable de projet de facture ne bloque plus les devis/factures en XAF ou autre devise uniquement parce que la devise n’est pas EUR. Il vérifie les justificatifs d’identité selon le pays configuré.
- Un barème `company_tax_rates` est ajouté : libellé, type de taxe, code, taux, activation et taux par défaut. Les taux sont saisis par l’administrateur après vérification des règles applicables ; aucun taux légal français ou camerounais n’est prérempli.
- Les changements du barème sont protégés par RLS, réservés à l’administration pour l’écriture, accessibles en lecture aux administrateurs/secrétaires actifs, et inscrits au journal d’audit. Le choix du taux par défaut est effectué par une RPC atomique.
- Les devis peuvent désormais appliquer un taux configuré à chaque ligne ; le taux est conservé comme instantané, les montants de taxe et TTC sont calculés par la base, et les PDF affichent les taxes indicatives quand toutes les lignes ont un taux. Une ligne sans taux reste explicitement non taxée/non classée : aucun taux n’est deviné.
- La devise des nouveaux devis est préremplie depuis les paramètres de l’entreprise et accepte tout code ISO 4217 à trois lettres, au lieu d’une liste fermée EUR/XAF/USD.
- Pour une nouvelle installation vierge, la devise n’est plus préremplie à EUR. L’administrateur doit la choisir. La migration ne vide que la ligne d’installation encore neutre (nom et pays vides) ; une entreprise déjà configurée, dont WANDA FROID, conserve sa devise et ses données.
- Une ancienne valeur `vat_rate_default` n’est copiée vers le nouveau barème que si elle avait déjà été explicitement configurée. Aucun taux n’est créé à partir d’une hypothèse.
- L’émission fiscale reste désactivée. Cette évolution prépare les devis et contrôles de projet de facture ; elle ne certifie pas la conformité réglementaire d’un pays et ne remplace pas la validation d’un expert-comptable ou conseil fiscal local.
- Migrations préparées mais non appliquées à Supabase : `20261209230000_generic_company_tax_configuration.sql`, `20261209231000_country_aware_invoice_preflight.sql`, `20261209232000_company_tax_rate_default_rpc.sql`. Les données métier actuelles ne sont pas modifiées par nos actions dans Supabase.

### Contrôles restant à effectuer

- Valider le rendu d’un devis avec un taux configurable et un devis avec lignes sans taux.
- Tester un profil France et un profil Cameroun sur une base de test isolée, sans modifier les données WANDA FROID.
- Étendre la configuration des taux aux autres modules de documents et de rentabilité, puis vérifier les règles de taxes composées, retenues, exonérations, taxes locales et éventuelles obligations de facturation électronique selon les pays.


## Avancement — devise des frais opérationnels

- Les nouveaux coûts horaires ne doivent plus tomber silencieusement sur EUR lorsqu’aucune devise n’est configurée : l’enregistrement est bloqué jusqu’à la configuration de la devise de l’entreprise.
- Les frais de déplacement et autres frais directs disposent désormais d’un instantané de devise. Une migration additive backfill les anciennes lignes avec la devise de l’entreprise déjà configurée et refuse la migration si des lignes existantes ne peuvent pas être associées à une devise fiable.
- Les nouvelles lignes de frais prennent la devise de l’entreprise via un trigger sécurisé ; les modifications ultérieures conservent la devise historique au lieu de réinterpréter les montants.
- L’écran de saisie signale les frais dont la devise historique diffère de la devise actuelle.
- Migration préparée, non appliquée : `20261209233000_company_operational_cost_currency.sql`.

**Limite restante importante :** le tableau de rentabilité opérationnelle conserve encore des indicateurs de contribution réservés aux devis en EUR. Les coûts de pièces et plusieurs agrégats doivent être généralisés et rendus cohérents par devise avant d’activer une analyse de marge multi-devises. En attendant, ne pas interpréter les indicateurs EUR comme une rentabilité XAF ou d’une autre devise.

## 11. Devise des coûts de pièces détachées — migration préparée

L’audit du module de rentabilité a confirmé un défaut structurel : le coût des pièces consommées était stocké sans devise, puis affiché comme EUR. Cela aurait faussé les résultats d’une installation configurée en XAF ou dans une autre devise.

Une migration additive `20261209234000_spare_part_cost_currency.sql` est maintenant préparée :
- le catalogue des pièces porte une devise ISO 4217 pour son coût unitaire ;
- chaque consommation conserve un instantané de la devise de la pièce au moment de l’utilisation ;
- les consommations historiques sont associées à la devise déjà configurée dans le catalogue, sans conversion ;
- la migration s’arrête si elle ne peut pas établir une devise fiable ; elle ne devine jamais EUR ;
- les nouveaux coûts du catalogue exigent une devise valide et les consommations héritent de la devise du coût catalogue.

**Non appliquée :** cette migration n’a pas été exécutée sur Supabase. L’écran de gestion des pièces a été adapté pour saisir la devise ISO 4217 de chaque référence et afficher coût, prix de vente et marge dans cette devise. Les écrans de consommation et d’historique lisent désormais l’instantané de devise et affichent les totaux séparément par devise. Le module global de rentabilité doit encore être adapté pour regrouper toutes les familles de coûts par devise avant d’utiliser ces données pour des contributions multi-devises.

Le calcul de contribution reste actuellement limité à EUR et certains agrégats de coûts sont encore affichés avec cette hypothèse. Il ne faut donc pas interpréter les contributions comme des marges multi-devises. La prochaine étape est de propager la devise des pièces, des taux horaires et des frais opérationnels jusque dans les rapports et exports, puis de n’agréger que des montants de même devise.

## 12. Sécurisation intermédiaire du calcul de rentabilité multi-devises

L’écran de rentabilité charge désormais explicitement les devises des consommations de pièces, des taux horaires historiques et des frais opérationnels.

Mesures de protection ajoutées :
- les agrégats et contributions opérationnels actuels sont limités à EUR ;
- les coûts de pièces dans une autre devise sont exclus des sommes EUR et marquent l’intervention comme incomplète ;
- les frais de déplacement/autres frais dans une autre devise sont exclus des sommes EUR et marquent l’intervention comme incomplète ;
- un taux horaire historique non EUR ne produit pas de coût de main-d’œuvre EUR et rend la couverture incomplète ;
- aucune conversion implicite EUR/XAF n’est effectuée.

**Limite fonctionnelle restante :** le module ne calcule pas encore les contributions en XAF ou dans d’autres devises. Il les signale comme non comparables plutôt que de produire une marge erronée. La prochaine évolution doit regrouper les revenus et chaque catégorie de coût par devise, y compris les exports hebdomadaires, mensuels et annuels. Les coûts prévisionnels des lignes de devis restent exprimés dans la devise du devis.

**Prérequis technique :** les migrations de devise des taux horaires, des frais opérationnels et des pièces détachées doivent être appliquées avant que les requêtes de cet écran puissent lire toutes les colonnes de devise ajoutées. Aucune de ces migrations n’a été appliquée à la base Supabase actuelle.
