-- Phase 24: expose scheduling availability to employees without absence details.
drop policy if exists technician_absences_read_staff on public.technician_absences;
create policy technician_absences_read_staff
on public.technician_absences
for select
to authenticated
using (
  private.is_profile_active()
  and (
    technician_id = (select auth.uid())
    or private.has_role((select auth.uid()), 'admin'::public.app_role)
    or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

create or replace view public.technician_absence_availability
with (security_barrier = true, security_invoker = false)
as
select
  a.id,
  a.technician_id,
  a.starts_at,
  a.ends_at
from public.technician_absences a
where private.is_profile_active()
  and private.has_role((select auth.uid()), 'employe'::public.app_role);

revoke all on public.technician_absence_availability from public, anon;
grant select on public.technician_absence_availability to authenticated;
