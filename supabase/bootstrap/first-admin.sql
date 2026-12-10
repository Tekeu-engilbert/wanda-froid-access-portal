-- Initialisation unique du premier administrateur d'une NOUVELLE installation.
-- 1) Créer d'abord cet utilisateur dans Supabase > Authentication > Users.
-- 2) Remplacer l'adresse ci-dessous par l'adresse exacte du compte créé.
-- 3) Exécuter ce script une seule fois dans le SQL Editor du BON projet Supabase.
-- Ce script n'ajoute aucun accès public et ne crée aucun mot de passe.

do $bootstrap$
declare
  v_admin_email text := lower(trim('admin@example.com'));
  v_admin_id uuid;
begin
  if v_admin_email = '' or v_admin_email = 'admin@example.com' then
    raise exception 'Remplacez admin@example.com par l''adresse du premier administrateur avant exécution.';
  end if;

  select u.id
    into v_admin_id
  from auth.users as u
  where lower(u.email) = v_admin_email
  order by u.created_at desc
  limit 1;

  if v_admin_id is null then
    raise exception 'Aucun utilisateur Auth trouvé pour %. Créez d''abord ce compte dans Supabase Auth.', v_admin_email;
  end if;

  insert into public.profiles (id, actif)
  values (v_admin_id, true)
  on conflict (id) do update
    set actif = true;

  insert into public.user_roles (user_id, role)
  values (v_admin_id, 'admin'::public.app_role)
  on conflict (user_id, role) do nothing;
end
$bootstrap$;

-- Vérification : doit afficher exactement le compte administrateur ciblé
-- avec actif = true et role = admin.
select
  u.email,
  p.actif,
  r.role
from auth.users as u
join public.profiles as p on p.id = u.id
join public.user_roles as r on r.user_id = u.id
where lower(u.email) = lower('admin@example.com')
  and r.role = 'admin'::public.app_role;
