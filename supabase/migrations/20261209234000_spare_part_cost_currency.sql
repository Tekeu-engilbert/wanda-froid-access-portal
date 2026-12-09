-- Make spare-part costs portable across independent company installations.
-- Existing values are labelled with the currently configured company currency; no conversion is performed.
begin;

alter table public.spare_parts
  add column if not exists currency text not null default '';

update public.spare_parts as parts
set currency = settings.currency
from public.company_settings as settings
where settings.id = 1
  and nullif(btrim(settings.currency), '') is not null
  and parts.currency = '';

do $block$
begin
  if exists (select 1 from public.spare_parts where nullif(btrim(currency), '') is null) then
    raise exception 'Configurez la devise de l’entreprise avant de migrer les coûts du catalogue de pièces.';
  end if;
end;
$block$;

alter table public.intervention_part_usages
  add column if not exists currency text not null default '';

update public.intervention_part_usages as usages
set currency = parts.currency
from public.spare_parts as parts
where parts.id = usages.spare_part_id
  and usages.currency = '';

do $block$
begin
  if exists (select 1 from public.intervention_part_usages where nullif(btrim(currency), '') is null) then
    raise exception 'Impossible d’associer une devise fiable à toutes les consommations de pièces.';
  end if;
end;
$block$;

create or replace function private.set_spare_part_currency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if nullif(btrim(new.currency), '') is null then
      select nullif(btrim(settings.currency), '')
        into new.currency
      from public.company_settings as settings
      where settings.id = 1;
    end if;
  elsif nullif(btrim(new.currency), '') is null then
    new.currency := old.currency;
  end if;

  if new.currency !~ '^[A-Z]{3}$' then
    raise exception 'Configurez une devise ISO 4217 valide avant d’enregistrer le coût de cette pièce.';
  end if;
  return new;
end;
$function$;

revoke all on function private.set_spare_part_currency() from public, anon, authenticated, service_role;
drop trigger if exists spare_part_currency_snapshot on public.spare_parts;
create trigger spare_part_currency_snapshot
before insert or update on public.spare_parts
for each row execute function private.set_spare_part_currency();

create or replace function private.set_intervention_part_usage_currency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_currency text;
begin
  select parts.currency into v_currency
  from public.spare_parts as parts
  where parts.id = new.spare_part_id;

  if v_currency is null or v_currency !~ '^[A-Z]{3}$' then
    raise exception 'La devise du coût de la pièce doit être configurée avant sa consommation.';
  end if;

  if tg_op = 'INSERT' then
    new.currency := v_currency;
  else
    new.currency := old.currency;
  end if;
  return new;
end;
$function$;

revoke all on function private.set_intervention_part_usage_currency() from public, anon, authenticated, service_role;
drop trigger if exists intervention_part_usage_currency_snapshot on public.intervention_part_usages;
create trigger intervention_part_usage_currency_snapshot
before insert or update on public.intervention_part_usages
for each row execute function private.set_intervention_part_usage_currency();

comment on column public.spare_parts.currency is
  'ISO 4217 currency for the catalogue unit cost; changing company currency never converts this amount.';
comment on column public.intervention_part_usages.currency is
  'Immutable ISO 4217 currency snapshot of the consumed spare-part cost.';

commit;
