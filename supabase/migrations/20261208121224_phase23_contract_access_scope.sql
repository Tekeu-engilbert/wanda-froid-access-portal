-- Phase 23: restrict contract records and visits to authorized office staff,
-- the owning client, or the technician assigned to the linked intervention.
-- Technicians do not receive contract pricing, internal notes, or unrelated visits.

drop policy if exists contracts_staff_read on public.contracts;
create policy contracts_staff_read
on public.contracts
for select
to authenticated
using (
  (select public.is_profile_active((select auth.uid())))
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.actif is true
        and p.client_id = contracts.client_id
    )
  )
);

drop policy if exists contract_equipment_staff_read on public.contract_equipment;
create policy contract_equipment_staff_read
on public.contract_equipment
for select
to authenticated
using (
  (select public.is_profile_active((select auth.uid())))
  and exists (
    select 1
    from public.contracts c
    where c.id = contract_equipment.contract_id
      and c.client_id = contract_equipment.client_id
  )
);

drop policy if exists contract_visits_staff_read on public.contract_visits;
create policy contract_visits_staff_read
on public.contract_visits
for select
to authenticated
using (
  (select public.is_profile_active((select auth.uid())))
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.actif is true
        and p.client_id = contract_visits.client_id
    )
    or (
      (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      and exists (
        select 1
        from public.interventions i
        where i.id = contract_visits.intervention_id
          and i.client_id = contract_visits.client_id
          and i.assigned_technician_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists contract_visits_staff_update on public.contract_visits;
create policy contract_visits_staff_update
on public.contract_visits
for update
to authenticated
using (
  (select public.is_profile_active((select auth.uid())))
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select public.is_profile_active((select auth.uid())))
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);
