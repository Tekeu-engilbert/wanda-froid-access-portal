-- Expose only the deployment timezone to active authenticated users.
-- company_settings itself remains administrator-only under RLS.
create or replace function public.get_company_timezone()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(settings.timezone), ''), 'UTC')
  from public.company_settings as settings
  where settings.id = 1
    and auth.uid() is not null
    and public.is_profile_active()
  limit 1;
$$;

revoke all on function public.get_company_timezone() from public, anon;
grant execute on function public.get_company_timezone() to authenticated;

comment on function public.get_company_timezone() is
  'Returns only the configured company timezone to active authenticated users; does not expose other company settings.';
