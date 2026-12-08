-- Contract lifecycle: controlled status transitions and immutable decision history.
create table if not exists public.contract_status_history (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete restrict,
  old_status text not null check (old_status in ('brouillon','actif','suspendu','termine','resilie')),
  new_status text not null check (new_status in ('brouillon','actif','suspendu','termine','resilie')),
  reason text,
  changed_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint contract_status_history_change_check check (old_status <> new_status),
  constraint contract_status_history_reason_check check (new_status not in ('suspendu','termine','resilie') or length(trim(coalesce(reason,''))) >= 5)
);
create index if not exists contract_status_history_contract_created_idx on public.contract_status_history(contract_id, created_at desc);
alter table public.contract_status_history enable row level security;
revoke all on public.contract_status_history from public, anon, authenticated;
grant select on public.contract_status_history to authenticated;
drop policy if exists contract_status_history_staff_read on public.contract_status_history;
create policy contract_status_history_staff_read on public.contract_status_history for select to authenticated
using (
  (select public.is_profile_active((select auth.uid())))
  and ((select public.has_role((select auth.uid()),'admin'::public.app_role))
    or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))
);

revoke update on table public.contracts from authenticated;
grant update (start_date,end_date,frequency,annual_amount,description,service_scope,internal_notes) on public.contracts to authenticated;

create or replace function private.transition_contract_status(p_contract_id uuid,p_new_status text,p_reason text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_contract public.contracts%rowtype;
  v_allowed boolean := false;
  v_reason text := nullif(trim(coalesce(p_reason,'')), '');
begin
  if auth.uid() is null or not public.is_profile_active(auth.uid())
     or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Cette action est réservée à l’administration et au secrétariat.' using errcode = '42501';
  end if;
  if p_new_status not in ('actif','suspendu','termine','resilie') then
    raise exception 'Statut cible non autorisé.' using errcode = '22023';
  end if;
  select * into v_contract from public.contracts where id = p_contract_id for update;
  if not found then raise exception 'Contrat introuvable.' using errcode = 'P0002'; end if;
  v_allowed := case v_contract.status
    when 'brouillon' then p_new_status = 'actif'
    when 'actif' then p_new_status in ('suspendu','termine','resilie')
    when 'suspendu' then p_new_status in ('actif','termine','resilie')
    else false
  end;
  if not v_allowed then raise exception 'Transition impossible : un contrat terminé ou résilié est définitif.' using errcode = '23514'; end if;
  if p_new_status = 'actif' and v_contract.end_date < (now() at time zone 'Europe/Paris')::date then
    raise exception 'Un contrat dont la date de fin est dépassée ne peut pas être activé.' using errcode = '23514';
  end if;
  if p_new_status in ('suspendu','termine','resilie') and length(coalesce(v_reason,'')) < 5 then
    raise exception 'Un motif d’au moins 5 caractères est obligatoire pour cette décision.' using errcode = '22023';
  end if;
  update public.contracts set status = p_new_status where id = p_contract_id;
  insert into public.contract_status_history(contract_id,old_status,new_status,reason,changed_by)
  values(p_contract_id,v_contract.status,p_new_status,v_reason,auth.uid());
  insert into public.audit_log(actor_id,action,table_name,record_id,details)
  values(auth.uid(),'contract_status_transition','contracts',p_contract_id::text,
    jsonb_build_object('reference',v_contract.reference,'old_status',v_contract.status,'new_status',p_new_status,'reason',v_reason));
end;
$$;
revoke all on function private.transition_contract_status(uuid,text,text) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.transition_contract_status(uuid,text,text) to authenticated;

create or replace function public.transition_contract_status(p_contract_id uuid,p_new_status text,p_reason text default null)
returns void language sql security invoker set search_path = ''
as $$ select private.transition_contract_status(p_contract_id,p_new_status,p_reason); $$;
revoke all on function public.transition_contract_status(uuid,text,text) from public,anon;
grant execute on function public.transition_contract_status(uuid,text,text) to authenticated;
