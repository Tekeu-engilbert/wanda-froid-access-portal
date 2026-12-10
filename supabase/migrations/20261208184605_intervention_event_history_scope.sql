begin;

-- The event journal contains internal operational metadata. Keep it out of the
-- employee and customer-facing surfaces; technicians can only read the events
-- of interventions currently assigned to them.
drop policy if exists intervention_events_read_staff on public.intervention_events;

create policy intervention_events_read_authorized_staff
on public.intervention_events
for select
to authenticated
using (
  (select public.is_profile_active())
  and exists (
    select 1
    from public.interventions i
    where i.id = intervention_events.intervention_id
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

comment on policy intervention_events_read_authorized_staff on public.intervention_events is
  'Historique interne réservé aux administrateurs, secrétaires et techniciens affectés; aucun accès client ou employé.';

commit;
