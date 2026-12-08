begin;
create table if not exists public.spare_parts (
 id uuid primary key default gen_random_uuid(),
 reference text not null unique check(length(btrim(reference)) between 2 and 60),
 designation text not null check(length(btrim(designation)) between 2 and 180),
 category text not null default 'Autre' check(length(btrim(category)) between 2 and 80),
 unit text not null default 'piece' check(unit in ('piece','m','kg','l','lot')),
 unit_cost_ht numeric(12,2) not null default 0 check(unit_cost_ht>=0),
 current_stock numeric(12,3) not null default 0 check(current_stock>=0),
 minimum_stock numeric(12,3) not null default 0 check(minimum_stock>=0),
 active boolean not null default true,
 notes text,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.spare_part_stock_movements (
 id uuid primary key default gen_random_uuid(),
 spare_part_id uuid not null references public.spare_parts(id) on delete restrict,
 movement_type text not null check(movement_type in ('entree','sortie','ajustement','annulation_utilisation')),
 quantity_delta numeric(12,3) not null check(quantity_delta<>0),
 usage_id uuid unique,
 reason text check(reason is null or length(btrim(reason))<=500),
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now()
);
create table if not exists public.intervention_part_usages (
 id uuid primary key default gen_random_uuid(),
 intervention_id uuid not null references public.interventions(id) on delete restrict,
 spare_part_id uuid not null references public.spare_parts(id) on delete restrict,
 equipment_id uuid references public.equipments(id) on delete restrict,
 quantity numeric(12,3) not null check(quantity>0),
 unit_cost_ht numeric(12,2) not null check(unit_cost_ht>=0),
 total_cost_ht numeric(14,2) generated always as(round(quantity*unit_cost_ht,2)) stored,
 note text check(note is null or length(btrim(note))<=1000),
 status text not null default 'active' check(status in ('active','annulee')),
 created_by uuid not null references auth.users(id) default auth.uid(),
 created_at timestamptz not null default now(),
 cancelled_by uuid references auth.users(id),
 cancelled_at timestamptz,
 cancellation_reason text,
 constraint intervention_part_usage_cancel_consistency check (
 (status='active' and cancelled_by is null and cancelled_at is null and cancellation_reason is null)
 or (status='annulee' and cancelled_by is not null and cancelled_at is not null and length(btrim(cancellation_reason))>=5)
 )
);
create index if not exists spare_parts_active_name_idx on public.spare_parts(active,designation);
create index if not exists spare_part_movements_part_date_idx on public.spare_part_stock_movements(spare_part_id,created_at desc);
create index if not exists intervention_part_usages_intervention_idx on public.intervention_part_usages(intervention_id,created_at desc);
create index if not exists intervention_part_usages_equipment_idx on public.intervention_part_usages(equipment_id,created_at desc);
create index if not exists intervention_part_usages_part_idx on public.intervention_part_usages(spare_part_id,created_at desc);

create or replace function private.apply_spare_part_stock_movement()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $function$
declare v_stock numeric(12,3);
begin
 select current_stock into v_stock from public.spare_parts where id=new.spare_part_id for update;
 if not found then raise exception 'Pièce détachée introuvable.' using errcode='23503'; end if;
 if new.movement_type in ('entree','annulation_utilisation') and new.quantity_delta<=0 then raise exception 'Une entrée de stock doit être positive.' using errcode='23514'; end if;
 if new.movement_type='sortie' and new.quantity_delta>=0 then raise exception 'Une sortie de stock doit être négative.' using errcode='23514'; end if;
 if new.movement_type in ('entree','ajustement') and (new.reason is null or length(btrim(new.reason))<5) then raise exception 'Un motif de mouvement (5 caractères minimum) est obligatoire.' using errcode='23514'; end if;
 if v_stock+new.quantity_delta<0 then raise exception 'Stock insuffisant. Disponible : %',v_stock using errcode='23514'; end if;
 update public.spare_parts set current_stock=current_stock+new.quantity_delta,updated_at=now() where id=new.spare_part_id;
 return new;
end;$function$;
revoke all on function private.apply_spare_part_stock_movement() from public,anon,authenticated,service_role;

create or replace function private.prepare_intervention_part_usage()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $function$
declare v_intervention public.interventions%rowtype; v_part public.spare_parts%rowtype;
begin
 select * into v_intervention from public.interventions where id=new.intervention_id for update;
 if not found then raise exception 'Intervention introuvable.' using errcode='23503'; end if;
 if v_intervention.status='annulee' then raise exception 'Impossible d’ajouter une pièce à une intervention annulée.' using errcode='23514'; end if;
 if v_intervention.equipment_id is null then raise exception 'Associez d’abord un équipement à l’intervention pour assurer sa traçabilité.' using errcode='23514'; end if;
 select * into v_part from public.spare_parts where id=new.spare_part_id for update;
 if not found or not v_part.active then raise exception 'Cette pièce est introuvable ou inactive.' using errcode='23514'; end if;
 new.equipment_id:=v_intervention.equipment_id;
 new.unit_cost_ht:=v_part.unit_cost_ht;
 new.created_by:=coalesce(new.created_by,auth.uid());
 if new.created_by is distinct from auth.uid() then raise exception 'Auteur de consommation invalide.' using errcode='42501'; end if;
 new.status:='active'; new.cancelled_by:=null; new.cancelled_at:=null; new.cancellation_reason:=null;
 return new;
end;$function$;
revoke all on function private.prepare_intervention_part_usage() from public,anon,authenticated,service_role;

create or replace function private.record_intervention_part_usage_stock()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $function$
begin
 insert into public.spare_part_stock_movements(spare_part_id,movement_type,quantity_delta,usage_id,reason,created_by)
 values(new.spare_part_id,'sortie',-new.quantity,new.id,'Consommation sur intervention',new.created_by);
 return new;
end;$function$;
revoke all on function private.record_intervention_part_usage_stock() from public,anon,authenticated,service_role;

create or replace function private.restore_intervention_part_usage_stock()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $function$
begin
 if old.status='active' and new.status='annulee' then
  insert into public.spare_part_stock_movements(spare_part_id,movement_type,quantity_delta,usage_id,reason,created_by)
  values(new.spare_part_id,'annulation_utilisation',new.quantity,null,'Annulation de consommation : '||new.cancellation_reason,new.cancelled_by);
 end if;
 return new;
end;$function$;
revoke all on function private.restore_intervention_part_usage_stock() from public,anon,authenticated,service_role;

create or replace function public.cancel_intervention_part_usage(p_usage_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=pg_catalog,public as $function$
declare v_usage public.intervention_part_usages%rowtype;
begin
 if not public.is_profile_active() or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
  raise exception 'Accès réservé à l’administration et au secrétariat.' using errcode='42501';
 end if;
 if p_reason is null or length(btrim(p_reason))<5 or length(p_reason)>500 then raise exception 'Le motif d’annulation doit contenir entre 5 et 500 caractères.' using errcode='22023'; end if;
 select * into v_usage from public.intervention_part_usages where id=p_usage_id for update;
 if not found or v_usage.status<>'active' then raise exception 'Consommation introuvable ou déjà annulée.' using errcode='P0002'; end if;
 update public.intervention_part_usages set status='annulee',cancelled_by=auth.uid(),cancelled_at=now(),cancellation_reason=btrim(p_reason) where id=p_usage_id;
end;$function$;
revoke all on function public.cancel_intervention_part_usage(uuid,text) from public,anon;
grant execute on function public.cancel_intervention_part_usage(uuid,text) to authenticated;

drop trigger if exists spare_part_stock_movement_apply on public.spare_part_stock_movements;
create trigger spare_part_stock_movement_apply before insert on public.spare_part_stock_movements for each row execute function private.apply_spare_part_stock_movement();
drop trigger if exists intervention_part_usage_prepare on public.intervention_part_usages;
create trigger intervention_part_usage_prepare before insert on public.intervention_part_usages for each row execute function private.prepare_intervention_part_usage();
drop trigger if exists intervention_part_usage_stock on public.intervention_part_usages;
create trigger intervention_part_usage_stock after insert on public.intervention_part_usages for each row execute function private.record_intervention_part_usage_stock();
drop trigger if exists intervention_part_usage_restore_stock on public.intervention_part_usages;
create trigger intervention_part_usage_restore_stock after update on public.intervention_part_usages for each row execute function private.restore_intervention_part_usage_stock();

alter table public.spare_parts enable row level security;
alter table public.spare_part_stock_movements enable row level security;
alter table public.intervention_part_usages enable row level security;

drop policy if exists spare_parts_read_staff on public.spare_parts;
create policy spare_parts_read_staff on public.spare_parts for select to authenticated using (
 public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role) or public.has_role(auth.uid(),'technicien'::public.app_role) or public.has_role(auth.uid(),'employe'::public.app_role))
);
drop policy if exists spare_parts_manage_office on public.spare_parts;
create policy spare_parts_manage_office on public.spare_parts for all to authenticated using (
 public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
) with check (
 public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
);
drop policy if exists spare_part_movements_read_staff on public.spare_part_stock_movements;
create policy spare_part_movements_read_staff on public.spare_part_stock_movements for select to authenticated using (
 public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role) or public.has_role(auth.uid(),'technicien'::public.app_role) or public.has_role(auth.uid(),'employe'::public.app_role))
);
drop policy if exists spare_part_movements_insert_office on public.spare_part_stock_movements;
create policy spare_part_movements_insert_office on public.spare_part_stock_movements for insert to authenticated with check (
 public.is_profile_active() and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) and created_by=auth.uid() and usage_id is null
);
drop policy if exists intervention_part_usages_read_staff on public.intervention_part_usages;
create policy intervention_part_usages_read_staff on public.intervention_part_usages for select to authenticated using (
 public.is_profile_active() and exists(select 1 from public.interventions i where i.id=intervention_part_usages.intervention_id and (
 public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role) or public.has_role(auth.uid(),'employe'::public.app_role) or (public.has_role(auth.uid(),'technicien'::public.app_role) and i.assigned_technician_id=auth.uid())
 ))
);
drop policy if exists intervention_part_usages_insert_assigned on public.intervention_part_usages;
create policy intervention_part_usages_insert_assigned on public.intervention_part_usages for insert to authenticated with check (
 public.is_profile_active() and created_by=auth.uid() and exists(select 1 from public.interventions i where i.id=intervention_part_usages.intervention_id and i.status<>'annulee' and (
 public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role) or (public.has_role(auth.uid(),'technicien'::public.app_role) and i.assigned_technician_id=auth.uid())
 ))
);

revoke all on public.spare_parts,public.spare_part_stock_movements,public.intervention_part_usages from anon,authenticated;
grant select,insert on public.spare_parts to authenticated;
grant update(reference,designation,category,unit,unit_cost_ht,minimum_stock,active,notes,updated_at) on public.spare_parts to authenticated;
grant select,insert on public.spare_part_stock_movements to authenticated;
grant select,insert on public.intervention_part_usages to authenticated;

create or replace function private.initialize_spare_part_stock()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $function$
begin
 if new.current_stock<>0 then raise exception 'Le stock initial doit être enregistré par un mouvement d’entrée.' using errcode='23514'; end if;
 return new;
end;$function$;
revoke all on function private.initialize_spare_part_stock() from public,anon,authenticated,service_role;
drop trigger if exists spare_parts_initial_stock_guard on public.spare_parts;
create trigger spare_parts_initial_stock_guard before insert on public.spare_parts for each row execute function private.initialize_spare_part_stock();
commit;