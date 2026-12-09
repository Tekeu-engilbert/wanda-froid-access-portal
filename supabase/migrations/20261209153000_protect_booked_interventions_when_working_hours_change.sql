create or replace function private.guard_technician_working_hours_change()
returns trigger language plpgsql security invoker set search_path = ''
as $function$
declare
  v_technician_id uuid; v_weekday smallint; v_local_date date; v_last_date date;
  v_intervention record; v_day_start timestamptz; v_day_end timestamptz;
  v_segment_start timestamptz; v_segment_end timestamptz;
  v_work_start timestamptz; v_work_end timestamptz;
  v_break_start timestamptz; v_break_end timestamptz;
begin
  if tg_op = 'UPDATE' and old.technician_id is distinct from new.technician_id then
    raise exception 'Le technicien associé à une ligne d’horaires ne peut pas être changé.' using errcode = '23514';
  end if;
  v_technician_id := case when tg_op = 'DELETE' then old.technician_id else new.technician_id end;
  v_weekday := case when tg_op = 'DELETE' then old.weekday else new.weekday end;
  perform pg_advisory_xact_lock(hashtextextended('technician:' || v_technician_id::text, 0));
  for v_intervention in
    select i.id, i.reference, i.planned_start, i.planned_end
    from public.interventions i
    where i.assigned_technician_id = v_technician_id
      and i.status not in ('terminee', 'annulee') and i.planned_end > now()
    order by i.planned_start
  loop
    v_local_date := (v_intervention.planned_start at time zone 'Europe/Paris')::date;
    v_last_date := ((v_intervention.planned_end - interval '1 microsecond') at time zone 'Europe/Paris')::date;
    while v_local_date <= v_last_date loop
      if extract(isodow from v_local_date)::smallint = v_weekday then
        if tg_op = 'DELETE' then
          raise exception 'Impossible de supprimer cet horaire : l’intervention % utilise encore ce jour de travail.', v_intervention.reference using errcode = '23514';
        end if;
        if not new.is_working_day then
          raise exception 'Impossible de déclarer ce jour non travaillé : l’intervention % est déjà planifiée.', v_intervention.reference using errcode = '23514';
        end if;
        v_day_start := v_local_date::timestamp at time zone 'Europe/Paris';
        v_day_end := (v_local_date + 1)::timestamp at time zone 'Europe/Paris';
        v_segment_start := greatest(v_intervention.planned_start, v_day_start);
        v_segment_end := least(v_intervention.planned_end, v_day_end);
        v_work_start := (v_local_date + new.starts_at) at time zone 'Europe/Paris';
        v_work_end := (v_local_date + new.ends_at) at time zone 'Europe/Paris';
        if v_segment_start < v_work_start or v_segment_end > v_work_end then
          raise exception 'Modification refusée : l’intervention % ne respecte plus les horaires du % (%–%).',
            v_intervention.reference, to_char(v_local_date, 'DD/MM/YYYY'), new.starts_at, new.ends_at using errcode = '23514';
        end if;
        if new.break_starts_at is not null then
          v_break_start := (v_local_date + new.break_starts_at) at time zone 'Europe/Paris';
          v_break_end := (v_local_date + new.break_ends_at) at time zone 'Europe/Paris';
          if v_segment_start < v_break_end and v_segment_end > v_break_start then
            raise exception 'Modification refusée : l’intervention % chevaucherait la pause du %.',
              v_intervention.reference, to_char(v_local_date, 'DD/MM/YYYY') using errcode = '23514';
          end if;
        end if;
      end if;
      v_local_date := v_local_date + 1;
    end loop;
  end loop;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;
revoke all on function private.guard_technician_working_hours_change() from public, anon, authenticated;
drop trigger if exists technician_working_hours_future_intervention_guard on public.technician_working_hours;
create trigger technician_working_hours_future_intervention_guard
before insert or update or delete on public.technician_working_hours
for each row execute function private.guard_technician_working_hours_change();
