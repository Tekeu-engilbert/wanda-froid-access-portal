-- WANDA FROID — accès interne aux demandes publiques
-- À appliquer après 20261206100000_security_foundation.sql et 20261207140000_public_intake.sql.

begin;

drop policy if exists public_intake_requests_read_staff on public.public_intake_requests;
create policy public_intake_requests_read_staff
on public.public_intake_requests
for select
to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or public.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

drop policy if exists public_intake_requests_update_staff_status on public.public_intake_requests;
create policy public_intake_requests_update_staff_status
on public.public_intake_requests
for update
to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or public.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
)
with check (
  public.is_profile_active()
  and (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or public.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

-- Lecture des demandes et modification du seul statut.
-- Aucun droit de création ou de suppression n'est accordé aux comptes internes.
grant select on public.public_intake_requests to authenticated;
grant update (status) on public.public_intake_requests to authenticated;

commit;
