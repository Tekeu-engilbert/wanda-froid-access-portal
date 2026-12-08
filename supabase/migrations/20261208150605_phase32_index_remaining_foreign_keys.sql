CREATE INDEX IF NOT EXISTS client_service_requests_assigned_to_idx
  ON public.client_service_requests (assigned_to)
  WHERE assigned_to IS NOT NULL;

CREATE INDEX IF NOT EXISTS service_catalog_created_by_idx
  ON public.service_catalog (created_by)
  WHERE created_by IS NOT NULL;
