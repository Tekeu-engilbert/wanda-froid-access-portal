-- Prevent changing recurring technician availability in a way that invalidates
-- already scheduled interventions. The same per-technician transaction lock is
-- used by intervention assignment and absence guards.
create or replace function private.guard_technician_working_hours_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_technician_id uuid;
  v_weekday smallint;
  v_is_working_day boolean;
  v_starts_at time without time zone;
  v_ends_at time without time zone;
  v_break_starts_at time without time zone;
  v_break_ends_at time without time zone;
begin
  if tg_op = 'DELETE' then
    v_technician_id := old.technician_id;
    v_weekday := old.weekday;
    v_is_working_day := false;
  else
    if tg_op = 'UPDATE'
       and (new.technician_id is distinct from old.technician_id
         or new.weekday is distinct from old.weekday) then
      raise exception 'Le technicien et le jour d’une ligne d’horaires ne peuvent pas être modifiés.'
        using errcode = '23514';
    end if;

    v_technician_id := new.technician_id;
    v_weekday := new.weekday;
    v_is_working_day := new.is_working_day;
    v_starts_at := new.starts_at;
    v_ends_at := new.ends_at;
    v_break_starts_at := new.break_starts_at;
    v_break_ends_at := new.break_ends_at;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('technician:' || v_technician_id::text, 0)
  );

  if exists (
    select 1
    from public.interventions i
    cross join lateral generate_series(
      (i.planned_start at time zone 'Europe/Paris')::date,
      ((i.planned_end - interval '1 microsecond') at time zone 'Europe/Paris')::date,
      interval '1 day'
    ) as local_day(day)
    where i.assigned_technician_id = v_technician_id
      and i.status not in ('terminee', 'annulee')
      and extract(isodow from local_day.day)::smallint = v_weekday
      and (
        not v_is_working_day
        or greatest(
          i.planned_start,
          (local_day.day::date::timestamp at time zone 'Europe/Paris')
        ) < ((local_day.day::date + v_starts_at) at time zone 'Europe/Paris')
        or least(
          i.planned_end,
          ((local_day.day::date + 1)::timestamp at time zone 'Europe/Paris')
        ) > ((local_day.day::date + v_ends_at) at time zone 'Europe/Paris')
        or (
          v_break_starts_at is not null
          and greatest(
            i.planned_start,
            (local_day.day::date::timestamp at time zone 'Europe/Paris')
          ) < ((local_day.day::date + v_break_ends_at) at time zone 'Europe/Paris')
          and least(
            i.planned_end,
            ((local_day.day::date + 1)::timestamp at time zone 'Europe/Paris')
          ) > ((local_day.day::date + v_break_starts_at) at time zone 'Europe/Paris')
        )
      )
  ) then
    raise exception 'Ces horaires rendraient incompatible au moins une intervention déjà planifiée. Reprogrammez-la avant de modifier les disponibilités.'
      using errcode = '23P01';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

drop trigger if exists technician_working_hours_change_guard on public.technician_working_hours;
create trigger technician_working_hours_change_guard
before insert or update or delete on public.technician_working_hours
for each row
execute function private.guard_technician_working_hours_change();

revoke all on function private.guard_technician_working_hours_change() from public, anon, authenticated;
