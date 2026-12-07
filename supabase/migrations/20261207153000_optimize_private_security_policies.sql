-- WANDA FROID — réduire les politiques permissives et isoler le rate-limit
begin;

-- Une seule politique UPDATE pour le profil courant ou les profils gérés par un admin.
drop policy if exists profiles_update_self on public.profiles;
drop policy if exists profiles_admin_update_others on public.profiles;
drop policy if exists profiles_update_self_or_admin_others on public.profiles;
create policy profiles_update_self_or_admin_others
on public.profiles for update to authenticated
using (
  private.is_profile_active()
  and (
    id = (select auth.uid())
    or (
      id <> (select auth.uid())
      and private.has_role((select auth.uid()), 'admin'::public.app_role)
    )
  )
)
with check (
  private.is_profile_active()
  and (
    id = (select auth.uid())
    or (
      id <> (select auth.uid())
      and private.has_role((select auth.uid()), 'admin'::public.app_role)
    )
  )
);

-- Le compteur d'adresses IP n'a pas besoin d'être dans le schéma exposé par l'API.
alter table public.public_intake_rate_limits set schema private;
alter table private.public_intake_rate_limits enable row level security;
revoke all on private.public_intake_rate_limits from public, anon, authenticated, service_role;

create or replace function public.consume_public_intake_rate_limit(_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_attempt_count integer;
begin
  if _ip_hash is null or length(_ip_hash) <> 64 then
    return false;
  end if;

  insert into private.public_intake_rate_limits(ip_hash, window_started_at, attempt_count)
  values (_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when private.public_intake_rate_limits.window_started_at < now() - interval '1 hour'
            then now()
          else private.public_intake_rate_limits.window_started_at
        end,
        attempt_count = case
          when private.public_intake_rate_limits.window_started_at < now() - interval '1 hour'
            then 1
          else private.public_intake_rate_limits.attempt_count + 1
        end
  returning attempt_count into v_attempt_count;

  return v_attempt_count <= 5;
end;
$function$;

revoke all on function public.consume_public_intake_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_public_intake_rate_limit(text) to service_role;

-- Les helpers internes ne permettent pas d'interroger l'état d'un autre compte
-- sauf vérification de rôle par un administrateur actif.
create or replace function private.is_profile_active(_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select _user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = _user_id and p.actif is true
    );
$function$;

create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    exists (
      select 1 from public.profiles caller
      where caller.id = (select auth.uid()) and caller.actif is true
    )
    and (
      _user_id = (select auth.uid())
      or exists (
        select 1
        from public.user_roles caller_role
        where caller_role.user_id = (select auth.uid())
          and caller_role.role = 'admin'::public.app_role
      )
    )
    and exists (
      select 1 from public.user_roles target_role
      where target_role.user_id = _user_id and target_role.role = _role
    );
$function$;

commit;
