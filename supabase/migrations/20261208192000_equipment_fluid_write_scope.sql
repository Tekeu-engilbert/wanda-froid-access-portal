-- WANDA FROID: les écritures du référentiel des fluides sont réservées au bureau.
-- Les techniciens conservent la lecture des données des équipements qui leur sont affectés,
-- mais ne peuvent pas contourner l'interface pour modifier le fluide d'un autre équipement.
begin;

drop policy if exists equipment_fluids_insert_staff on public.equipment_fluids;
create policy equipment_fluids_insert_office on public.equipment_fluids
for insert to authenticated
with check (
  (select private.is_profile_active())
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists equipment_fluids_update_staff on public.equipment_fluids;
create policy equipment_fluids_update_office on public.equipment_fluids
for update to authenticated
using (
  (select private.is_profile_active())
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select private.is_profile_active())
  and (
    (select private.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

commit;