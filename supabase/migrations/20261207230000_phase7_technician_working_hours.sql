create table public.technician_working_hours (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references public.profiles(id) on delete restrict,
  weekday smallint not null check (weekday between 1 and 7),
  is_working_day boolean not null default false,
  starts_at time without time zone,
  ends_at time without time zone,
  break_starts_at time without time zone,
  break_ends_at time without time zone,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint technician_working_hours_unique_day unique (technician_id, weekday),
  constraint technician_working_hours_valid_times check (
    (not is_working_day and starts_at is null and ends_at is null and break_starts_at is null and break_ends_at is null)
    or
    (is_working_day and starts_at is not null and ends_at is not null and starts_at < ends_at
      and (
        (break_starts_at is null and break_ends_at is null)
        or
        (break_starts_at is not null and break_ends_at is not null
          and break_starts_at >= starts_at and break_ends_at > break_starts_at and break_ends_at <= ends_at)
      )
    )
  )
);
create index technician_working_hours_technician_idx on public.technician_working_hours (technician_id, weekday);
alter table public.technician_working_hours enable row level security;
grant select, insert, update, delete on public.technician_working_hours to authenticated;
create policy technician_working_hours_read on public.technician_working_hours
for select to authenticated
using (private.is_profile_active() and (
  technician_id = (select auth.uid())
  or private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
  or private.has_role((select auth.uid()), 'employe'::public.app_role)
));
create policy technician_working_hours_insert_managers on public.technician_working_hours
for insert to authenticated
with check (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
));
create policy technician_working_hours_update_managers on public.technician_working_hours
for update to authenticated
using (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
))
with check (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
));
create policy technician_working_hours_delete_managers on public.technician_working_hours
for delete to authenticated
using (private.is_profile_active() and (
  private.has_role((select auth.uid()), 'admin'::public.app_role)
  or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
));\n