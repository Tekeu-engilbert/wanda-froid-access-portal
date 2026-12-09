
drop policy if exists company_tax_rates_admin_write on public.company_tax_rates;
drop policy if exists company_tax_rates_staff_read on public.company_tax_rates;

create policy company_tax_rates_staff_read on public.company_tax_rates
for select to authenticated
using (
  public.is_profile_active((select auth.uid()))
  and (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or (
      is_active
      and public.has_role((select auth.uid()), 'secretaire'::public.app_role)
    )
  )
);

create policy company_tax_rates_admin_insert on public.company_tax_rates
for insert to authenticated
with check (
  public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy company_tax_rates_admin_update on public.company_tax_rates
for update to authenticated
using (
  public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
)
with check (
  public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy company_tax_rates_admin_delete on public.company_tax_rates
for delete to authenticated
using (
  public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
);
