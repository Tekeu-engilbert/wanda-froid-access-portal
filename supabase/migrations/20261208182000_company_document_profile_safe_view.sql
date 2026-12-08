create or replace view public.company_document_profile
with (security_invoker = false)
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
