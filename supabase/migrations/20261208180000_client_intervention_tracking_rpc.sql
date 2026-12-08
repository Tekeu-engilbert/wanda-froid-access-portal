begin;

create or replace function public.get_client_intervention_tracking()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_client_id uuid;
  v_interventions jsonb;
begin
  if v_user_id is null or not coalesce(private.is_profile_active(v_user_id), false) then
    return jsonb_build_object('interventions', '[]'::jsonb);
  end if;

  select p.client_id into v_client_id
  from public.profiles p
  where p.id = v_user_id and p.actif is true;

  if v_client_id is null then
    return jsonb_build_object('interventions', '[]'::jsonb);
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id, 'reference', i.reference, 'title', i.title,
        'intervention_type', i.intervention_type, 'status', i.status,
        'planned_start', i.planned_start, 'planned_end', i.planned_end,
        'started_at', i.started_at, 'completed_at', i.completed_at,
        'site_name', s.name, 'site_city', s.city, 'equipment_name', e.designation,
        'reports', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', r.id, 'reference', r.reference, 'visit_date', r.visit_date,
            'arrival_time', r.arrival_time, 'departure_time', r.departure_time,
            'findings', r.findings, 'work_done', r.work_done,
            'follow_up', r.follow_up, 'recommendations', r.recommendations,
            'client_comment', r.client_comment
          ) order by r.visit_date desc, r.created_at desc)
          from public.intervention_reports r
          where r.intervention_id = i.id and r.status = 'valide'
        ), '[]'::jsonb)
      ) order by i.planned_start desc
    ), '[]'::jsonb
  ) into v_interventions
  from public.interventions i
  left join public.client_sites s on s.id = i.site_id
  left join public.equipments e on e.id = i.equipment_id
  where i.client_id = v_client_id;

  return jsonb_build_object('interventions', v_interventions);
end;
$function$;

revoke all on function public.get_client_intervention_tracking() from public, anon;
grant execute on function public.get_client_intervention_tracking() to authenticated;

comment on function public.get_client_intervention_tracking() is
  'Returns only the authenticated active client’s intervention schedule and explicitly validated client-safe report fields.';

commit;
