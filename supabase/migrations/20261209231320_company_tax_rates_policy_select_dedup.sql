
drop policy if exists company_tax_rates_staff_read on public.company_tax_rates;
create policy company_tax_rates_staff_read on public.company_tax_rates
for select to authenticated
using (
  is_active
  and public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'secretaire'::public.app_role)
  and not public.has_role((select auth.uid()), 'admin'::public.app_role)
);
comment on policy company_tax_rates_staff_read on public.company_tax_rates is
  'Active secretaries may read active tax rates; administrators use the admin policy, avoiding overlapping permissive SELECT policies.';
