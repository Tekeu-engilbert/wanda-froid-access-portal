-- WANDA FROID — Phase 2 : socle métier des interventions
-- Déjà appliquée sur le projet de test teko-test (version 20261207174814).
begin;

create sequence if not exists public.intervention_reference_seq;

create table if not exists public.interventions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  client_id uuid not null references public.clients(id) on delete restrict,
  site_id uuid not null,
  equipment_id uuid,
  title text not null check (length(trim(title)) between 3 and 180),
  description text,
  intervention_type text not null check (intervention_type in ('depannage','diagnostic','maintenance_preventive','installation','controle','autre')),
  urgency text not null default 'normale' check (urgency in ('normale','urgente','critique')),
  status text not null default 'planifiee' check (status in ('planifiee','confirmee','en_route','en_cours','en_attente','terminee','annulee')),
  planned_start timestamptz not null,
  planned_end timestamptz not null,
  assigned_technician_id uuid references public.profiles(id) on delete restrict,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  started_at timestamptz,
  completed_at timestamptz,
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint interventions_schedule_order check (planned_end > planned_start),
  constraint interventions_site_client_fk foreign key (site_id, client_id)
    references public.client_sites(id, client_id) on delete restrict
);

alter table public.equipments
  add constraint equipments_id_client_unique unique (id, client_id);

alter table public.interventions
  add constraint interventions_equipment_client_fk
  foreign key (equipment_id, client_id)
  references public.equipments(id, client_id) on delete restrict;

create index if not exists interventions_client_schedule_idx on public.interventions(client_id, planned_start desc);
create index if not exists interventions_technician_schedule_idx on public.interventions(assigned_technician_id, planned_start) where assigned_technician_id is not null;
create index if not exists interventions_status_schedule_idx on public.interventions(status, planned_start);
create index if not exists interventions_site_idx on public.interventions(site_id);
create index if not exists interventions_equipment_idx on public.interventions(equipment_id) where equipment_id is not null;

create table if not exists public.intervention_events (
  id bigint generated always as identity primary key,
  intervention_id uuid not null references public.interventions(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('created','updated','status_changed','assigned')),
  old_status text,
  new_status text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists intervention_events_intervention_idx on public.intervention_events(intervention_id, created_at desc);

create or replace function private.prepare_intervention()
returns trigger language plpgsql security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_client_status text;
  v_site_status text;
  v_equipment_site uuid;
  v_equipment_status text;
  v_tech_active boolean;
  v_tech_role boolean;
begin
  if tg_op = 'INSERT' and (new.reference is null or btrim(new.reference) = '') then
    new.reference := 'INT-' || to_char(current_date, 'YYYY') || '-' ||
      lpad(nextval('public.intervention_reference_seq')::text, 6, '0');
  end if;

  if new.planned_end <= new.planned_start then
    raise exception 'La fin doit être postérieure au début.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT'
     or new.client_id is distinct from old.client_id
     or new.site_id is distinct from old.site_id
     or new.equipment_id is distinct from old.equipment_id then
    select status into v_client_status from public.clients where id = new.client_id;
    if v_client_status is distinct from 'actif' then
      raise exception 'Le client doit être actif pour planifier une intervention.' using errcode = '23514';
    end if;
    select status into v_site_status from public.client_sites where id = new.site_id and client_id = new.client_id;
    if v_site_status is distinct from 'actif' then
      raise exception 'Le site doit être actif et appartenir au client sélectionné.' using errcode = '23514';
    end if;
    if new.equipment_id is not null then
      select site_id, status into v_equipment_site, v_equipment_status
      from public.equipments where id = new.equipment_id and client_id = new.client_id;
      if not found then
        raise exception 'L’équipement ne correspond pas au client sélectionné.' using errcode = '23503';
      end if;
      if v_equipment_status = 'retire' then
        raise exception 'Un équipement retiré ne peut pas être planifié.' using errcode = '23514';
      end if;
      if v_equipment_site is not null and v_equipment_site <> new.site_id then
        raise exception 'Le site de l’équipement ne correspond pas au site de l’intervention.' using errcode = '23514';
      end if;
    end if;
  end if;

  if new.assigned_technician_id is not null then
    select p.actif,
      exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'technicien'::public.app_role)
    into v_tech_active, v_tech_role
    from public.profiles p where p.id = new.assigned_technician_id;
    if not coalesce(v_tech_active, false) or not coalesce(v_tech_role, false) then
      raise exception 'Le technicien doit avoir un profil actif et le rôle technicien.' using errcode = '23514';
    end if;
  end if;

  if new.status = 'en_cours' and new.started_at is null then new.started_at := now(); end if;
  if new.status = 'terminee' and new.completed_at is null then new.completed_at := now(); end if;
  if new.status <> 'terminee' then new.completed_at := null; end if;
  new.updated_at := now();
  return new;
end;
$function$;

create or replace function private.audit_intervention_change()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare
  v_event_type text;
  v_details jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.intervention_events(intervention_id, actor_id, event_type, new_status, details)
    values (new.id, auth.uid(), 'created', new.status, jsonb_build_object('reference', new.reference, 'title', new.title));
    return new;
  end if;
  if old.status is distinct from new.status then v_event_type := 'status_changed';
  elsif old.assigned_technician_id is distinct from new.assigned_technician_id then v_event_type := 'assigned';
  else v_event_type := 'updated'; end if;
  v_details := jsonb_build_object(
    'title_changed', old.title is distinct from new.title,
    'schedule_changed', old.planned_start is distinct from new.planned_start or old.planned_end is distinct from new.planned_end,
    'assignment_changed', old.assigned_technician_id is distinct from new.assigned_technician_id
  );
  insert into public.intervention_events(intervention_id, actor_id, event_type, old_status, new_status, details)
  values (new.id, auth.uid(), v_event_type, old.status, new.status, v_details);
  return new;
end;
$function$;

revoke all on function private.prepare_intervention() from public, anon, authenticated, service_role;
revoke all on function private.audit_intervention_change() from public, anon, authenticated, service_role;

drop trigger if exists interventions_prepare on public.interventions;
create trigger interventions_prepare before insert or update on public.interventions
for each row execute function private.prepare_intervention();
drop trigger if exists interventions_audit on public.interventions;
create trigger interventions_audit after insert or update on public.interventions
for each row execute function private.audit_intervention_change();

alter table public.interventions enable row level security;
alter table public.intervention_events enable row level security;

create policy interventions_read_staff_or_own on public.interventions
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role)) and assigned_technician_id = (select auth.uid()))
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.actif is true and p.client_id = interventions.client_id)
  )
);

create policy interventions_insert_staff on public.interventions
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role)) and assigned_technician_id = (select auth.uid()))
  )
  and created_by = (select auth.uid())
);

create policy interventions_update_staff on public.interventions
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role)) and assigned_technician_id = (select auth.uid()))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role)) and assigned_technician_id = (select auth.uid()))
  )
  and created_by = (select auth.uid())
);

create policy intervention_events_read_staff on public.intervention_events
for select to authenticated
using (
  (select public.is_profile_active())
  and exists (
    select 1 from public.interventions i where i.id = intervention_events.intervention_id
    and (
      (select public.has_role((select auth.uid()), 'admin'::public.app_role))
      or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
      or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
      or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role)) and i.assigned_technician_id = (select auth.uid()))
    )
  )
);

revoke all on public.interventions, public.intervention_events from anon, authenticated;
grant select, insert, update on public.interventions to authenticated;
grant select on public.intervention_events to authenticated;
grant usage, select on sequence public.intervention_reference_seq to authenticated;

commit;
