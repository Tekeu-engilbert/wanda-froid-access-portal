# Phase 2 — Rapports terrain / bons d’intervention

## Flux réel
- Un seul rapport par intervention.
- Le technicien affecté crée et modifie le brouillon.
- La soumission exige les horaires réels, le nom du technicien, un constat et les travaux réalisés.
- Après soumission, le rapport est verrouillé ; seul admin/secrétariat peut le valider.
- Les dates de soumission et de validation, l’auteur et le valideur sont conservés.
- Les pièces utilisées sont consignées en texte et les mesures en JSON structuré.
- Les quantités de fluide ajouté/récupéré sont numériques et non négatives.

## Sécurité
- RLS activée ; lecture réservée aux profils actifs autorisés à lire l’intervention.
- Écriture réservée au technicien affecté ; validation admin/secrétariat.
- Pas de suppression physique ni d’accès anon.
- La création du rapport reste possible après clôture opérationnelle.
- Le nom du contact client et ses observations sont des champs textuels, pas une signature électronique.

## Limites actuelles
- Les photos et documents peuvent être téléversés dans le bucket privé `intervention-attachments` ; formats autorisés : JPG, PNG, WebP et PDF, 8 Mo maximum par fichier.
- Pas de signature tactile/électronique.
- Pas de mouvement de stock automatique : les pièces utilisées restent déclaratives.
- Pas de portail client pour consulter ou signer le rapport.
- Les tests de bout en bout avec des comptes réels attendent la création de comptes de test et l’affectation d’un technicien.

## Vérifications
- Migration appliquée sur teko-test.
- RLS confirmée active et quatre politiques présentes.
- CI GitHub à vérifier sur le commit qui contient l’interface et les types.


## Impression du bon réel — mise à jour du 7 décembre 2026

- Le rapport terrain réel affiche désormais un en-tête dédié à l'impression avec l'identité WANDA FROID et les identifiants communiqués (SIREN, SIRET, TVA intracommunautaire, code NAF).
- Les contrôles d'interface sont masqués sur la version imprimée ; un pied de page rappelle que les noms saisis ne valent pas signature électronique et que les photos/signatures ne sont pas jointes.
- Les identifiants d'entreprise sont des informations communiquées par le dirigeant, non vérifiées auprès d'un registre dans cette étape.
- L'adresse du siège, la forme juridique et le capital ne sont pas affichés comme s'ils étaient connus.

## Compléments d'impression — 7 décembre 2026

- Le bon imprimable reprend désormais les informations disponibles sur l'intervention : objet, créneau prévu, client, site, adresse du site, équipement, technicien et type d'intervention.
- Les champs non disponibles restent explicitement indiqués comme non renseignés/non précisés ; aucune coordonnée n'est inventée.
- Les quantités de fluide saisies dans le rapport acceptent uniquement des valeurs numériques positives ou nulles dans le contrôle du navigateur (validation serveur/RLS conservée en complément).
- Les pièces jointes photo et PDF sont activées dans le bucket privé `intervention-attachments`, avec règles Storage dédiées décrites ci-dessous. La signature électronique reste désactivée.


## Pièces jointes privées — 7 décembre 2026

- Bucket Storage privé `intervention-attachments`, sans URL publique.
- Formats acceptés : JPEG, PNG, WebP et PDF ; limite Storage de 8 Mo par fichier.
- Chemin de stockage : `{report_id}/{uuid}.{extension}`, sans nom de client ni donnée personnelle dans le chemin.
- Lecture réservée aux profils actifs autorisés à lire le rapport : admin, secrétariat, employé et technicien affecté.
- Ajout et suppression réservés au technicien affecté, auteur du rapport, tant que le rapport reste en brouillon.
- Aucune politique UPDATE ni accès anon ; pas d'écrasement de fichier. L'ouverture passe par une URL signée de courte durée.
- Après soumission, le rapport et ses pièces jointes deviennent non modifiables par le technicien.
- Les pièces jointes sont accessibles depuis la fiche d'intervention ; elles ne sont pas incorporées automatiquement au PDF/bon imprimé.
- Le stockage est appliqué sur le projet de test `teko-test`. Les tests E2E nécessitent toujours des comptes réels actifs et une intervention affectée.
