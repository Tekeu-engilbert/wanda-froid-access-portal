-- Allow administrators and secretaries to maintain the equipment checklist library.
begin;
revoke all on public.intervention_checklist_templates from anon, authenticated;
grant select, insert, update, delete on public.intervention_checklist_templates to authenticated;
drop policy if exists intervention_checklist_templates_active_read on public.intervention_checklist_templates;
drop policy if exists intervention_checklist_templates_staff_read on public.intervention_checklist_templates;
drop policy if exists intervention_checklist_templates_manage on public.intervention_checklist_templates;
drop policy if exists intervention_checklist_templates_read on public.intervention_checklist_templates;
create policy intervention_checklist_templates_read
on public.intervention_checklist_templates for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (active and (
      (select public.has_role((select auth.uid()), 'employe'::public.app_role))
      or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
    ))
  )
);
create policy intervention_checklist_templates_manage
on public.intervention_checklist_templates for all to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);
commit;
