alter table public.public_intake_intervention_drafts
  drop constraint public_intake_intervention_drafts_status_check;

alter table public.public_intake_intervention_drafts
  add column intervention_id uuid,
  add constraint public_intake_intervention_drafts_status_check
    check (status in ('brouillon','planifiee')),
  add constraint public_intake_intervention_drafts_intervention_id_key unique (intervention_id),
  add constraint public_intake_intervention_drafts_intervention_id_fkey
    foreign key (intervention_id) references public.interventions(id) on delete restrict;

grant insert (
  client_id,site_id,equipment_id,title,description,intervention_type,urgency,
  status,planned_start,planned_end,assigned_technician_id,internal_notes
) on public.interventions to authenticated;

grant update (created_intervention_id,updated_at)
  on public.public_intake_workflows to authenticated;

create or replace function public.confirm_public_intake_intervention_draft(
  p_draft_id uuid,
  p_technician_id uuid,
  p_local_date date,
  p_start_time time,
  p_end_time time
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_actor uuid := auth.uid();
  v_draft public.public_intake_intervention_drafts%rowtype;
  v_workflow public.public_intake_workflows%rowtype;
  v_request public.public_intake_requests%rowtype;
  v_check jsonb;
  v_start timestamptz;
  v_end timestamptz;
  v_intervention public.interventions%rowtype;
begin
  if v_actor is null or not public.is_profile_active()
     or not (public.has_role(v_actor,'admin'::public.app_role)
          or public.has_role(v_actor,'secretaire'::public.app_role)) then
    raise exception 'Confirmation réservée à l’administration et au secrétariat actifs.'
      using errcode='42501';
  end if;
  if p_draft_id is null or p_technician_id is null or p_local_date is null
     or p_start_time is null or p_end_time is null or p_end_time <= p_start_time then
    raise exception 'Renseignez un technicien et un créneau valide sur une même journée.'
      using errcode='22023';
  end if;
  v_start := (p_local_date + p_start_time) at time zone 'Europe/Paris';
  v_end := (p_local_date + p_end_time) at time zone 'Europe/Paris';
  if (v_start at time zone 'Europe/Paris')::date <> p_local_date
     or (v_start at time zone 'Europe/Paris')::time <> p_start_time
     or (v_end at time zone 'Europe/Paris')::date <> p_local_date
     or (v_end at time zone 'Europe/Paris')::time <> p_end_time then
    raise exception 'Cette heure locale n’existe pas dans le fuseau Europe/Paris à cause du changement d’heure.'
      using errcode='22023';
  end if;
  if v_start <= now() then
    raise exception 'Impossible de planifier une intervention dans le passé.' using errcode='22023';
  end if;

  select * into v_draft from public.public_intake_intervention_drafts
  where id=p_draft_id for update;
  if not found then raise exception 'Brouillon d’intervention introuvable.' using errcode='P0002'; end if;

  select * into v_workflow from public.public_intake_workflows
  where request_id=v_draft.request_id for update;
  if not found then raise exception 'Workflow de la demande introuvable.' using errcode='P0002'; end if;

  if v_workflow.created_intervention_id is not null then
    return jsonb_build_object('intervention_id',v_workflow.created_intervention_id,'already_confirmed',true,'status','planifiee');
  end if;
  if v_draft.intervention_id is not null then
    return jsonb_build_object('intervention_id',v_draft.intervention_id,'already_confirmed',true,'status','planifiee');
  end if;
  if v_draft.status <> 'brouillon' then
    raise exception 'Ce brouillon n’est plus en attente de planification.' using errcode='23514';
  end if;

  select * into v_request from public.public_intake_requests
  where id=v_draft.request_id for update;
  if not found then raise exception 'Demande publique d’origine introuvable.' using errcode='P0002'; end if;
  if v_workflow.qualification_status='sans_suite' then
    raise exception 'Une demande classée sans suite ne peut pas être planifiée.' using errcode='23514';
  end if;
  if v_workflow.matched_client_id is distinct from v_draft.client_id
     or v_workflow.matched_site_id is distinct from v_draft.site_id
     or v_workflow.matched_equipment_id is distinct from v_draft.equipment_id then
    raise exception 'Les rattachements client, site ou équipement ont changé depuis la création du brouillon. Recréez le brouillon.'
      using errcode='23514';
  end if;
  if not exists (select 1 from public.clients c where c.id=v_draft.client_id and c.status='actif') then
    raise exception 'Le client doit être actif pour planifier une intervention.' using errcode='23514';
  end if;
  if not exists (select 1 from public.client_sites s where s.id=v_draft.site_id and s.client_id=v_draft.client_id and s.status='actif') then
    raise exception 'Le site doit être actif et appartenir au client.' using errcode='23514';
  end if;
  if v_draft.equipment_id is not null and not exists (
    select 1 from public.equipments e where e.id=v_draft.equipment_id
      and e.client_id=v_draft.client_id and e.site_id=v_draft.site_id and e.status <> 'retire'
  ) then
    raise exception 'L’équipement n’est plus actif sur le site associé.' using errcode='23514';
  end if;

  v_check := public.check_technician_assignment_availability(p_technician_id,v_start,v_end);
  if coalesce((v_check->>'available')::boolean,false) is not true then
    raise exception 'Créneau refusé : %',coalesce(v_check->>'reason','disponibilité non confirmée.') using errcode='23P01';
  end if;

  insert into public.interventions(
    client_id,site_id,equipment_id,title,description,intervention_type,urgency,
    status,planned_start,planned_end,assigned_technician_id,internal_notes
  ) values (
    v_draft.client_id,v_draft.site_id,v_draft.equipment_id,v_draft.title,v_draft.description,
    v_draft.intervention_type,v_draft.urgency,'planifiee',v_start,v_end,p_technician_id,
    'Créée depuis la demande publique '||v_request.id::text
  ) returning * into v_intervention;

  update public.public_intake_intervention_drafts
  set status='planifiee',intervention_id=v_intervention.id,updated_at=now()
  where id=v_draft.id;
  update public.public_intake_workflows
  set created_intervention_id=v_intervention.id,updated_at=now()
  where id=v_workflow.id;

  insert into public.public_intake_workflow_events(request_id,actor_id,event_type,details)
  values (v_draft.request_id,v_actor,'intervention_planifiee',
    jsonb_build_object('draft_id',v_draft.id,'intervention_id',v_intervention.id,
      'reference',v_intervention.reference,'technician_id',p_technician_id,
      'planned_start',v_start,'planned_end',v_end));

  return jsonb_build_object('intervention_id',v_intervention.id,'reference',v_intervention.reference,
    'already_confirmed',false,'status',v_intervention.status,
    'planned_start',v_intervention.planned_start,'planned_end',v_intervention.planned_end,
    'technician_id',v_intervention.assigned_technician_id);
end;
$function$;

revoke all on function public.confirm_public_intake_intervention_draft(uuid,uuid,date,time,time) from public,anon;
grant execute on function public.confirm_public_intake_intervention_draft(uuid,uuid,date,time,time) to authenticated;