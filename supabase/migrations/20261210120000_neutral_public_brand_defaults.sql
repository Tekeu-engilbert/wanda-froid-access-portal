-- Neutral public brand defaults for a fresh independent company installation.
-- Existing configured company values are intentionally not updated.
alter table public.company_settings
  alter column brand_primary set default '#174A6E',
  alter column brand_accent set default '#20A4A8',
  alter column brand_background set default '#F1F6F8';

drop function if exists public.get_public_company_profile();

create function public.get_public_company_profile()
returns table (
  company_name text,
  country text,
  activity_code text,
  siren text,
  siret text,
  vat_number text,
  legal_form text,
  registration_details text,
  legal_mentions text,
  contact_phone text,
  contact_email text,
  website text,
  registered_address text,
  postal_code text,
  city text,
  public_tagline text,
  public_description text,
  public_logo_url text,
  brand_primary text,
  brand_accent text,
  brand_background text,
  country_code text,
  registration_number_label text,
  registration_number text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    coalesce(cs.company_name, ''),
    coalesce(cs.country, ''),
    coalesce(cs.activity_code, ''),
    coalesce(cs.siren, ''),
    coalesce(cs.siret, ''),
    coalesce(cs.vat_number, ''),
    coalesce(cs.legal_form, ''),
    coalesce(cs.registration_details, ''),
    coalesce(cs.legal_mentions, ''),
    coalesce(cs.contact_phone, ''),
    coalesce(cs.contact_email, ''),
    coalesce(cs.website, ''),
    coalesce(cs.registered_address, ''),
    coalesce(cs.postal_code, ''),
    coalesce(cs.city, ''),
    coalesce(cs.public_tagline, ''),
    coalesce(cs.public_description, ''),
    coalesce(cs.public_logo_url, ''),
    coalesce(cs.brand_primary, '#174A6E'),
    coalesce(cs.brand_accent, '#20A4A8'),
    coalesce(cs.brand_background, '#F1F6F8'),
    coalesce(cs.country_code, ''),
    coalesce(cs.registration_number_label, ''),
    coalesce(cs.registration_number, '')
  from public.company_settings as cs
  where cs.id = 1
  limit 1;
$function$;

revoke all on function public.get_public_company_profile() from public, anon, authenticated;
grant execute on function public.get_public_company_profile() to anon, authenticated;
comment on function public.get_public_company_profile() is
  'Returns only the company legal/contact/branding fields intended for public display. Never returns bank coordinates, internal tax settings, tax-rate catalogue, or audit data.';
