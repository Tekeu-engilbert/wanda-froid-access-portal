-- Remove accidental broad API grants from technician availability tables.
-- RLS remains enabled; authenticated CRUD is still filtered by the existing
-- active-profile and role/ownership policies.
REVOKE ALL PRIVILEGES ON TABLE public.technician_absences FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.technician_working_hours FROM anon;

REVOKE TRUNCATE, REFERENCES, TRIGGER
ON TABLE public.technician_absences, public.technician_working_hours
FROM authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.technician_absences, public.technician_working_hours
TO authenticated;
