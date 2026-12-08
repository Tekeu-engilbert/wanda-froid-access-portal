-- Preserve every intervention linked to a contract visit, including cancelled attempts.
create table if not exists public.contract_visit_interventions (
  id uuid primary key default gen_random_uuid(),
  contract_visit_id uuid not null references public.contract_visits(id) on delete cascade,
  intervention_id uuid not null references public.interventions(id) on delete restrict,
  scheduled_date date not null,
  planned_start timestamptz not null,
  planned_end timestamptz not null,
  site_id uuid references public.client_sites(id) on delete set null,
  equipment_id uuid references public.equipments(id) on delete set null,
  technician_id uuid references public.profiles(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  constraint contract_visit_interventions_time_check check (planned_end > planned_start),
  constraint contract_visit_interventions_intervention_unique unique (intervention_id)
);
create index if not exists contract_visit_interventions_visit_history_idx
  on public.contract_visit_interventions(contract_visit_id, created_at desc);
alter table public.contract_visit_interventions enable row level security;
revoke all on public.contract_visit_interventions from anon, authenticated;
grant select on public.contract_visit_interventions to authenticated;
drop policy if exists contract_visit_interventions_staff_read on public.contract_visit_interventions;
create policy contract_visit_interventions_staff_read
on public.contract_visit_interventions for select to authenticated
using (exists (select 1 from public.contract_visits cv where cv.id = contract_visit_interventions.contract_visit_id));

insert into public.contract_visit_interventions (
  contract_visit_id, intervention_id, scheduled_date, planned_start, planned_end,
  site_id, equipment_id, technician_id, created_by
)
select cv.id, i.id, cv.scheduled_date, i.planned_start, i.planned_end,
       i.site_id, i.equipment_id, i.assigned_technician_id, cv.created_by
from public.contract_visits cv join public.interventions i on i.id = cv.intervention_id
on conflict (intervention_id) do nothing;

create or replace function private.create_intervention_from_contract_visit(
  p_visit_id uuid, p_site_id uuid, p_equipment_id uuid, p_technician_id uuid,
  p_planned_start timestamptz, p_planned_end timestamptz
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_visit public.contract_visits%rowtype;
  v_contract public.contracts%rowtype;
  v_site public.client_sites%rowtype;
  v_intervention_id uuid;
  v_existing_status text;
  v_new_visit_date date;
begin
  if auth.uid() is null or not public.is_profile_active(auth.uid())
     or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Création réservée à l’administration et au secrétariat.' using errcode = '42501';
  end if;
  if p_planned_start is null or p_planned_end is null or p_planned_end <= p_planned_start then
    raise exception 'Le créneau horaire est invalide.' using errcode = '22023';
  end if;
  v_new_visit_date := (p_planned_start at time zone 'Europe/Paris')::date;
  if v_new_visit_date <> (p_planned_end at time zone 'Europe/Paris')::date then
    raise exception 'La visite doit commencer et se terminer le même jour à Paris.' using errcode = '22023';
  end if;
  select * into v_visit from public.contract_visits where id = p_visit_id for update;
  if not found then raise exception 'Visite de contrat introuvable.' using errcode = 'P0002'; end if;
  if v_visit.status <> 'planifiee' then
    raise exception 'Seules les visites planifiées peuvent devenir des interventions.' using errcode = '23514';
  end if;
  select * into v_contract from public.contracts where id = v_visit.contract_id;
  if not found or v_contract.status <> 'actif' then
    raise exception 'Le contrat doit être actif pour créer une intervention.' using errcode = '23514';
  end if;
  if v_visit.intervention_id is not null then
    select status into v_existing_status from public.interventions where id = v_visit.intervention_id;
    if v_existing_status is distinct from 'annulee' then
      raise exception 'Cette visite est déjà reliée à une intervention active. Annulez-la avant de la reprogrammer.' using errcode = '23505';
    end if;
  end if;
  select * into v_site from public.client_sites where id = p_site_id and client_id = v_visit.client_id and status = 'actif';
  if not found then raise exception 'Sélectionnez un site actif appartenant au client du contrat.' using errcode = '23503'; end if;
  if p_equipment_id is not null and not exists (
    select 1 from public.contract_equipment ce
    join public.equipments e on e.id = ce.equipment_id and e.client_id = ce.client_id
    where ce.contract_id = v_contract.id and ce.client_id = v_visit.client_id
      and ce.equipment_id = p_equipment_id and e.status <> 'retire'
      and (e.site_id is null or e.site_id = p_site_id)
  ) then raise exception 'L’équipement doit être couvert par ce contrat et compatible avec le site choisi.' using errcode = '23514'; end if;
  if not exists (
    select 1 from public.profiles p where p.id = p_technician_id and p.actif is true
      and exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'technicien'::public.app_role)
  ) then raise exception 'Sélectionnez un technicien actif.' using errcode = '23514'; end if;
  insert into public.interventions (
    client_id, site_id, equipment_id, title, description, intervention_type, urgency,
    status, planned_start, planned_end, assigned_technician_id, internal_notes
  ) values (
    v_visit.client_id, p_site_id, p_equipment_id,
    left('Maintenance préventive — ' || v_contract.reference, 180),
    nullif(trim(coalesce(v_contract.service_scope, v_contract.description, 'Visite périodique prévue au contrat.')), ''),
    'maintenance_preventive', 'normale', 'planifiee', p_planned_start, p_planned_end, p_technician_id,
    'Créée depuis la visite du contrat ' || v_contract.reference || ' (' || v_new_visit_date::text || ').'
  ) returning id into v_intervention_id;
  insert into public.contract_visit_interventions (
    contract_visit_id, intervention_id, scheduled_date, planned_start, planned_end,
    site_id, equipment_id, technician_id, created_by
  ) values (v_visit.id, v_intervention_id, v_new_visit_date, p_planned_start, p_planned_end,
            p_site_id, p_equipment_id, p_technician_id, auth.uid());
  update public.contract_visits
  set intervention_id = v_intervention_id, scheduled_date = v_new_visit_date
  where id = v_visit.id;
  return v_intervention_id;
end;
$$;
revoke all on function private.create_intervention_from_contract_visit(uuid,uuid,uuid,uuid,timestamptz,timestamptz) from public, anon;
grant execute on function private.create_intervention_from_contract_visit(uuid,uuid,uuid,uuid,timestamptz,timestamptz) to authenticated;
