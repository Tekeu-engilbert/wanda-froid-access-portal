-- WANDA FROID — empêcher la suppression ou la désactivation du dernier administrateur actif
-- Un verrou transactionnel sérialise les changements de rôles admin et de profils actifs.

begin;

create or replace function private.prevent_last_active_admin_loss()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_admin_count integer;
  v_user_id uuid;
begin
  if tg_table_name = 'user_roles' then
    if old.role = 'admin'::public.app_role then
      if tg_op = 'DELETE' then
        v_user_id := old.user_id;
      elsif new.role is distinct from old.role or new.user_id is distinct from old.user_id then
        v_user_id := old.user_id;
      else
        return new;
      end if;

      if exists (
        select 1 from public.profiles p
        where p.id = v_user_id and p.actif is true
      ) then
        perform pg_advisory_xact_lock(72421, 991);
        select count(*) into v_admin_count
        from public.user_roles ur
        join public.profiles p on p.id = ur.user_id
        where ur.role = 'admin'::public.app_role
          and p.actif is true;

        if v_admin_count <= 1 then
          raise exception 'Impossible de retirer le dernier administrateur actif de WANDA FROID'
            using errcode = '42501';
        end if;
      end if;
    end if;

    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_table_name = 'profiles' then
    if tg_op = 'DELETE' then
      if old.actif is true and exists (
        select 1 from public.user_roles ur
        where ur.user_id = old.id and ur.role = 'admin'::public.app_role
      ) then
        perform pg_advisory_xact_lock(72421, 991);
        select count(*) into v_admin_count
        from public.user_roles ur
        join public.profiles p on p.id = ur.user_id
        where ur.role = 'admin'::public.app_role
          and p.actif is true;

        if v_admin_count <= 1 then
          raise exception 'Impossible de supprimer le dernier administrateur actif de WANDA FROID'
            using errcode = '42501';
        end if;
      end if;
      return old;
    end if;

    if tg_op = 'UPDATE' then
      if old.actif is true and new.actif is false and exists (
        select 1 from public.user_roles ur
        where ur.user_id = old.id and ur.role = 'admin'::public.app_role
      ) then
        perform pg_advisory_xact_lock(72421, 991);
        select count(*) into v_admin_count
        from public.user_roles ur
        join public.profiles p on p.id = ur.user_id
        where ur.role = 'admin'::public.app_role
          and p.actif is true;

        if v_admin_count <= 1 then
          raise exception 'Impossible de désactiver le dernier administrateur actif de WANDA FROID'
            using errcode = '42501';
        end if;
      end if;
      return new;
    end if;
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

drop trigger if exists prevent_last_admin_role_loss on public.user_roles;
create trigger prevent_last_admin_role_loss
before update or delete on public.user_roles
for each row execute function private.prevent_last_active_admin_loss();

drop trigger if exists prevent_last_admin_profile_loss on public.profiles;
create trigger prevent_last_admin_profile_loss
before update or delete on public.profiles
for each row execute function private.prevent_last_active_admin_loss();

revoke all on function private.prevent_last_active_admin_loss() from public, anon, authenticated, service_role;

commit;
