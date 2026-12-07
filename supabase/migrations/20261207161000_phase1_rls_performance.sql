-- WANDA FROID — Phase 1 : optimiser les politiques RLS et index FK
begin;

-- Les index couvrent les clés étrangères utilisées dans les relations métier.
create index if not exists clients_created_by_idx on public.clients(created_by);
create index if not exists equipments_site_client_idx on public.equipments(site_id, client_id);

-- Les expressions auth sont évaluées une seule fois par requête.
drop policy if exists clients_read_staff_or_own on public.clients;
create policy clients_read_staff_or_own on public.clients
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.actif is true and p.client_id = clients.id
    )
  )
);

drop policy if exists clients_insert_staff on public.clients;
create policy clients_insert_staff on public.clients
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

drop policy if exists clients_update_staff on public.clients;
create policy clients_update_staff on public.clients
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

drop policy if exists client_sites_read_staff_or_own on public.client_sites;
drop policy if exists client_sites_write_staff on public.client_sites;
create policy client_sites_read_staff_or_own on public.client_sites
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.actif is true and p.client_id = client_sites.client_id
    )
  )
);
create policy client_sites_insert_staff on public.client_sites
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);
create policy client_sites_update_staff on public.client_sites
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

drop policy if exists equipments_read_staff_or_own on public.equipments;
drop policy if exists equipments_write_staff on public.equipments;
create policy equipments_read_staff_or_own on public.equipments
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.actif is true and p.client_id = equipments.client_id
    )
  )
);
create policy equipments_insert_staff on public.equipments
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);
create policy equipments_update_staff on public.equipments
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

drop policy if exists equipment_fluids_read_staff_or_own on public.equipment_fluids;
drop policy if exists equipment_fluids_write_staff on public.equipment_fluids;
create policy equipment_fluids_read_staff_or_own on public.equipment_fluids
for select to authenticated
using (
  (select public.is_profile_active())
  and exists (select 1 from public.equipments e where e.id = equipment_fluids.equipment_id)
);
create policy equipment_fluids_insert_staff on public.equipment_fluids
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);
create policy equipment_fluids_update_staff on public.equipment_fluids
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

commit;
