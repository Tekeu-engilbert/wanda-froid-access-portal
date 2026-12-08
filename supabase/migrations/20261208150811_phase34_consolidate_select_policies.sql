-- Consolidate equivalent SELECT policies without changing the access model.
DROP POLICY IF EXISTS client_service_requests_read_own ON public.client_service_requests;
DROP POLICY IF EXISTS client_service_requests_read_staff ON public.client_service_requests;

CREATE POLICY client_service_requests_read_access
ON public.client_service_requests
FOR SELECT TO authenticated
USING (
  (
    requester_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.actif IS TRUE
        AND p.client_id = client_service_requests.client_id
    )
  )
  OR (
    private.is_profile_active()
    AND (
      private.has_role((SELECT auth.uid()), 'admin'::app_role)
      OR private.has_role((SELECT auth.uid()), 'secretaire'::app_role)
    )
  )
);

-- One SELECT policy for published services and staff, with staff-only writes.
DROP POLICY IF EXISTS "Published services visible to authenticated users" ON public.service_catalog;
DROP POLICY IF EXISTS "Staff manage service catalog" ON public.service_catalog;

CREATE POLICY service_catalog_read_access
ON public.service_catalog
FOR SELECT TO authenticated
USING (
  private.is_profile_active()
  AND (
    is_published IS TRUE
    OR private.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR private.has_role((SELECT auth.uid()), 'secretaire'::app_role)
  )
);

CREATE POLICY service_catalog_staff_insert
ON public.service_catalog
FOR INSERT TO authenticated
WITH CHECK (
  private.is_profile_active()
  AND (
    private.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR private.has_role((SELECT auth.uid()), 'secretaire'::app_role)
  )
);

CREATE POLICY service_catalog_staff_update
ON public.service_catalog
FOR UPDATE TO authenticated
USING (
  private.is_profile_active()
  AND (
    private.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR private.has_role((SELECT auth.uid()), 'secretaire'::app_role)
  )
)
WITH CHECK (
  private.is_profile_active()
  AND (
    private.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR private.has_role((SELECT auth.uid()), 'secretaire'::app_role)
  )
);

CREATE POLICY service_catalog_staff_delete
ON public.service_catalog
FOR DELETE TO authenticated
USING (
  private.is_profile_active()
  AND (
    private.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR private.has_role((SELECT auth.uid()), 'secretaire'::app_role)
  )
);
