create or replace function public.check_technician_assignment_availability(
  p_technician_id uuid,
  p_planned_start timestamptz,
  p_planned_end timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_actor uuid := auth.uid();
  v_is_manager boolean;
  v_technician_active boolean;
  v_has_technician_role boolean;
  v_local_date date;
  v_last_date date;
  v_weekday smallint;
  v_hours public.technician_working_hours%rowtype;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_segment_start timestamptz;
  v_segment_end timestamptz;
  v_work_start timestamptz;
  v_work_end timestamptz;
  v_break_start timestamptz;
  v_break_end timestamptz;
  v_absence record;
  v_conflict record;
begin
  if v_actor is null or not public.is_profile_active() then
    raise exception 'Session invalide ou profil inactif.' using errcode='42501';
  end if;
  v_is_manager := public.has_role(v_actor,'admin'::public.app_role)
    or public.has_role(v_actor,'secretaire'::public.app_role);
  if not v_is_manager and not (
    public.has_role(v_actor,'technicien'::public.app_role)
    and p_technician_id = v_actor
  ) then
    raise exception 'Accès réservé au personnel habilité ; un technicien ne peut vérifier que son propre planning.' using errcode='42501';
  end if;
  if p_technician_id is null or p_planned_start is null or p_planned_end is null
     or p_planned_end <= p_planned_start then
    return jsonb_build_object('available',false,'state','invalid_interval','reason','Le créneau doit avoir un début et une fin valides.');
  end if;

  select p.actif,
    exists(select 1 from public.user_roles ur where ur.user_id=p.id and ur.role='technicien'::public.app_role)
  into v_technician_active,v_has_technician_role
  from public.profiles p where p.id=p_technician_id;
  if not coalesce(v_technician_active,false) or not coalesce(v_has_technician_role,false) then
    return jsonb_build_object('available',false,'state','inactive_technician','reason','Ce compte n’est pas un technicien actif.');
  end if;
  if p_planned_start <= now() then
    return jsonb_build_object('available',false,'state','past','reason','Le début du créneau est déjà passé.');
  end if;

  select a.absence_type,a.starts_at,a.ends_at into v_absence
  from public.technician_absences a
  where a.technician_id=p_technician_id
    and a.starts_at < p_planned_end and a.ends_at > p_planned_start
  order by a.starts_at limit 1;
  if found then
    return jsonb_build_object(
      'available',false,'state','absence',
      'reason','Une indisponibilité ('||replace(v_absence.absence_type,'_',' ')||') chevauche ce créneau.',
      'conflict_start',v_absence.starts_at,'conflict_end',v_absence.ends_at
    );
  end if;

  select i.id,i.reference,i.title,i.planned_start,i.planned_end into v_conflict
  from public.interventions i
  where i.assigned_technician_id=p_technician_id
    and i.status not in ('terminee','annulee')
    and i.planned_start < p_planned_end and i.planned_end > p_planned_start
  order by i.planned_start limit 1;
  if found then
    return jsonb_build_object(
      'available',false,'state','intervention',
      'reason','Une autre intervention est déjà réservée sur ce créneau ('||v_conflict.reference||' — '||v_conflict.title||').',
      'conflict_start',v_conflict.planned_start,'conflict_end',v_conflict.planned_end,
      'conflict_intervention_id',v_conflict.id
    );
  end if;

  v_local_date := (p_planned_start at time zone 'Europe/Paris')::date;
  v_last_date := ((p_planned_end - interval '1 microsecond') at time zone 'Europe/Paris')::date;
  while v_local_date <= v_last_date loop
    v_weekday := extract(isodow from v_local_date)::smallint;
    select * into v_hours from public.technician_working_hours wh
    where wh.technician_id=p_technician_id and wh.weekday=v_weekday;
    if not found then
      return jsonb_build_object('available',false,'state','missing_hours',
        'reason','Les horaires habituels ne sont pas configurés pour le '||
          case v_weekday when 1 then 'lundi' when 2 then 'mardi' when 3 then 'mercredi'
            when 4 then 'jeudi' when 5 then 'vendredi' when 6 then 'samedi' else 'dimanche' end||'.');
    end if;
    if not v_hours.is_working_day then
      return jsonb_build_object('available',false,'state','day_off',
        'reason','Le technicien ne travaille pas le '||to_char(v_local_date,'DD/MM/YYYY')||'.');
    end if;
    v_day_start := v_local_date::timestamp at time zone 'Europe/Paris';
    v_day_end := (v_local_date+1)::timestamp at time zone 'Europe/Paris';
    v_segment_start := greatest(p_planned_start,v_day_start);
    v_segment_end := least(p_planned_end,v_day_end);
    v_work_start := (v_local_date+v_hours.starts_at) at time zone 'Europe/Paris';
    v_work_end := (v_local_date+v_hours.ends_at) at time zone 'Europe/Paris';
    if v_segment_start < v_work_start or v_segment_end > v_work_end then
      return jsonb_build_object('available',false,'state','outside_hours',
        'reason','Le créneau dépasse les horaires habituels du '||to_char(v_local_date,'DD/MM/YYYY')||
          ' ('||to_char(v_hours.starts_at,'HH24:MI')||'–'||to_char(v_hours.ends_at,'HH24:MI')||').');
    end if;
    if v_hours.break_starts_at is not null then
      v_break_start := (v_local_date+v_hours.break_starts_at) at time zone 'Europe/Paris';
      v_break_end := (v_local_date+v_hours.break_ends_at) at time zone 'Europe/Paris';
      if v_segment_start < v_break_end and v_segment_end > v_break_start then
        return jsonb_build_object('available',false,'state','break',
          'reason','Le créneau chevauche la pause ('||to_char(v_hours.break_starts_at,'HH24:MI')||
            '–'||to_char(v_hours.break_ends_at,'HH24:MI')||').');
      end if;
    end if;
    v_local_date := v_local_date+1;
  end loop;

  return jsonb_build_object('available',true,'state','available',
    'reason','Technicien disponible sur la totalité du créneau (horaires, pauses, absences et interventions vérifiés).');
end;
$function$;

revoke all on function public.check_technician_assignment_availability(uuid,timestamptz,timestamptz) from public,anon;
grant execute on function public.check_technician_assignment_availability(uuid,timestamptz,timestamptz) to authenticated;
