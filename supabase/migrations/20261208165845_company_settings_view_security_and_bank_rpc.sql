-- Remplace la vue à privilèges du propriétaire par une vue respectant les droits de l'appelant.
create or replace view public.company_document_profile
with (security_invoker = true)
as
select
  company_name, country, activity_code, siren, siret, vat_number,
  registered_address, postal_code, city, legal_form, share_capital,
  registration_details, contact_phone, contact_email, website, legal_mentions,
  timezone, currency, fiscal_information_confirmed, tax_regime, vat_status, payment_terms
from public.company_settings
where id = 1 and public.is_profile_active();

revoke all on public.company_document_profile from anon, public;
grant select on public.company_document_profile to authenticated;

-- Le personnel actif admin/secrétaire peut lire uniquement les colonnes exposées par la vue.
drop policy if exists company_settings_admin_select on public.company_settings;
drop policy if exists company_settings_staff_select on public.company_settings;
create policy company_settings_staff_select on public.company_settings
for select to authenticated
using (
  public.is_profile_active((select auth.uid())) and
  (
    public.has_role((select auth.uid()), 'admin'::public.app_role) or
    public.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

-- Retire la lecture globale, notamment des coordonnées bancaires, puis accorde
-- uniquement les colonnes non sensibles nécessaires à la vue et à l'écran admin.
revoke select on public.company_settings from authenticated;
grant select (
  id, company_name, country, activity_code, siren, siret, vat_number,
  registered_address, postal_code, city, legal_form, share_capital,
  registration_details, tax_regime, vat_status, vat_rate_default,
  contact_phone, contact_email, website, payment_terms, legal_mentions,
  timezone, currency, profile_completed, fiscal_information_confirmed,
  updated_by, created_at, updated_at
) on public.company_settings to authenticated;

-- Lecture des coordonnées bancaires réservée à une RPC contrôlée admin.
create or replace function private.read_company_bank_details()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not public.is_profile_active(auth.uid())
     or not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Accès réservé aux administrateurs actifs.';
  end if;

  return (
    select jsonb_build_object(
      'bank_name', bank_name,
      'iban', iban,
      'bic', bic
    )
    from public.company_settings
    where id = 1
  );
end;
$function$;

revoke all on function private.read_company_bank_details() from public, anon, authenticated;
grant execute on function private.read_company_bank_details() to authenticated;

create or replace function public.get_company_bank_details()
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.read_company_bank_details();
$function$;

revoke all on function public.get_company_bank_details() from public, anon;
grant execute on function public.get_company_bank_details() to authenticated;
