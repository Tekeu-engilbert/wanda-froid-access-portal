create table public.technician_absences (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references public.profiles(id) on delete restrict,
  absence_type text not null check (absence_type in ('conge','maladie','formation','indisponibilite')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint technician_absences_valid_period check (ends_at > starts_at)
);
create index technician_absences_technician_period_idx on public.technician_absences (technician_id, starts_at, ends_at);
alter table public.technician_absences enable row level security;
grant select, insert, update, delete on public.technician_absences to authenticated;

create policy technician_absences_read_staff on public.technician_absences for select to authenticated
using (private.is_profile_active() and (
  technician_id = (select auth.uid())
  or private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
  or private.has_role((select auth.uid()), 'employe'::public.app_role)
));
create policy technician_absences_insert_managers on public.technician_absences for insert to authenticated
with check (private.is_profile_active() and created_by = (select auth.uid()) and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
));
create policy technician_absences_update_managers on public.technician_absences for update to authenticated
using (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
))
with check (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
));
create policy technician_absences_delete_managers on public.technician_absences for delete to authenticated
using (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
));

create or replace function private.guard_technician_absence_overlap()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.technician_id::text));
  if exists (select 1 from public.technician_absences a
    where a.technician_id = new.technician_id and a.id is distinct from new.id
      and a.starts_at < new.ends_at and a.ends_at > new.starts_at) then
    raise exception 'Cette période chevauche une autre absence déjà enregistrée.' using errcode = '23P01';
  end if;
  if exists (select 1 from public.interventions i
    where i.assigned_technician_id = new.technician_id
      and i.status not in ('terminee','annulee')
      and i.planned_start < new.ends_at and i.planned_end > new.starts_at) then
    raise exception 'Ce technicien a déjà une intervention planifiée pendant cette période.' using errcode = '23P01';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_technician_absence_overlap() from public, anon, authenticated;
create trigger technician_absences_overlap_guard before insert or update on public.technician_absences
for each row execute function private.guard_technician_absence_overlap();

create or replace function private.guard_intervention_absence_overlap()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.assigned_technician_id is not null then
    perform pg_advisory_xact_lock(hashtext(new.assigned_technician_id::text));
    if new.status not in ('terminee','annulee') and exists (
      select 1 from public.technician_absences a
      where a.technician_id = new.assigned_technician_id
        and a.starts_at < new.planned_end and a.ends_at > new.planned_start
    ) then
      raise exception 'Ce technicien est indisponible sur cette période (absence enregistrée).' using errcode = '23P01';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_intervention_absence_overlap() from public, anon, authenticated;
create trigger interventions_absence_overlap_guard
before insert or update of assigned_technician_id, planned_start, planned_end, status on public.interventions
for each row execute function private.guard_intervention_absence_overlap();
