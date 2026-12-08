create or replace function private.generate_contract_visits(p_contract_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contract public.contracts%rowtype;
  v_step integer;
  v_inserted integer := 0;
begin
  if auth.uid() is null
     or not public.is_profile_active(auth.uid())
     or not (
       public.has_role(auth.uid(),'admin'::public.app_role)
       or public.has_role(auth.uid(),'secretaire'::public.app_role)
     ) then
    raise exception 'La génération du calendrier est réservée à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  select * into v_contract
  from public.contracts
  where id = p_contract_id
  for update;

  if not found then
    raise exception 'Contrat introuvable.' using errcode = 'P0002';
  end if;

  if v_contract.status <> 'actif' then
    raise exception 'Le contrat doit être activé avant la génération de ses visites.'
      using errcode = '23514';
  end if;

  v_step := case v_contract.frequency
    when 'mensuelle' then 1
    when 'trimestrielle' then 3
    when 'semestrielle' then 6
    when 'annuelle' then 12
    else null
  end;

  if v_step is null then
    raise exception 'La fréquence du contrat est invalide.' using errcode = '22023';
  end if;

  if v_contract.end_date < v_contract.start_date then
    raise exception 'La période du contrat est invalide.' using errcode = '22023';
  end if;

  insert into public.contract_visits(contract_id,client_id,scheduled_date,created_by)
  select v_contract.id,v_contract.client_id,
    (v_contract.start_date + make_interval(months => series.n * v_step))::date,
    auth.uid()
  from generate_series(0,239) as series(n)
  where (v_contract.start_date + make_interval(months => series.n * v_step))::date <= v_contract.end_date
  on conflict (contract_id,scheduled_date) do nothing;

  get diagnostics v_inserted = row_count;

  insert into public.audit_log(actor_id,action,table_name,record_id,details)
  values(auth.uid(),'contract_visit_calendar_generated','contracts',v_contract.id::text,
    jsonb_build_object('reference',v_contract.reference,'frequency',v_contract.frequency,
      'start_date',v_contract.start_date,'end_date',v_contract.end_date,'inserted_visits',v_inserted));

  return v_inserted;
end;
$$;

revoke all on function private.generate_contract_visits(uuid) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.generate_contract_visits(uuid) to authenticated;

create or replace function public.generate_contract_visits(p_contract_id uuid)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.generate_contract_visits(p_contract_id);
$$;

revoke all on function public.generate_contract_visits(uuid) from public,anon;
grant execute on function public.generate_contract_visits(uuid) to authenticated;

revoke insert on table public.contract_visits from authenticated;
