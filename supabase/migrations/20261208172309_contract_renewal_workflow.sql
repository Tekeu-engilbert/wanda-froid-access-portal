alter table public.contracts
  add column if not exists renewed_from_contract_id uuid
  references public.contracts(id) on delete restrict;

create unique index if not exists contracts_one_renewal_per_source_idx
  on public.contracts(renewed_from_contract_id)
  where renewed_from_contract_id is not null;

-- The renewal link is only assigned by the controlled RPC.
revoke insert on table public.contracts from authenticated;
grant insert (client_id,start_date,end_date,frequency,annual_amount,description,service_scope,created_by)
  on table public.contracts to authenticated;

create or replace function private.renew_contract(
  p_source_contract_id uuid,
  p_new_start_date date,
  p_new_end_date date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.contracts%rowtype;
  v_new_contract_id uuid;
begin
  if auth.uid() is null
     or not public.is_profile_active(auth.uid())
     or not (public.has_role(auth.uid(),'admin'::public.app_role)
       or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Le renouvellement est réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  if p_new_start_date is null or p_new_end_date is null
     or p_new_end_date <= p_new_start_date then
    raise exception 'La nouvelle période doit comporter deux dates valides et une fin postérieure au début.'
      using errcode = '22023';
  end if;

  select * into v_source
  from public.contracts
  where id = p_source_contract_id
  for update;

  if not found then
    raise exception 'Contrat d’origine introuvable.' using errcode = 'P0002';
  end if;

  if v_source.status not in ('actif','suspendu','termine') then
    raise exception 'Seuls les contrats actifs, suspendus ou terminés peuvent être renouvelés.'
      using errcode = '23514';
  end if;

  if exists (
    select 1 from public.contracts
    where renewed_from_contract_id = p_source_contract_id
  ) then
    raise exception 'Un renouvellement existe déjà pour ce contrat.'
      using errcode = '23505';
  end if;

  insert into public.contracts(
    client_id,start_date,end_date,frequency,annual_amount,currency,
    status,description,service_scope,internal_notes,created_by,renewed_from_contract_id
  )
  values(
    v_source.client_id,p_new_start_date,p_new_end_date,v_source.frequency,
    v_source.annual_amount,v_source.currency,'brouillon',
    v_source.description,v_source.service_scope,v_source.internal_notes,
    auth.uid(),p_source_contract_id
  )
  returning id into v_new_contract_id;

  insert into public.contract_equipment(contract_id,client_id,equipment_id)
  select v_new_contract_id, ce.client_id, ce.equipment_id
  from public.contract_equipment ce
  where ce.contract_id = p_source_contract_id;

  insert into public.audit_log(actor_id,action,table_name,record_id,details)
  values(
    auth.uid(),'contract_renewal_draft_created','contracts',v_new_contract_id::text,
    jsonb_build_object(
      'source_contract_id',p_source_contract_id,
      'source_reference',v_source.reference,
      'new_start_date',p_new_start_date,
      'new_end_date',p_new_end_date,
      'status','brouillon'
    )
  );

  return v_new_contract_id;
end;
$$;

revoke all on function private.renew_contract(uuid,date,date) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.renew_contract(uuid,date,date) to authenticated;

create or replace function public.renew_contract(
  p_source_contract_id uuid,
  p_new_start_date date,
  p_new_end_date date
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.renew_contract(p_source_contract_id,p_new_start_date,p_new_end_date);
$$;
revoke all on function public.renew_contract(uuid,date,date) from public,anon;
grant execute on function public.renew_contract(uuid,date,date) to authenticated;
