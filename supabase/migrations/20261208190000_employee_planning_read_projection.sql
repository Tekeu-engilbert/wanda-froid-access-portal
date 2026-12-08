begin;

-- Retire l'accès direct des employés à toutes les colonnes des interventions.
drop policy if exists interventions_read_staff on public.interventions;
create policy interventions_read_staff on public.interventions
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (
      (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      and assigned_technician_id = (select auth.uid())
    )
  )
);

-- Projection minimale destinée au calendrier de consultation des employés.
create or replace function private.list_employee_planning_interventions(
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns table (
  id uuid,
  title text,
  status text,
  planned_start timestamptz,
  planned_end timestamptz,
  assigned_technician_id uuid,
  client_id uuid,
  site_id uuid
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $function$
begin
  if auth.uid() is null
     or not coalesce(public.is_profile_active(), false)
     or not public.has_role(auth.uid(), 'employe'::public.app_role) then
    raise exception 'Accès réservé aux employés actifs.' using errcode = '42501';
  end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at
     or p_ends_at - p_starts_at > interval '45 days' then
    raise exception 'Période de planning invalide.' using errcode = '22023';
  end if;

  return query
  select i.id, i.title, i.status, i.planned_start, i.planned_end,
         i.assigned_technician_id, i.client_id, i.site_id
  from public.interventions i
  where i.planned_start < p_ends_at
    and i.planned_end > p_starts_at
  order by i.planned_start;
end;
$function$;

revoke all on function private.list_employee_planning_interventions(timestamptz, timestamptz) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.list_employee_planning_interventions(timestamptz, timestamptz) to authenticated;

create or replace function public.list_employee_planning_interventions(
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns table (
  id uuid,
  title text,
  status text,
  planned_start timestamptz,
  planned_end timestamptz,
  assigned_technician_id uuid,
  client_id uuid,
  site_id uuid
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $function$
  select * from private.list_employee_planning_interventions(p_starts_at, p_ends_at);
$function$;

revoke all on function public.list_employee_planning_interventions(timestamptz, timestamptz) from public, anon;
grant execute on function public.list_employee_planning_interventions(timestamptz, timestamptz) to authenticated;

commit;