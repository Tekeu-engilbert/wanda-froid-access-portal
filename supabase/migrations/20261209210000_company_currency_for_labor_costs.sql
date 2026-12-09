-- Allow each independent company installation to use its configured currency.
-- Existing historical rows retain their recorded currency (EUR); no amounts are converted.
alter table public.technician_cost_rates
  drop constraint if exists technician_cost_rates_currency_check;

alter table public.technician_cost_rate_history
  drop constraint if exists technician_cost_rate_history_currency_check;

comment on column public.technician_cost_rates.currency is
  'ISO 4217 currency code used for this technician hourly cost; existing rows retain their original currency.';
comment on column public.technician_cost_rate_history.currency is
  'ISO 4217 currency code recorded with this historical hourly cost; never reinterpret old amounts after a company currency change.';
