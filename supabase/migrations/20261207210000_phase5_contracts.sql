-- Phase 5: contrats d'entretien et calendrier des visites.
-- Appliqué directement au projet de test via SQL ; ne pas lancer en aveugle avec la CLI
-- tant que l'historique de migrations des phases 3 et 4 n'a pas été réconcilié.
create sequence if not exists public.contract_reference_seq;
create table if not exists public.contracts (
 id uuid primary key default gen_random_uuid(),
 reference text not null unique default ('CTR-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('public.contract_reference_seq')::text,6,'0')),
 client_id uuid not null references public.clients(id) on delete restrict,
 start_date date not null,
 end_date date not null,
 frequency text not null check (frequency in ('mensuelle','trimestrielle','semestrielle','annuelle')),
 annual_amount numeric(12,2) not null check (annual_amount >= 0),
 currency text not null default 'EUR' check (currency in ('EUR','XAF','USD')),
 status text not null default 'actif' check (status in ('brouillon','actif','suspendu','termine','resilie')),
 description text, service_scope text, internal_notes text,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint contracts_date_range check (end_date > start_date),
 constraint contracts_id_client_unique unique (id, client_id)
);
create table if not exists public.contract_equipment (
 contract_id uuid not null, client_id uuid not null, equipment_id uuid not null,
 created_at timestamptz not null default now(),
 primary key (contract_id,equipment_id),
 constraint contract_equipment_contract_client_fk foreign key (contract_id,client_id) references public.contracts(id,client_id) on delete cascade,
 constraint contract_equipment_equipment_client_fk foreign key (equipment_id,client_id) references public.equipments(id,client_id) on delete restrict
);
create table if not exists public.contract_visits (
 id uuid primary key default gen_random_uuid(), contract_id uuid not null, client_id uuid not null,
 scheduled_date date not null, status text not null default 'planifiee' check (status in ('planifiee','realisee','annulee')),
 intervention_id uuid references public.interventions(id) on delete set null,
 completed_at timestamptz, report text, created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint contract_visits_contract_client_fk foreign key (contract_id,client_id) references public.contracts(id,client_id) on delete cascade,
 constraint contract_visits_unique_date unique (contract_id,scheduled_date)
);
create index if not exists contracts_client_period_idx on public.contracts(client_id,start_date desc,end_date);
create index if not exists contracts_created_by_idx on public.contracts(created_by);
create index if not exists contract_equipment_equipment_idx on public.contract_equipment(equipment_id);
create index if not exists contract_equipment_contract_client_idx on public.contract_equipment(contract_id,client_id);
create index if not exists contract_equipment_equipment_client_idx on public.contract_equipment(equipment_id,client_id);
create index if not exists contract_visits_schedule_idx on public.contract_visits(scheduled_date,status);
create index if not exists contract_visits_contract_idx on public.contract_visits(contract_id,scheduled_date);
create index if not exists contract_visits_contract_client_idx on public.contract_visits(contract_id,client_id);
create index if not exists contract_visits_created_by_idx on public.contract_visits(created_by);
create index if not exists contract_visits_intervention_idx on public.contract_visits(intervention_id);
create or replace function private.touch_contract_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists contracts_touch_updated_at on public.contracts;
create trigger contracts_touch_updated_at before update on public.contracts for each row execute function private.touch_contract_updated_at();
drop trigger if exists contract_visits_touch_updated_at on public.contract_visits;
create trigger contract_visits_touch_updated_at before update on public.contract_visits for each row execute function private.touch_contract_updated_at();
alter table public.contracts enable row level security;
alter table public.contract_equipment enable row level security;
alter table public.contract_visits enable row level security;
drop policy if exists contracts_staff_read on public.contracts;
create policy contracts_staff_read on public.contracts for select to authenticated using (
 (select public.is_profile_active((select auth.uid()))) and (
  (select public.has_role((select auth.uid()),'admin'::public.app_role)) or
  (select public.has_role((select auth.uid()),'secretaire'::public.app_role)) or
  (select public.has_role((select auth.uid()),'technicien'::public.app_role)) or
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.actif is true and p.client_id=contracts.client_id)
 )
);
drop policy if exists contracts_staff_insert on public.contracts;
create policy contracts_staff_insert on public.contracts for insert to authenticated with check (
 (select public.is_profile_active((select auth.uid()))) and created_by=(select auth.uid()) and
 ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))
);
drop policy if exists contracts_staff_update on public.contracts;
create policy contracts_staff_update on public.contracts for update to authenticated using (
 (select public.is_profile_active((select auth.uid()))) and
 ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))
) with check (
 (select public.is_profile_active((select auth.uid()))) and
 ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))
);
drop policy if exists contract_equipment_staff_read on public.contract_equipment;
create policy contract_equipment_staff_read on public.contract_equipment for select to authenticated using (exists(select 1 from public.contracts c where c.id=contract_id));
drop policy if exists contract_equipment_staff_write on public.contract_equipment;
create policy contract_equipment_staff_insert on public.contract_equipment for insert to authenticated with check (
 exists(select 1 from public.contracts c where c.id=contract_id and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))))
);
create policy contract_equipment_staff_delete on public.contract_equipment for delete to authenticated using (
 exists(select 1 from public.contracts c where c.id=contract_id and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))))
);
drop policy if exists contract_visits_staff_read on public.contract_visits;
create policy contract_visits_staff_read on public.contract_visits for select to authenticated using (exists(select 1 from public.contracts c where c.id=contract_id));
drop policy if exists contract_visits_staff_insert on public.contract_visits;
create policy contract_visits_staff_insert on public.contract_visits for insert to authenticated with check (
 (select public.is_profile_active((select auth.uid()))) and created_by=(select auth.uid()) and
 exists(select 1 from public.contracts c where c.id=contract_id and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))))
);
drop policy if exists contract_visits_staff_update on public.contract_visits;
create policy contract_visits_staff_update on public.contract_visits for update to authenticated using (
 (select public.is_profile_active((select auth.uid()))) and
 exists(select 1 from public.contracts c where c.id=contract_id and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)) or (select public.has_role((select auth.uid()),'technicien'::public.app_role))))
) with check (exists(select 1 from public.contracts c where c.id=contract_id));
revoke all on public.contracts,public.contract_equipment,public.contract_visits from anon,authenticated;
grant select on public.contracts,public.contract_equipment,public.contract_visits to authenticated;
grant insert (client_id,start_date,end_date,frequency,annual_amount,currency,status,description,service_scope,internal_notes) on public.contracts to authenticated;
grant update (start_date,end_date,frequency,annual_amount,status,description,service_scope,internal_notes) on public.contracts to authenticated;
grant insert (contract_id,client_id,equipment_id) on public.contract_equipment to authenticated;
grant delete on public.contract_equipment to authenticated;
grant insert (contract_id,client_id,scheduled_date,status,intervention_id,report) on public.contract_visits to authenticated;
grant update (status,intervention_id,completed_at,report) on public.contract_visits to authenticated;
grant usage,select on sequence public.contract_reference_seq to authenticated;
create or replace function public.create_contract(
 _client_id uuid,_start_date date,_end_date date,_frequency text,_annual_amount numeric,
 _description text default null,_service_scope text default null,_equipment_ids uuid[] default '{}'
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_contract_id uuid; v_client_status text;
begin
 if auth.uid() is null or not (public.is_profile_active(auth.uid()) and
  (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))) then
  raise exception 'Création réservée à l’administration et au secrétariat.';
 end if;
 if _end_date <= _start_date or _annual_amount < 0 or _frequency not in ('mensuelle','trimestrielle','semestrielle','annuelle') then
  raise exception 'Vérifiez les dates, la fréquence et le montant du contrat.';
 end if;
 select status into v_client_status from public.clients where id=_client_id;
 if not found or v_client_status <> 'actif' then raise exception 'Le client doit exister et être actif.'; end if;
 if coalesce(cardinality(_equipment_ids),0) > 0 and exists (
  select 1 from unnest(_equipment_ids) e(id)
  left join public.equipments eq on eq.id=e.id and eq.client_id=_client_id
  where eq.id is null or eq.status <> 'actif'
 ) then raise exception 'Un équipement sélectionné est inactif ou n’appartient pas à ce client.'; end if;
 insert into public.contracts(client_id,start_date,end_date,frequency,annual_amount,description,service_scope,created_by)
 values(_client_id,_start_date,_end_date,_frequency,_annual_amount,nullif(trim(_description),''),nullif(trim(_service_scope),''),auth.uid())
 returning id into v_contract_id;
 if coalesce(cardinality(_equipment_ids),0) > 0 then
  insert into public.contract_equipment(contract_id,client_id,equipment_id)
  select v_contract_id,_client_id,e.id from unnest(_equipment_ids) e(id);
 end if;
 return v_contract_id;
end;
$$;
revoke all on function public.create_contract(uuid,date,date,text,numeric,text,text,uuid[]) from public,anon;
grant execute on function public.create_contract(uuid,date,date,text,numeric,text,text,uuid[]) to authenticated;
