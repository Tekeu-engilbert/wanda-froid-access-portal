-- Enforce technician working hours and serialize absence/assignment writes.
create or replace function private.guard_technician_working_hours()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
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
begin
  if new.assigned_technician_id is null
     or new.status in ('terminee', 'annulee') then
    return new;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('technician:' || new.assigned_technician_id::text, 0)
  );

  if exists (
    select 1 from public.technician_absences a
    where a.technician_id = new.assigned_technician_id
      and a.starts_at < new.planned_end
      and a.ends_at > new.planned_start
  ) then
    raise exception 'Ce technicien est indisponible sur cette période (absence enregistrée).'
      using errcode = '23P01';
  end if;

  v_local_date := (new.planned_start at time zone 'Europe/Paris')::date;
  v_last_date := ((new.planned_end - interval '1 microsecond') at time zone 'Europe/Paris')::date;

  while v_local_date <= v_last_date loop
    v_weekday := extract(isodow from v_local_date)::smallint;

    select * into v_hours
    from public.technician_working_hours wh
    where wh.technician_id = new.assigned_technician_id
      and wh.weekday = v_weekday;

    if not found then
      raise exception 'Les horaires du technicien ne sont pas configurés pour le % (Europe/Paris).',
        case v_weekday
          when 1 then 'lundi' when 2 then 'mardi' when 3 then 'mercredi'
          when 4 then 'jeudi' when 5 then 'vendredi' when 6 then 'samedi'
          else 'dimanche'
        end
        using errcode = '23514';
    end if;

    if not v_hours.is_working_day then
      raise exception 'Le technicien ne travaille pas le jour sélectionné (%).',
        v_local_date using errcode = '23514';
    end if;

    v_day_start := (v_local_date::timestamp at time zone 'Europe/Paris');
    v_day_end := ((v_local_date + 1)::timestamp at time zone 'Europe/Paris');
    v_segment_start := greatest(new.planned_start, v_day_start);
    v_segment_end := least(new.planned_end, v_day_end);
    v_work_start := ((v_local_date + v_hours.starts_at) at time zone 'Europe/Paris');
    v_work_end := ((v_local_date + v_hours.ends_at) at time zone 'Europe/Paris');

    if v_segment_start < v_work_start or v_segment_end > v_work_end then
      raise exception 'Le créneau dépasse les horaires de travail du technicien (%–%).',
        v_hours.starts_at, v_hours.ends_at using errcode = '23514';
    end if;

    if v_hours.break_starts_at is not null then
      v_break_start := ((v_local_date + v_hours.break_starts_at) at time zone 'Europe/Paris');
      v_break_end := ((v_local_date + v_hours.break_ends_at) at time zone 'Europe/Paris');
      if v_segment_start < v_break_end and v_segment_end > v_break_start then
        raise exception 'Le créneau chevauche la pause du technicien (%–%).',
          v_hours.break_starts_at, v_hours.break_ends_at using errcode = '23514';
      end if;
    end if;

    v_local_date := v_local_date + 1;
  end loop;

  return new;
end;
$function$;

create or replace function private.guard_technician_absence_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform pg_advisory_xact_lock(
    hashtextextended('technician:' || new.technician_id::text, 0)
  );

  if exists (
    select 1 from public.technician_absences a
    where a.technician_id = new.technician_id
      and a.id is distinct from new.id
      and a.starts_at < new.ends_at
      and a.ends_at > new.starts_at
  ) then
    raise exception 'Cette période chevauche une autre absence déjà enregistrée.'
      using errcode = '23P01';
  end if;

  if exists (
    select 1 from public.interventions i
    where i.assigned_technician_id = new.technician_id
      and i.status not in ('terminee', 'annulee')
      and i.planned_start < new.ends_at
      and i.planned_end > new.starts_at
  ) then
    raise exception 'Ce technicien a déjà une intervention planifiée pendant cette période.'
      using errcode = '23P01';
  end if;

  return new;
end;
$function$;

drop trigger if exists interventions_working_hours_guard on public.interventions;
create trigger interventions_working_hours_guard
before insert or update of assigned_technician_id, planned_start, planned_end, status
on public.interventions
for each row
execute function private.guard_technician_working_hours();

revoke all on function private.guard_technician_working_hours() from public, anon, authenticated;
revoke all on function private.guard_technician_absence_overlap() from public, anon, authenticated;
