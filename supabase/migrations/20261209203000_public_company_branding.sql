-- Public presentation settings for each independent company deployment.
-- Only explicitly public fields are exposed to anonymous visitors.
alter table public.company_settings
  add column if not exists public_tagline text not null default '',
  add column if not exists public_description text not null default '',
  add column if not exists public_logo_url text,
  add column if not exists brand_primary text not null default '#0B2545',
  add column if not exists brand_accent text not null default '#38C6E8',
  add column if not exists brand_background text not null default '#EAF4FB';

alter table public.company_settings
  drop constraint if exists company_settings_brand_colors_hex_check;
alter table public.company_settings
  add constraint company_settings_brand_colors_hex_check
  check (
    brand_primary ~ '^#[0-9A-Fa-f]{6}$'
    and brand_accent ~ '^#[0-9A-Fa-f]{6}$'
    and brand_background ~ '^#[0-9A-Fa-f]{6}$'
  );

alter table public.company_settings
  drop constraint if exists company_settings_public_logo_https_check;
alter table public.company_settings
  add constraint company_settings_public_logo_https_check
  check (public_logo_url is null or public_logo_url = '' or public_logo_url ~ '^https://');

create or replace function public.get_public_company_profile()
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
  brand_background text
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
    coalesce(cs.brand_primary, '#0B2545'),
    coalesce(cs.brand_accent, '#38C6E8'),
    coalesce(cs.brand_background, '#EAF4FB')
  from public.company_settings as cs
  where cs.id = 1
  limit 1;
$function$;

-- The function returns only public contact/branding fields. It never exposes
-- registration, tax, bank, audit, or internal configuration data.
revoke all on function public.get_public_company_profile() from public, anon, authenticated;
grant execute on function public.get_public_company_profile() to anon, authenticated;
