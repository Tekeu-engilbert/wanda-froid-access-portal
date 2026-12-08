-- Phase 26: replace the security-definer availability view with a narrow RPC.
drop view if exists public.technician_absence_availability;

create or replace function private.list_technician_absence_availability_impl()
returns table (
  id uuid,
  technician_id uuid,
  starts_at timestamptz,
  ends_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not private.is_profile_active()
     or not private.has_role((select auth.uid()), 'employe'::public.app_role) then
    return;
  end if;

  return query
  select a.id, a.technician_id, a.starts_at, a.ends_at
  from public.technician_absences a;
end;
$function$;

revoke all on function private.list_technician_absence_availability_impl()
  from public, anon, authenticated, service_role;
grant execute on function private.list_technician_absence_availability_impl()
  to authenticated;

create or replace function public.list_technician_absence_availability()
returns table (
  id uuid,
  technician_id uuid,
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.list_technician_absence_availability_impl();
$function$;

revoke all on function public.list_technician_absence_availability()
  from public, anon;
grant execute on function public.list_technician_absence_availability()
  to authenticated;
