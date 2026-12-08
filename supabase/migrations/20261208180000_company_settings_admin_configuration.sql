-- WANDA FROID — paramètres généraux de l’entreprise
-- Configuration modifiable uniquement par un administrateur actif.
-- Les coordonnées bancaires ne sont jamais recopiées dans le journal d’audit.

create table if not exists public.company_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'WANDA FROID',
  country text not null default 'France',
  activity_code text not null default '43.22B',
  siren text not null default '130953920',
  siret text not null default '13095392000019',
  vat_number text not null default 'FR35130953920',
  registered_address text,
  postal_code text,
  city text,
  legal_form text,
  share_capital text,
  registration_details text,
  tax_regime text,
  vat_status text not null default 'a_confirmer' check (vat_status in ('a_confirmer','assujetti','franchise','exonere','autre')),
  vat_rate_default numeric(5,2),
  contact_phone text,
  contact_email text,
  website text,
  bank_name text,
  iban text,
  bic text,
  payment_terms text,
  legal_mentions text,
  timezone text not null default 'Europe/Paris',
  currency text not null default 'EUR',
  profile_completed boolean not null default false,
  fiscal_information_confirmed boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.company_settings enable row level security;
revoke all on public.company_settings from anon, authenticated;
grant select, insert, update on public.company_settings to authenticated;

drop policy if exists company_settings_admin_select on public.company_settings;
create policy company_settings_admin_select on public.company_settings
for select to authenticated
using (public.is_profile_active() and public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists company_settings_admin_insert on public.company_settings;
create policy company_settings_admin_insert on public.company_settings
for insert to authenticated
with check (public.is_profile_active() and public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists company_settings_admin_update on public.company_settings;
create policy company_settings_admin_update on public.company_settings
for update to authenticated
using (public.is_profile_active() and public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.is_profile_active() and public.has_role((select auth.uid()), 'admin'::public.app_role));

insert into public.company_settings (id)
values (1)
on conflict (id) do nothing;

create or replace function private.set_company_settings_metadata()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$function$;

revoke all on function private.set_company_settings_metadata() from public, anon, authenticated;

drop trigger if exists company_settings_metadata on public.company_settings;
create trigger company_settings_metadata
before insert or update on public.company_settings
for each row execute function private.set_company_settings_metadata();

create or replace function private.audit_company_settings_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_changed text[];
begin
  select coalesce(array_agg(key order by key), array[]::text[])
  into v_changed
  from jsonb_object_keys(to_jsonb(new)) as keys(key)
  where key not in ('iban','bic','bank_name','updated_at','updated_by')
    and to_jsonb(old) -> key is distinct from to_jsonb(new) -> key;

  if tg_op = 'INSERT' then
    v_changed := array['initialisation'];
  end if;

  if cardinality(v_changed) > 0 then
    insert into public.audit_log(actor_id, action, table_name, record_id, details)
    values (
      auth.uid(),
      tg_op,
      'company_settings',
      '1',
      jsonb_build_object(
        'changed_fields', to_jsonb(v_changed),
        'sensitive_bank_details_changed',
          (to_jsonb(old) -> 'iban' is distinct from to_jsonb(new) -> 'iban'
           or to_jsonb(old) -> 'bic' is distinct from to_jsonb(new) -> 'bic'
           or to_jsonb(old) -> 'bank_name' is distinct from to_jsonb(new) -> 'bank_name')
      )
    );
  end if;
  return new;
end;
$function$;

revoke all on function private.audit_company_settings_change() from public, anon, authenticated;

drop trigger if exists company_settings_audit on public.company_settings;
create trigger company_settings_audit
after insert or update on public.company_settings
for each row execute function private.audit_company_settings_change();
