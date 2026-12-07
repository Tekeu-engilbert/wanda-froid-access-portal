-- Scope technician access to records linked to their assigned interventions.
-- Admin/secretary retain full management; employees remain read-only staff readers.

drop policy if exists clients_read_staff_or_own on public.clients;
create policy clients_read_staff_or_own
on public.clients for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.actif is true and p.client_id = clients.id
    )
    or (
      (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      and exists (
        select 1 from public.interventions i
        where i.client_id = clients.id
          and i.assigned_technician_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists client_sites_read_staff_or_own on public.client_sites;
create policy client_sites_read_staff_or_own
on public.client_sites for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.actif is true and p.client_id = client_sites.client_id
    )
    or (
      (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      and exists (
        select 1 from public.interventions i
        where i.site_id = client_sites.id
          and i.assigned_technician_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists equipments_read_staff_or_own on public.equipments;
create policy equipments_read_staff_or_own
on public.equipments for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.actif is true and p.client_id = equipments.client_id
    )
    or (
      (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      and exists (
        select 1 from public.interventions i
        where i.equipment_id = equipments.id
          and i.assigned_technician_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists clients_insert_staff on public.clients;
create policy clients_insert_staff
on public.clients for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists clients_update_staff on public.clients;
create policy clients_update_staff
on public.clients for update to authenticated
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

drop policy if exists client_sites_insert_staff on public.client_sites;
create policy client_sites_insert_staff
on public.client_sites for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists client_sites_update_staff on public.client_sites;
create policy client_sites_update_staff
on public.client_sites for update to authenticated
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

drop policy if exists equipments_insert_staff on public.equipments;
create policy equipments_insert_staff
on public.equipments for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists equipments_update_staff on public.equipments;
create policy equipments_update_staff
on public.equipments for update to authenticated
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
