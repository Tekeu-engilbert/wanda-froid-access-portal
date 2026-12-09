-- Country-neutral company tax configuration.
-- No statutory rates are seeded: an administrator must verify and configure them.
alter table public.company_settings alter column currency set default '';

-- Only neutral, untouched installation rows are changed. Existing company data is preserved.
update public.company_settings
set currency = ''
where id = 1
  and nullif(btrim(company_name), '') is null
  and nullif(btrim(country), '') is null
  and currency = 'EUR';

alter table public.company_settings
  add column if not exists country_code text,
  add column if not exists registration_number_label text not null default '',
  add column if not exists registration_number text not null default '';

alter table public.company_settings
  add constraint company_settings_country_code_format
  check (country_code is null or country_code ~ '^[A-Z]{2}$')
  not valid;

alter table public.company_settings
  validate constraint company_settings_country_code_format;

grant select (
  country_code, registration_number_label, registration_number
) on public.company_settings to authenticated;

create or replace view public.company_document_profile
with (security_invoker = true)
as
select
  company_name, country, activity_code, siren, siret, vat_number,
  registered_address, postal_code, city, legal_form, share_capital,
  registration_details, contact_phone, contact_email, website, legal_mentions,
  timezone, currency, fiscal_information_confirmed, tax_regime, vat_status, payment_terms,
  country_code, registration_number_label, registration_number
from public.company_settings
where id = 1 and public.is_profile_active();

revoke all on public.company_document_profile from anon, public;
grant select on public.company_document_profile to authenticated;

create table if not exists public.company_tax_rates (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(btrim(label)) between 1 and 100),
  tax_type text not null default 'Taxe sur vente' check (length(btrim(tax_type)) between 1 and 40),
  tax_code text,
  rate numeric(5,2) not null check (rate >= 0 and rate <= 100),
  is_default boolean not null default false,
  is_active boolean not null default true,
  valid_from date,
  valid_until date,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (valid_until is null or valid_from is null or valid_until >= valid_from)
);

create unique index if not exists company_tax_rates_single_default
  on public.company_tax_rates (is_default)
  where is_default and is_active;

create index if not exists company_tax_rates_active_order
  on public.company_tax_rates (is_active, rate, label);

-- Preserve a rate only when an administrator had already configured the legacy default.
insert into public.company_tax_rates (label, tax_type, rate, is_default, is_active)
select 'Taux par défaut précédemment configuré', 'TVA', settings.vat_rate_default, true, true
from public.company_settings as settings
where settings.id = 1
  and settings.vat_rate_default is not null
  and not exists (select 1 from public.company_tax_rates where is_default and is_active)
on conflict do nothing;

alter table public.company_tax_rates enable row level security;
revoke all on public.company_tax_rates from anon, public;
grant select, insert, update, delete on public.company_tax_rates to authenticated;

drop policy if exists company_tax_rates_staff_read on public.company_tax_rates;
create policy company_tax_rates_staff_read on public.company_tax_rates
for select to authenticated
using (
  is_active
  and public.is_profile_active((select auth.uid()))
  and (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or public.has_role((select auth.uid()), 'secretaire'::public.app_role)
  )
);

drop policy if exists company_tax_rates_admin_write on public.company_tax_rates;
create policy company_tax_rates_admin_write on public.company_tax_rates
for all to authenticated
using (
  public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
)
with check (
  public.is_profile_active((select auth.uid()))
  and public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create or replace function private.set_company_tax_rate_metadata()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$function$;

revoke all on function private.set_company_tax_rate_metadata() from public, anon, authenticated;

drop trigger if exists company_tax_rates_metadata on public.company_tax_rates;
create trigger company_tax_rates_metadata
before insert or update on public.company_tax_rates
for each row execute function private.set_company_tax_rate_metadata();

create or replace function private.audit_company_tax_rate_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row public.company_tax_rates%rowtype;
begin
  if tg_op = 'DELETE' then
    v_row := old;
  else
    v_row := new;
  end if;
  insert into public.audit_log(actor_id, action, table_name, record_id, details)
  values (
    auth.uid(),
    tg_op,
    'company_tax_rates',
    v_row.id::text,
    jsonb_build_object(
      'label', v_row.label,
      'tax_type', v_row.tax_type,
      'rate', v_row.rate,
      'is_default', v_row.is_default,
      'is_active', v_row.is_active
    )
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.audit_company_tax_rate_change() from public, anon, authenticated;

drop trigger if exists company_tax_rates_audit on public.company_tax_rates;
create trigger company_tax_rates_audit
after insert or update or delete on public.company_tax_rates
for each row execute function private.audit_company_tax_rate_change();

comment on table public.company_tax_rates is
  'Tax rates explicitly configured and verified by the company administrator. No country rates are assumed or seeded.';

-- Extend the public legal profile with explicitly configured generic registration identifiers.
-- Drop/recreate is required because PostgreSQL cannot change a TABLE-returning function's row type with CREATE OR REPLACE.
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
    coalesce(cs.brand_primary, '#0B2545'),
    coalesce(cs.brand_accent, '#38C6E8'),
    coalesce(cs.brand_background, '#EAF4FB'),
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
  'Returns the company legal/contact/branding fields intended for public site and legal notices. Never returns bank coordinates, internal tax settings, tax-rate catalogue, or audit data.';
