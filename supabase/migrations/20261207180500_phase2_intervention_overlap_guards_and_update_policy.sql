-- Évite les doubles réservations de techniciens/équipements, y compris en cas d'inserts concurrents.
-- Corrige aussi le WITH CHECK de la politique UPDATE : les administrateurs/secrétaires
-- peuvent modifier les dossiers qu'ils n'ont pas créés ; created_by reste immuable via trigger.
begin;

drop policy if exists interventions_update_staff on public.interventions;
create policy interventions_update_staff on public.interventions
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role))
        and assigned_technician_id = (select auth.uid()))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role))
        and assigned_technician_id = (select auth.uid()))
  )
);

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
  v_actor_is_admin boolean;
  v_actor_is_secretary boolean;
  v_actor_is_technician boolean;
  v_lock_key text;
begin
  if tg_op = 'INSERT' then
    new.reference := 'INT-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.intervention_reference_seq')::text, 6, '0');
    new.created_by := auth.uid();
    if new.status not in ('planifiee','confirmee') then
      raise exception 'Une intervention doit être créée comme planifiée ou confirmée.' using errcode = '23514';
    end if;
  else
    if new.id is distinct from old.id or new.reference is distinct from old.reference
       or new.created_by is distinct from old.created_by or new.client_id is distinct from old.client_id
       or new.site_id is distinct from old.site_id or new.equipment_id is distinct from old.equipment_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Les liens, la référence et le créateur sont immuables.' using errcode = '23514';
    end if;
    if new.status is distinct from old.status then
      if old.status in ('terminee','annulee') then
        raise exception 'Une intervention terminée ou annulée est un état final.' using errcode = '23514';
      end if;
      if not (
        (old.status = 'planifiee' and new.status in ('confirmee','annulee'))
        or (old.status = 'confirmee' and new.status in ('en_route','en_cours','annulee'))
        or (old.status = 'en_route' and new.status in ('en_cours','annulee'))
        or (old.status = 'en_cours' and new.status in ('en_attente','terminee'))
        or (old.status = 'en_attente' and new.status in ('en_cours','annulee'))
      ) then
        raise exception 'Transition de statut non autorisée.' using errcode = '23514';
      end if;
    end if;
  end if;

  if new.planned_end <= new.planned_start then
    raise exception 'La fin doit être postérieure au début.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    select status into v_client_status from public.clients where id = new.client_id;
    if v_client_status is distinct from 'actif' then raise exception 'Le client doit être actif pour planifier une intervention.' using errcode = '23514'; end if;
    select status into v_site_status from public.client_sites where id = new.site_id and client_id = new.client_id;
    if v_site_status is distinct from 'actif' then raise exception 'Le site doit être actif et appartenir au client sélectionné.' using errcode = '23514'; end if;
    if new.equipment_id is not null then
      select site_id, status into v_equipment_site, v_equipment_status from public.equipments where id = new.equipment_id and client_id = new.client_id;
      if not found then raise exception 'L’équipement ne correspond pas au client sélectionné.' using errcode = '23503'; end if;
      if v_equipment_status = 'retire' then raise exception 'Un équipement retiré ne peut pas être planifié.' using errcode = '23514'; end if;
      if v_equipment_site is not null and v_equipment_site <> new.site_id then raise exception 'Le site de l’équipement ne correspond pas au site de l’intervention.' using errcode = '23514'; end if;
    end if;
  end if;

  if new.assigned_technician_id is not null then
    select p.actif, exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'technicien'::public.app_role)
    into v_tech_active, v_tech_role from public.profiles p where p.id = new.assigned_technician_id;
    if not coalesce(v_tech_active, false) or not coalesce(v_tech_role, false) then
      raise exception 'Le technicien doit avoir un profil actif et le rôle technicien.' using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    v_actor_is_admin := public.has_role(auth.uid(), 'admin'::public.app_role);
    v_actor_is_secretary := public.has_role(auth.uid(), 'secretaire'::public.app_role);
    v_actor_is_technician := public.has_role(auth.uid(), 'technicien'::public.app_role);
    if new.status in ('confirmee','annulee') and not (v_actor_is_admin or v_actor_is_secretary) then
      raise exception 'Seuls les administrateurs et secrétaires peuvent confirmer ou annuler.' using errcode = '42501';
    end if;
    if new.status in ('en_route','en_cours','en_attente','terminee')
       and not (v_actor_is_admin or v_actor_is_secretary or (v_actor_is_technician and new.assigned_technician_id = auth.uid())) then
      raise exception 'Cette transition est réservée au technicien affecté ou au personnel habilité.' using errcode = '42501';
    end if;
  end if;

  if new.status not in ('terminee','annulee') then
    for v_lock_key in
      select resource_key
      from unnest(array_remove(array[
        case when new.assigned_technician_id is not null then 'technician:' || new.assigned_technician_id::text end,
        case when new.equipment_id is not null then 'equipment:' || new.equipment_id::text end
      ], null)) as resources(resource_key)
      order by resource_key
    loop
      perform pg_advisory_xact_lock(hashtextextended(v_lock_key, 0));
    end loop;

    if new.assigned_technician_id is not null and exists (
      select 1 from public.interventions i
      where i.id <> new.id and i.assigned_technician_id = new.assigned_technician_id
        and i.status not in ('terminee','annulee')
        and tstzrange(i.planned_start, i.planned_end, '[)') && tstzrange(new.planned_start, new.planned_end, '[)')
    ) then raise exception 'Ce technicien possède déjà une intervention sur ce créneau.' using errcode = '23P01'; end if;

    if new.equipment_id is not null and exists (
      select 1 from public.interventions i
      where i.id <> new.id and i.equipment_id = new.equipment_id
        and i.status not in ('terminee','annulee')
        and tstzrange(i.planned_start, i.planned_end, '[)') && tstzrange(new.planned_start, new.planned_end, '[)')
    ) then raise exception 'Cet équipement est déjà réservé sur ce créneau.' using errcode = '23P01'; end if;
  end if;

  if new.status = 'en_cours' and new.started_at is null then new.started_at := now(); end if;
  if new.status = 'terminee' and new.completed_at is null then new.completed_at := now(); end if;
  if new.status <> 'terminee' then new.completed_at := null; end if;
  new.updated_at := now();
  return new;
end;
$function$;

revoke all on function private.prepare_intervention() from public, anon, authenticated, service_role;
commit;
