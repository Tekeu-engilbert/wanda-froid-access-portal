create or replace function public.set_company_tax_rate_default(p_tax_rate_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not public.is_profile_active(auth.uid())
     or not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Accès réservé aux administrateurs actifs.'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.company_tax_rates
    where id = p_tax_rate_id and is_active
  ) then
    raise exception 'Le taux demandé est introuvable ou inactif.'
      using errcode = 'P0002';
  end if;

  update public.company_tax_rates
  set is_default = false
  where is_default;

  update public.company_tax_rates
  set is_default = true
  where id = p_tax_rate_id and is_active;
end;
$function$;

revoke all on function public.set_company_tax_rate_default(uuid) from public, anon;
grant execute on function public.set_company_tax_rate_default(uuid) to authenticated;

comment on function public.set_company_tax_rate_default(uuid) is
  'Atomically assigns the one active default company tax rate; admin-only.';
