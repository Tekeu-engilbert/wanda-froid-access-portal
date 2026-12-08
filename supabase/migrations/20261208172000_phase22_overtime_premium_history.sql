begin;

create table if not exists public.technician_overtime_premium_history (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references public.profiles(id) on delete restrict,
  premium_percent numeric(7,3) not null check (premium_percent >= 0 and premium_percent <= 500),
  effective_from date not null,
  effective_to date,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  constraint technician_overtime_premium_period_check
    check (effective_to is null or effective_to >= effective_from),
  constraint technician_overtime_premium_date_unique
    unique (technician_id, effective_from)
);

create index if not exists technician_overtime_premium_lookup_idx
  on public.technician_overtime_premium_history(technician_id, effective_from desc);

alter table public.technician_overtime_premium_history enable row level security;
revoke all on public.technician_overtime_premium_history from anon, authenticated;
grant select, insert on public.technician_overtime_premium_history to authenticated;

drop policy if exists technician_overtime_premium_office_read on public.technician_overtime_premium_history;
create policy technician_overtime_premium_office_read
  on public.technician_overtime_premium_history for select to authenticated
  using (
    public.is_profile_active()
    and (
      public.has_role(auth.uid(),'admin'::public.app_role)
      or public.has_role(auth.uid(),'secretaire'::public.app_role)
    )
  );

drop policy if exists technician_overtime_premium_office_insert on public.technician_overtime_premium_history;
create policy technician_overtime_premium_office_insert
  on public.technician_overtime_premium_history for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_profile_active()
    and (
      public.has_role(auth.uid(),'admin'::public.app_role)
      or public.has_role(auth.uid(),'secretaire'::public.app_role)
    )
  );

create or replace function private.close_previous_overtime_premium_period()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_latest_date date;
begin
  if auth.uid() is null
     or not public.is_profile_active()
     or not (
       public.has_role(auth.uid(),'admin'::public.app_role)
       or public.has_role(auth.uid(),'secretaire'::public.app_role)
     ) then
    raise exception 'Accès refusé.';
  end if;

  if new.effective_from < (now() at time zone 'Europe/Paris')::date then
    raise exception 'La date d’application ne peut pas être antérieure à aujourd’hui.';
  end if;

  select max(effective_from)
    into v_latest_date
    from public.technician_overtime_premium_history
   where technician_id = new.technician_id;

  if v_latest_date is not null and new.effective_from <= v_latest_date then
    raise exception 'La nouvelle date doit être postérieure au dernier tarif enregistré.';
  end if;

  update public.technician_overtime_premium_history
     set effective_to = new.effective_from - 1
   where technician_id = new.technician_id
     and effective_to is null;

  return new;
end;
$$;

revoke all on function private.close_previous_overtime_premium_period() from public, anon, authenticated;

drop trigger if exists technician_overtime_premium_period on public.technician_overtime_premium_history;
create trigger technician_overtime_premium_period
before insert on public.technician_overtime_premium_history
for each row execute function private.close_previous_overtime_premium_period();

commit;