-- Restrict refrigerant history to staff and the equipment owner's client account.
DROP POLICY IF EXISTS equipment_fluids_read_staff_or_own ON public.equipment_fluids;
CREATE POLICY equipment_fluids_read_staff_or_own
ON public.equipment_fluids
FOR SELECT
USING (
  (SELECT private.is_profile_active())
  AND EXISTS (
    SELECT 1
    FROM public.equipments AS e
    WHERE e.id = equipment_fluids.equipment_id
      AND (
        (SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role))
        OR (SELECT private.has_role((SELECT auth.uid()), 'secretaire'::public.app_role))
        OR (SELECT private.has_role((SELECT auth.uid()), 'technicien'::public.app_role))
        OR (SELECT private.has_role((SELECT auth.uid()), 'employe'::public.app_role))
        OR EXISTS (
          SELECT 1
          FROM public.profiles AS p
          WHERE p.id = (SELECT auth.uid())
            AND p.actif IS TRUE
            AND p.client_id = e.client_id
        )
      )
  )
);
