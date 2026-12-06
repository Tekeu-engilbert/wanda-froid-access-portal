-- WANDA FROID — socle de sécurité initial
-- À appliquer dans Supabase après revue. Ce fichier n'est PAS exécuté par GitHub/Lovable.
-- Ne supprime aucune table ni aucun objet existant.

begin;

-- 1) Rôles autorisés
do $$
begin
  create type public.app_role as enum (
    'admin', 'technicien', 'secretaire', 'employe', 'client'
  );
exception when duplicate_object then null;
end
$$;

-- 2) Profils liés à Supabase Auth
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  prenom text,
  nom text,
  telephone text,
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3) Plusieurs rôles par compte ; la clé primaire empêche les doublons.
create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  constraint user_roles_pkey primary key (user_id, role)
);

create index if not exists user_roles_role_idx on public.user_roles(role);

-- 4) Journal d'audit en écriture contrôlée par triggers SECURITY DEFINER.
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_at_idx
  on public.audit_log(created_at desc);
create index if not exists audit_log_actor_id_idx
  on public.audit_log(actor_id);

-- 5) Vérification de rôle sans récursion RLS.
-- Un utilisateur ne peut vérifier que ses propres rôles.
-- Un administrateur actif peut vérifier ceux des autres comptes.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    (
      _user_id = (select auth.uid())
      or exists (
        select 1
        from public.user_roles caller_role
        where caller_role.user_id = (select auth.uid())
          and caller_role.role = 'admin'::public.app_role
      )
    )
    and exists (
      select 1
      from public.user_roles target_role
      where target_role.user_id = _user_id
        and target_role.role = _role
    );
$function$;

-- 6) Un compte n'accède aux données que si son profil existe et est actif.
create or replace function public.is_profile_active(_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = _user_id
      and p.actif is true
  );
$function$;

-- Les fonctions privilégiées ne sont pas exposées à anon/public.
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
revoke all on function public.is_profile_active(uuid) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_profile_active(uuid) to authenticated;

-- 7) Création automatique du profil à chaque création Auth.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, prenom, nom, telephone)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'prenom', ''),
    nullif(new.raw_user_meta_data ->> 'nom', ''),
    nullif(new.raw_user_meta_data ->> 'telephone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- Complète aussi les profils des comptes Auth déjà existants.
insert into public.profiles (id, prenom, nom, telephone)
select
  u.id,
  nullif(u.raw_user_meta_data ->> 'prenom', ''),
  nullif(u.raw_user_meta_data ->> 'nom', ''),
  nullif(u.raw_user_meta_data ->> 'telephone', '')
from auth.users u
on conflict (id) do nothing;

-- 8) Empêche un utilisateur de modifier son propre id ou son statut actif.
create or replace function public.protect_profile_security_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.uid()) = old.id
     and not public.has_role((select auth.uid()), 'admin'::public.app_role) then
    if new.id is distinct from old.id or new.actif is distinct from old.actif then
      raise exception 'Modification interdite des champs de sécurité du profil'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists protect_profile_security_fields on public.profiles;
create trigger protect_profile_security_fields
before update on public.profiles
for each row execute function public.protect_profile_security_fields();

-- 9) Audit automatique des changements de profils et d'attributions de rôles.
create or replace function public.write_security_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_record_id text;
  v_action text;
  v_details jsonb;
begin
  if tg_op = 'DELETE' then
    v_record_id := case when tg_table_name = 'profiles'
      then old.id::text else old.user_id::text || ':' || old.role::text end;
    v_action := 'DELETE';
    v_details := to_jsonb(old);
  elsif tg_op = 'UPDATE' then
    v_record_id := case when tg_table_name = 'profiles'
      then new.id::text else new.user_id::text || ':' || new.role::text end;
    v_action := 'UPDATE';
    v_details := jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new));
  else
    v_record_id := case when tg_table_name = 'profiles'
      then new.id::text else new.user_id::text || ':' || new.role::text end;
    v_action := 'INSERT';
    v_details := to_jsonb(new);
  end if;

  insert into public.audit_log(actor_id, action, table_name, record_id, details)
  values (auth.uid(), v_action, tg_table_name, v_record_id, v_details);

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

drop trigger if exists audit_profiles_changes on public.profiles;
create trigger audit_profiles_changes
after insert or update or delete on public.profiles
for each row execute function public.write_security_audit();

drop trigger if exists audit_user_roles_changes on public.user_roles;
create trigger audit_user_roles_changes
after insert or update or delete on public.user_roles
for each row execute function public.write_security_audit();

-- 10) RLS sur TOUTES les tables créées par cette migration.
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_log enable row level security;

-- PROFILES : lecture de son profil ; lecture globale pour admin actif.
drop policy if exists profiles_read_self_or_admin on public.profiles;
create policy profiles_read_self_or_admin
on public.profiles for select to authenticated
using (
  public.is_profile_active()
  and (
    id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);

-- L'utilisateur modifie les informations non sensibles de son profil.
-- Le trigger protège id et actif même en cas d'appel API direct.
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self
on public.profiles for update to authenticated
using (id = (select auth.uid()) and public.is_profile_active())
with check (id = (select auth.uid()) and public.is_profile_active());

-- Admin actif : peut modifier les profils des autres comptes.
drop policy if exists profiles_admin_update_others on public.profiles;
create policy profiles_admin_update_others
on public.profiles for update to authenticated
using (
  id <> (select auth.uid())
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
)
with check (
  id <> (select auth.uid())
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
);

-- USER_ROLES : chacun lit ses rôles ; admin actif lit et gère ceux des autres.
drop policy if exists user_roles_read_self_or_admin on public.user_roles;
create policy user_roles_read_self_or_admin
on public.user_roles for select to authenticated
using (
  public.is_profile_active()
  and (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);

drop policy if exists user_roles_admin_insert_others on public.user_roles;
create policy user_roles_admin_insert_others
on public.user_roles for insert to authenticated
with check (
  user_id <> (select auth.uid())
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
);

drop policy if exists user_roles_admin_update_others on public.user_roles;
create policy user_roles_admin_update_others
on public.user_roles for update to authenticated
using (
  user_id <> (select auth.uid())
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
)
with check (
  user_id <> (select auth.uid())
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
);

drop policy if exists user_roles_admin_delete_others on public.user_roles;
create policy user_roles_admin_delete_others
on public.user_roles for delete to authenticated
using (
  user_id <> (select auth.uid())
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
);

-- AUDIT : lecture réservée aux administrateurs actifs.
-- Aucune politique d'écriture pour authenticated/anon.
drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read
on public.audit_log for select to authenticated
using (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and public.is_profile_active()
);

-- 11) Privilèges SQL en complément de RLS.
revoke all on public.profiles from anon, authenticated;
revoke all on public.user_roles from anon, authenticated;
revoke all on public.audit_log from anon, authenticated;

grant select, update (prenom, nom, telephone) on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;
grant select on public.audit_log to authenticated;
grant usage, select on sequence public.audit_log_id_seq to authenticated;

commit;

-- 12) Contrôle post-migration : doit afficher RLS activée pour les 3 tables.
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'user_roles', 'audit_log')
order by tablename;
