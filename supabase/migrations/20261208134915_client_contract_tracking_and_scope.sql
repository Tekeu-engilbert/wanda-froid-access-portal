begin;

drop policy if exists contracts_staff_read on public.contracts;
create policy contracts_staff_read on public.contracts for select to authenticated
using (
  (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists contract_equipment_staff_read on public.contract_equipment;
create policy contract_equipment_staff_read on public.contract_equipment for select to authenticated
using (
  (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists contract_visits_staff_read on public.contract_visits;
create policy contract_visits_staff_read on public.contract_visits for select to authenticated
using (
  (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (
      (select private.has_role((select auth.uid()), 'technicien'::public.app_role))
      and exists (
        select 1 from public.interventions i
        where i.id = contract_visits.intervention_id
          and i.client_id = contract_visits.client_id
          and i.assigned_technician_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists contract_visit_interventions_staff_read on public.contract_visit_interventions;
create policy contract_visit_interventions_staff_read on public.contract_visit_interventions for select to authenticated
using (
  (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or exists (
      select 1 from public.contract_visits cv
      join public.interventions i on i.id = cv.intervention_id
      where cv.id = contract_visit_interventions.contract_visit_id
        and i.assigned_technician_id = (select auth.uid())
    )
  )
);

create or replace function private.get_client_contract_tracking()
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_client_id uuid;
  v_contracts jsonb;
begin
  if v_user_id is null or not coalesce(private.is_profile_active(v_user_id), false) then
    return jsonb_build_object('contracts', '[]'::jsonb);
  end if;
  select p.client_id into v_client_id from public.profiles p
  where p.id = v_user_id and p.actif is true;
  if v_client_id is null then return jsonb_build_object('contracts', '[]'::jsonb); end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'reference', c.reference, 'start_date', c.start_date,
    'end_date', c.end_date, 'frequency', c.frequency,
    'annual_amount', c.annual_amount, 'currency', c.currency,
    'status', c.status, 'description', c.description, 'service_scope', c.service_scope,
    'equipment', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'asset_code', e.asset_code, 'designation', e.designation,
        'category', e.category, 'brand', e.brand, 'model', e.model
      ) order by e.designation)
      from public.contract_equipment ce
      join public.equipments e on e.id = ce.equipment_id
      where ce.contract_id = c.id and ce.client_id = c.client_id
    ), '[]'::jsonb),
    'visits', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cv.id, 'scheduled_date', cv.scheduled_date,
        'status', cv.status, 'completed_at', cv.completed_at
      ) order by cv.scheduled_date desc)
      from public.contract_visits cv
      where cv.contract_id = c.id and cv.client_id = c.client_id
    ), '[]'::jsonb)
  ) order by c.start_date desc), '[]'::jsonb)
  into v_contracts
  from public.contracts c
  where c.client_id = v_client_id and c.status <> 'brouillon';
  return jsonb_build_object('contracts', v_contracts);
end;
$function$;

revoke all on function private.get_client_contract_tracking() from public, anon;
grant execute on function private.get_client_contract_tracking() to authenticated;

create or replace function public.get_client_contract_tracking()
returns jsonb language sql stable security invoker set search_path = ''
as $function$ select private.get_client_contract_tracking(); $function$;
revoke all on function public.get_client_contract_tracking() from public, anon;
grant execute on function public.get_client_contract_tracking() to authenticated;

comment on function public.get_client_contract_tracking() is
  'Returns only non-draft contracts for the active authenticated client, excluding internal notes, visit reports and staff identifiers.';

commit;