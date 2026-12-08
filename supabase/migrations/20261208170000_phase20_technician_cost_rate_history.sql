begin;
alter table public.technician_cost_rates add column if not exists effective_from date not null default current_date;
create table if not exists public.technician_cost_rate_history (
 id uuid primary key default gen_random_uuid(),
 technician_id uuid not null references public.profiles(id) on delete restrict,
 hourly_cost_ht numeric(12,2) not null check(hourly_cost_ht>=0),
 currency text not null default 'EUR' check(currency='EUR'),
 effective_from date not null,
 effective_to date,
 recorded_by uuid references auth.users(id),
 recorded_at timestamptz not null default now(),
 constraint technician_cost_rate_history_period_check check(effective_to is null or effective_to>=effective_from)
);
create index if not exists technician_cost_rate_history_lookup_idx on public.technician_cost_rate_history(technician_id,effective_from desc);
alter table public.technician_cost_rate_history enable row level security;
revoke all on public.technician_cost_rate_history from anon,authenticated;
grant select on public.technician_cost_rate_history to authenticated;
drop policy if exists technician_cost_rate_history_office_read on public.technician_cost_rate_history;
create policy technician_cost_rate_history_office_read on public.technician_cost_rate_history for select to authenticated
using(public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)));
create or replace function private.record_technician_cost_rate_history()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_recorded_by uuid;
begin
 v_recorded_by:=coalesce(new.updated_by,auth.uid());
 if tg_op='INSERT' then
  insert into public.technician_cost_rate_history(technician_id,hourly_cost_ht,currency,effective_from,recorded_by)
  values(new.technician_id,new.hourly_cost_ht,new.currency,new.effective_from,v_recorded_by);
  return new;
 end if;
 if new.hourly_cost_ht is distinct from old.hourly_cost_ht or new.currency is distinct from old.currency or new.effective_from is distinct from old.effective_from then
  if new.effective_from<old.effective_from then raise exception 'La date d’application ne peut pas précéder la période tarifaire actuelle.'; end if;
  if new.effective_from=old.effective_from then
   update public.technician_cost_rate_history set hourly_cost_ht=new.hourly_cost_ht,currency=new.currency,recorded_by=v_recorded_by,recorded_at=now()
   where technician_id=old.technician_id and effective_from=old.effective_from;
  else
   update public.technician_cost_rate_history set effective_to=new.effective_from-1
   where technician_id=old.technician_id and effective_to is null and effective_from<new.effective_from;
   insert into public.technician_cost_rate_history(technician_id,hourly_cost_ht,currency,effective_from,recorded_by)
   values(new.technician_id,new.hourly_cost_ht,new.currency,new.effective_from,v_recorded_by);
  end if;
 end if;
 return new;
end; $$;
revoke all on function private.record_technician_cost_rate_history() from public,anon,authenticated;
drop trigger if exists technician_cost_rate_history_record on public.technician_cost_rates;
create trigger technician_cost_rate_history_record after insert or update of hourly_cost_ht,currency,effective_from on public.technician_cost_rates for each row execute function private.record_technician_cost_rate_history();
insert into public.technician_cost_rate_history(technician_id,hourly_cost_ht,currency,effective_from,recorded_by,recorded_at)
select r.technician_id,r.hourly_cost_ht,r.currency,r.effective_from,r.updated_by,r.updated_at from public.technician_cost_rates r
where not exists(select 1 from public.technician_cost_rate_history h where h.technician_id=r.technician_id and h.effective_from=r.effective_from);
commit;