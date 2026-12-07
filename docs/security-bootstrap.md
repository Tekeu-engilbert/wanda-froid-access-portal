# Initialisation sécurisée du premier administrateur WANDA FROID

**Projet observé :** `teko-test` — `gfvsdjtnbupckfuxrozy`  
**Important :** ce guide concerne uniquement l'environnement de test. Ne pas réutiliser ces étapes sur un projet de production sans validation préalable.

## Pourquoi cette étape est nécessaire

L'application ne donne plus automatiquement le rôle administrateur à un compte connecté. Un compte doit posséder un profil actif et au moins un rôle attribué dans `public.user_roles`.

Au dernier contrôle, le projet de test ne contenait aucun utilisateur Auth, aucun profil et aucune attribution de rôle. Il n'existe donc pas encore de compte réel permettant de valider une connexion complète.

## Créer le premier compte administrateur

1. Ouvrir le projet Supabase de test `teko-test`.
2. Aller dans **Authentication → Users**.
3. Créer ou inviter l'adresse e-mail du responsable désigné. Utiliser l'invitation Supabase ou le processus de création de compte de l'organisation ; ne pas transmettre de mot de passe dans un dépôt ou une conversation.
4. Vérifier que l'utilisateur a bien été créé et que le déclencheur a créé sa ligne dans `public.profiles`.
5. Dans le SQL Editor Supabase du même projet de test, remplacer `ADMIN_EMAIL_A_CONFIRMER` dans le bloc suivant par l'adresse exacte du responsable :

```sql
do $$
declare
  v_user_id uuid;
begin
  select id
    into v_user_id
  from auth.users
  where lower(email) = lower('ADMIN_EMAIL_A_CONFIRMER')
  limit 1;

  if v_user_id is null then
    raise exception 'Aucun compte Auth ne correspond à cette adresse';
  end if;

  insert into public.profiles (id, actif)
  values (v_user_id, true)
  on conflict (id) do update set actif = true;

  insert into public.user_roles (user_id, role)
  values (v_user_id, 'admin'::public.app_role)
  on conflict (user_id, role) do nothing;
end
$$;
```

6. Vérifier l'attribution :

```sql
select
  u.email,
  p.actif,
  array_agg(ur.role order by ur.role) as roles
from auth.users u
join public.profiles p on p.id = u.id
left join public.user_roles ur on ur.user_id = u.id
where lower(u.email) = lower('ADMIN_EMAIL_A_CONFIRMER')
group by u.email, p.actif;
```

7. Se connecter sur l'application avec le compte invité et vérifier que l'espace administrateur s'ouvre.

## Ajouter les autres profils

Pour le moment, l'écran de gestion des utilisateurs du dépôt reste une maquette locale. Jusqu'à sa réalisation, créer/inviter les comptes dans Supabase Auth puis attribuer les rôles dans le SQL Editor par une opération administrative contrôlée.

Valeurs autorisées :
- `admin`
- `technicien`
- `secretaire`
- `employe`
- `client`

Un utilisateur peut avoir plusieurs rôles. Exemple d'attribution d'un second rôle après confirmation de son compte :

```sql
insert into public.user_roles (user_id, role)
select id, 'technicien'::public.app_role
from auth.users
where lower(email) = lower('ADRESSE_DU_COMPTE_A_CONFIRMER')
on conflict (user_id, role) do nothing;
```

## Vérifications à effectuer avec des comptes réels

- Compte sans rôle : connexion refusée avec un message explicite.
- Profil inactif : accès refusé.
- Technicien seul : accès aux rubriques technicien, refus des rubriques administratives.
- Secrétaire seule : accès aux demandes et tâches secrétaire, refus des rubriques administrateur.
- Client seul : accès uniquement à son espace client (les données du portail restent à connecter et isoler avant usage réel).
- Compte avec plusieurs rôles : changement d'affichage limité aux rôles attribués.
- Compte déconnecté : aucune route privée accessible.
- Compte désactivé : accès refusé même si une session précédente existait.

## Limites actuelles

- Aucune interface de gestion des comptes/rôles n'est encore raccordée à Supabase.
- La création d'un utilisateur par l'administrateur depuis l'application n'est pas encore disponible.
- Le projet Supabase de test n'est pas un environnement de production.
- Ne pas créer de compte client réel ni ouvrir le portail client avant la mise en place des relations client ↔ compte et des politiques RLS métier.


## Protection du dernier administrateur

Une protection SQL empêche de supprimer, rétrograder ou désactiver le dernier administrateur actif. Pour conserver l'accès de gestion, attribuer un deuxième rôle admin à un compte responsable de secours avant de désactiver le compte principal.
