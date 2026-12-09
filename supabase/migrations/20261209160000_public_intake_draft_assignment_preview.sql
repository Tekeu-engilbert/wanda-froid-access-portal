create or replace function public.preview_public_intake_draft_assignment(
  p_draft_id uuid,
  p_technician_id uuid,
  p_local_date date,
  p_start_time time,
  p_end_time time
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_actor uuid := auth.uid();
  v_draft public.public_intake_intervention_drafts%rowtype;
  v_start timestamptz;
  v_end timestamptz;
  v_check jsonb;
begin
  if v_actor is null or not public.is_profile_active(v_actor)
     or not (public.has_role(v_actor,'admin'::public.app_role)
          or public.has_role(v_actor,'secretaire'::public.app_role)) then
    raise exception 'Prévisualisation réservée à l’administration et au secrétariat actifs.'
      using errcode='42501';
  end if;
  if p_draft_id is null or p_technician_id is null or p_local_date is null
     or p_start_time is null or p_end_time is null or p_end_time <= p_start_time then
    raise exception 'Renseignez un technicien et un créneau valide.'
      using errcode='22023';
  end if;
  v_start := (p_local_date + p_start_time) at time zone 'Europe/Paris';
  v_end := (p_local_date + p_end_time) at time zone 'Europe/Paris';
  if v_start <= now() then
    return jsonb_build_object('available',false,'state','past','reason','Le début du créneau est déjà passé.','is_preview_only',true);
  end if;
  select * into v_draft from public.public_intake_intervention_drafts
  where id=p_draft_id for update;
  if not found then raise exception 'Brouillon d’intervention introuvable.' using errcode='P0002'; end if;
  if v_draft.status <> 'brouillon' then
    raise exception 'Ce brouillon n’est plus disponible pour une prévisualisation.' using errcode='23514';
  end if;
  v_check := public.check_technician_assignment_availability(p_technician_id,v_start,v_end);
  return jsonb_build_object(
    'draft_id',v_draft.id,'technician_id',p_technician_id,
    'planned_start',v_start,'planned_end',v_end,
    'availability',v_check,'is_preview_only',true
  );
end;
$function$;
revoke all on function public.preview_public_intake_draft_assignment(uuid,uuid,date,time,time) from public,anon;
grant execute on function public.preview_public_intake_draft_assignment(uuid,uuid,date,time,time) to authenticated;