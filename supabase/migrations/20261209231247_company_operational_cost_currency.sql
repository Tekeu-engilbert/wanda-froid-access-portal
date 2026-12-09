-- Preserve the currency used when internal intervention costs are recorded.
alter table public.intervention_operational_costs
  add column if not exists currency text not null default '';

update public.intervention_operational_costs as costs
set currency = settings.currency
from public.company_settings as settings
where settings.id = 1
  and nullif(btrim(settings.currency), '') is not null
  and costs.currency = '';

do $block$
begin
  if exists (select 1 from public.intervention_operational_costs where nullif(btrim(currency), '') is null) then
    raise exception 'Configurez la devise de l’entreprise avant de migrer les coûts opérationnels existants.';
  end if;
end;
$block$;

create or replace function private.set_intervention_operational_cost_currency()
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

  if nullif(btrim(new.currency), '') is null then
    raise exception 'La devise de l’entreprise doit être configurée avant l’enregistrement des frais.';
  end if;
  return new;
end;
$function$;

revoke all on function private.set_intervention_operational_cost_currency() from public, anon, authenticated;

drop trigger if exists intervention_operational_cost_currency on public.intervention_operational_costs;
create trigger intervention_operational_cost_currency
before insert or update on public.intervention_operational_costs
for each row execute function private.set_intervention_operational_cost_currency();

comment on column public.intervention_operational_costs.currency is
  'Currency snapshot for internal travel and other direct costs; historical values are not converted when company currency changes.';
