-- WANDA FROID — isoler les fonctions SECURITY DEFINER dans un schéma non exposé
-- Les politiques RLS appellent les fonctions internes privées.
-- Les wrappers publics restants sont SECURITY INVOKER et ne révèlent que le statut du compte courant.

begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.has_role(_user_id uuid, _role public.app_role)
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

create or replace function private.is_profile_active(_user_id uuid default auth.uid())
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

revoke all on function private.has_role(uuid, public.app_role) from public, anon;
revoke all on function private.is_profile_active(uuid) from public, anon;
grant execute on function private.has_role(uuid, public.app_role) to authenticated;
grant execute on function private.is_profile_active(uuid) to authenticated;

-- Wrappers publics en SECURITY INVOKER pour compatibilité et vérification du compte courant.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.has_role(_user_id, _role);
$function$;

create or replace function public.is_profile_active(_user_id uuid default auth.uid())
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select _user_id = (select auth.uid())
    and private.is_profile_active(_user_id);
$function$;

revoke all on function public.has_role(uuid, public.app_role) from public, anon;
revoke all on function public.is_profile_active(uuid) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_profile_active(uuid) to authenticated;

-- Déplacer les fonctions réservées aux triggers hors du schéma API public.
create or replace function private.handle_new_auth_user()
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

create or replace function private.protect_profile_security_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.uid()) = old.id
     and not private.has_role((select auth.uid()), 'admin'::public.app_role) then
    if new.id is distinct from old.id or new.actif is distinct from old.actif then
      raise exception 'Modification interdite des champs de sécurité du profil'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function private.write_security_audit()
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

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function private.handle_new_auth_user();

drop trigger if exists protect_profile_security_fields on public.profiles;
create trigger protect_profile_security_fields
before update on public.profiles
for each row execute function private.protect_profile_security_fields();

drop trigger if exists audit_profiles_changes on public.profiles;
create trigger audit_profiles_changes
after insert or update or delete on public.profiles
for each row execute function private.write_security_audit();

drop trigger if exists audit_user_roles_changes on public.user_roles;
create trigger audit_user_roles_changes
after insert or update or delete on public.user_roles
for each row execute function private.write_security_audit();

revoke all on function private.handle_new_auth_user() from public, anon, authenticated, service_role;
revoke all on function private.protect_profile_security_fields() from public, anon, authenticated, service_role;
revoke all on function private.write_security_audit() from public, anon, authenticated, service_role;

-- Recréer les politiques pour qu'elles utilisent exclusivement les helpers privés.
drop policy if exists profiles_read_self_or_admin on public.profiles;
create policy profiles_read_self_or_admin
on public.profiles for select to authenticated
using (
  private.is_profile_active()
  and (
    id = (select auth.uid())
    or private.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self
on public.profiles for update to authenticated
using (id = (select auth.uid()) and private.is_profile_active())
with check (id = (select auth.uid()) and private.is_profile_active());

drop policy if exists profiles_admin_update_others on public.profiles;
create policy profiles_admin_update_others
on public.profiles for update to authenticated
using (
  id <> (select auth.uid())
  and private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
)
with check (
  id <> (select auth.uid())
  and private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
);

drop policy if exists user_roles_read_self_or_admin on public.user_roles;
create policy user_roles_read_self_or_admin
on public.user_roles for select to authenticated
using (
  private.is_profile_active()
  and (
    user_id = (select auth.uid())
    or private.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);

drop policy if exists user_roles_admin_insert_others on public.user_roles;
create policy user_roles_admin_insert_others
on public.user_roles for insert to authenticated
with check (
  user_id <> (select auth.uid())
  and private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
);

drop policy if exists user_roles_admin_update_others on public.user_roles;
create policy user_roles_admin_update_others
on public.user_roles for update to authenticated
using (
  user_id <> (select auth.uid())
  and private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
)
with check (
  user_id <> (select auth.uid())
  and private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
);

drop policy if exists user_roles_admin_delete_others on public.user_roles;
create policy user_roles_admin_delete_others
on public.user_roles for delete to authenticated
using (
  user_id <> (select auth.uid())
  and private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
);

drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read
on public.audit_log for select to authenticated
using (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  and private.is_profile_active()
);

drop policy if exists public_intake_requests_read_staff on public.public_intake_requests;
create policy public_intake_requests_read_staff
on public.public_intake_requests for select to authenticated
using (
  private.is_profile_active()
  and (
    private.has_role((select auth.uid()), 'admin'::public.app_role)
    or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

drop policy if exists public_intake_requests_update_staff_status on public.public_intake_requests;
create policy public_intake_requests_update_staff_status
on public.public_intake_requests for update to authenticated
using (
  private.is_profile_active()
  and (
    private.has_role((select auth.uid()), 'admin'::public.app_role)
    or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
)
with check (
  private.is_profile_active()
  and (
    private.has_role((select auth.uid()), 'admin'::public.app_role)
    or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

commit;
