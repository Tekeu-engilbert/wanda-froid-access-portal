begin;
create table if not exists public.technician_cost_rates (
 technician_id uuid primary key references public.profiles(id) on delete restrict,
 hourly_cost_ht numeric(12,2) not null check(hourly_cost_ht>=0),
 currency text not null default 'EUR' check(currency='EUR'),
 updated_by uuid not null default auth.uid() references auth.users(id),
 updated_at timestamptz not null default now()
);
create table if not exists public.intervention_operational_costs (
 intervention_id uuid primary key references public.interventions(id) on delete cascade,
 travel_minutes integer not null default 0 check(travel_minutes between 0 and 100000),
 travel_cost_ht numeric(12,2) not null default 0 check(travel_cost_ht>=0),
 other_cost_ht numeric(12,2) not null default 0 check(other_cost_ht>=0),
 note text check(note is null or length(btrim(note))<=1000),
 updated_by uuid not null default auth.uid() references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.technician_cost_rates enable row level security;
alter table public.intervention_operational_costs enable row level security;
revoke all on public.technician_cost_rates from anon, authenticated;
revoke all on public.intervention_operational_costs from anon, authenticated;
grant select,insert,update on public.technician_cost_rates to authenticated;
grant select,insert,update on public.intervention_operational_costs to authenticated;
drop policy if exists technician_cost_rates_office on public.technician_cost_rates;
create policy technician_cost_rates_office on public.technician_cost_rates for all to authenticated
using (public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)))
with check (public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) and updated_by=auth.uid());
drop policy if exists intervention_operational_costs_office on public.intervention_operational_costs;
create policy intervention_operational_costs_office on public.intervention_operational_costs for all to authenticated
using (public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)))
with check (public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) and updated_by=auth.uid());
create index if not exists technician_cost_rates_updated_idx on public.technician_cost_rates(updated_at desc);
create index if not exists intervention_operational_costs_updated_idx on public.intervention_operational_costs(updated_at desc);
commit;