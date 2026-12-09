-- Trace validated refrigerant movements back to the intervention report and equipment.
create table if not exists public.equipment_refrigerant_movements (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.intervention_reports(id) on delete restrict,
  intervention_id uuid not null references public.interventions(id) on delete restrict,
  equipment_id uuid not null references public.equipments(id) on delete restrict,
  refrigerant_code text not null check (length(btrim(refrigerant_code)) between 2 and 40),
  added_kg numeric(12,3) not null default 0 check (added_kg >= 0),
  recovered_kg numeric(12,3) not null default 0 check (recovered_kg >= 0),
  occurred_on date not null,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint equipment_refrigerant_movement_nonzero check (added_kg > 0 or recovered_kg > 0)
);

create index if not exists equipment_refrigerant_movements_equipment_date_idx
  on public.equipment_refrigerant_movements (equipment_id, occurred_on desc);
create index if not exists equipment_refrigerant_movements_intervention_idx
  on public.equipment_refrigerant_movements (intervention_id);

alter table public.equipment_refrigerant_movements enable row level security;
revoke all on public.equipment_refrigerant_movements from anon, authenticated;
grant select, insert on public.equipment_refrigerant_movements to authenticated;

drop policy if exists equipment_refrigerant_movements_read_staff on public.equipment_refrigerant_movements;
create policy equipment_refrigerant_movements_read_staff
on public.equipment_refrigerant_movements
for select to authenticated
using (
  private.is_profile_active()
  and exists (
    select 1 from public.interventions i
    where i.id = equipment_refrigerant_movements.intervention_id
      and (
        private.has_role(auth.uid(), 'admin'::public.app_role)
        or private.has_role(auth.uid(), 'secretaire'::public.app_role)
        or (private.has_role(auth.uid(), 'technicien'::public.app_role)
            and i.assigned_technician_id = auth.uid())
      )
  )
);

drop policy if exists equipment_refrigerant_movements_insert_reviewed_report on public.equipment_refrigerant_movements;
create policy equipment_refrigerant_movements_insert_reviewed_report
on public.equipment_refrigerant_movements
for insert to authenticated
with check (
  private.is_profile_active()
  and recorded_by = auth.uid()
  and (
    private.has_role(auth.uid(), 'admin'::public.app_role)
    or private.has_role(auth.uid(), 'secretaire'::public.app_role)
  )
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id = equipment_refrigerant_movements.report_id
      and r.status = 'valide'
      and r.reviewed_by = auth.uid()
      and i.id = equipment_refrigerant_movements.intervention_id
      and i.equipment_id = equipment_refrigerant_movements.equipment_id
  )
);

create or replace function private.require_refrigerant_details_on_report()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_equipment_id uuid;
begin
  if new.status in ('soumis','valide')
    and (coalesce(new.refrigerant_added_kg,0) > 0 or coalesce(new.refrigerant_recovered_kg,0) > 0) then
    if length(btrim(coalesce(new.measurements->>'refrigerant_code',''))) < 2 then
      raise exception 'Précisez le code du fluide frigorigène lorsque des quantités sont ajoutées ou récupérées.'
        using errcode = '23514';
    end if;

    select i.equipment_id into v_equipment_id
    from public.interventions i
    where i.id = new.intervention_id;

    if v_equipment_id is null then
      raise exception 'Associez un équipement à l’intervention avant de déclarer un mouvement de fluide.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists b_intervention_reports_refrigerant_guard on public.intervention_reports;
create trigger b_intervention_reports_refrigerant_guard
before insert or update on public.intervention_reports
for each row execute function private.require_refrigerant_details_on_report();
revoke all on function private.require_refrigerant_details_on_report() from public, anon, authenticated;

create or replace function private.record_validated_report_refrigerant_movement()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_equipment_id uuid;
begin
  if old.status = 'soumis' and new.status = 'valide'
    and (coalesce(new.refrigerant_added_kg,0) > 0 or coalesce(new.refrigerant_recovered_kg,0) > 0) then
    select i.equipment_id into v_equipment_id
    from public.interventions i
    where i.id = new.intervention_id;

    insert into public.equipment_refrigerant_movements (
      report_id, intervention_id, equipment_id, refrigerant_code,
      added_kg, recovered_kg, occurred_on, recorded_by
    ) values (
      new.id, new.intervention_id, v_equipment_id,
      btrim(new.measurements->>'refrigerant_code'),
      coalesce(new.refrigerant_added_kg,0),
      coalesce(new.refrigerant_recovered_kg,0),
      new.visit_date, auth.uid()
    )
    on conflict (report_id) do nothing;
  end if;
  return new;
end;
$function$;

drop trigger if exists intervention_report_refrigerant_movement on public.intervention_reports;
create trigger intervention_report_refrigerant_movement
after update of status on public.intervention_reports
for each row execute function private.record_validated_report_refrigerant_movement();
revoke all on function private.record_validated_report_refrigerant_movement() from public, anon, authenticated;
