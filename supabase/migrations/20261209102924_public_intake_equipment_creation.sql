alter table public.public_intake_workflows
  add column if not exists matched_equipment_id uuid;

alter table public.public_intake_workflows
  add constraint public_intake_workflows_matched_equipment_fk
  foreign key (matched_equipment_id) references public.equipments(id) on delete set null;

create or replace function public.create_equipment_from_public_intake_request(
  p_request_id uuid,
  p_category text,
  p_designation text
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_workflow public.public_intake_workflows%rowtype;
  v_request public.public_intake_requests%rowtype;
  v_equipment_id uuid;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(), 'admin'::public.app_role)
             or public.has_role(auth.uid(), 'secretaire'::public.app_role)) then
    raise exception 'Accès réservé au personnel actif habilité.' using errcode = '42501';
  end if;

  if p_request_id is null
     or p_category is null
     or p_category not in ('Climatisation','Chambre froide','Vitrine réfrigérée','Groupe frigorifique','Pompe à chaleur','Autre')
     or length(trim(coalesce(p_designation,''))) < 2
     or length(trim(coalesce(p_designation,''))) > 180 then
    raise exception 'Sélectionnez une catégorie et vérifiez la désignation de l’équipement.' using errcode = '22023';
  end if;

  select * into v_request from public.public_intake_requests where id = p_request_id for update;
  if not found then raise exception 'Demande publique introuvable.' using errcode = 'P0002'; end if;

  select * into v_workflow from public.public_intake_workflows where request_id = p_request_id for update;
  if not found or v_workflow.matched_client_id is null or v_workflow.matched_site_id is null then
    raise exception 'Rattachez d’abord la demande à un client et à un site ERP.' using errcode = '23514';
  end if;
  if v_workflow.qualification_status = 'sans_suite' then
    raise exception 'Une demande classée sans suite ne peut pas créer d’équipement.' using errcode = '23514';
  end if;

  if v_workflow.matched_equipment_id is not null then
    return jsonb_build_object('request_id', p_request_id, 'equipment_id', v_workflow.matched_equipment_id, 'already_created', true);
  end if;

  if not exists (
    select 1 from public.client_sites s
    where s.id = v_workflow.matched_site_id and s.client_id = v_workflow.matched_client_id and s.status = 'actif'
  ) then
    raise exception 'Le site associé est introuvable, inactif ou ne correspond pas au client.' using errcode = '23514';
  end if;

  insert into public.equipments (
    client_id, site_id, category, designation, brand, model, notes
  ) values (
    v_workflow.matched_client_id,
    v_workflow.matched_site_id,
    p_category,
    trim(p_designation),
    nullif(trim(coalesce(v_request.equipment_brand,'')), ''),
    nullif(trim(coalesce(v_request.equipment_model,'')), ''),
    concat('Créé après vérification humaine depuis la demande publique ', p_request_id::text,
      case when v_request.symptoms is not null then E'\nSymptômes déclarés : ' || v_request.symptoms else '' end)
  ) returning id into v_equipment_id;

  update public.public_intake_workflows
  set matched_equipment_id = v_equipment_id, updated_at = now()
  where request_id = p_request_id;

  insert into public.public_intake_workflow_events(request_id, actor_id, event_type, details)
  values (p_request_id, auth.uid(), 'equipement_cree_depuis_demande',
    jsonb_build_object('client_id', v_workflow.matched_client_id, 'site_id', v_workflow.matched_site_id, 'equipment_id', v_equipment_id));

  return jsonb_build_object('request_id', p_request_id, 'equipment_id', v_equipment_id, 'already_created', false);
end;
$function$;

revoke all on function public.create_equipment_from_public_intake_request(uuid, text, text) from public, anon;
grant execute on function public.create_equipment_from_public_intake_request(uuid, text, text) to authenticated;
