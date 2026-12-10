create or replace function public.link_equipment_to_public_intake_request(
  p_request_id uuid,
  p_equipment_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_workflow public.public_intake_workflows%rowtype;
  v_equipment public.equipments%rowtype;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(), 'admin'::public.app_role)
             or public.has_role(auth.uid(), 'secretaire'::public.app_role)) then
    raise exception 'Accès réservé au personnel actif habilité.' using errcode = '42501';
  end if;
  if p_request_id is null or p_equipment_id is null then
    raise exception 'La demande et l’équipement sont obligatoires.' using errcode = '22023';
  end if;
  select * into v_workflow from public.public_intake_workflows where request_id = p_request_id for update;
  if not found or v_workflow.matched_client_id is null or v_workflow.matched_site_id is null then
    raise exception 'Rattachez d’abord la demande à un client et à un site ERP.' using errcode = '23514';
  end if;
  if v_workflow.qualification_status = 'sans_suite' then
    raise exception 'Une demande classée sans suite ne peut pas être liée à un équipement.' using errcode = '23514';
  end if;
  if v_workflow.matched_equipment_id is not null then
    return jsonb_build_object('request_id', p_request_id, 'equipment_id', v_workflow.matched_equipment_id, 'already_linked', true);
  end if;
  select * into v_equipment from public.equipments
  where id = p_equipment_id and client_id = v_workflow.matched_client_id
    and site_id = v_workflow.matched_site_id and status <> 'retire';
  if not found then
    raise exception 'Cet équipement n’appartient pas au client et au site de la demande, ou il est retiré.' using errcode = '23514';
  end if;
  update public.public_intake_workflows set matched_equipment_id = v_equipment.id, updated_at = now()
  where request_id = p_request_id;
  insert into public.public_intake_workflow_events(request_id, actor_id, event_type, details)
  values (p_request_id, auth.uid(), 'equipement_existant_rattache',
    jsonb_build_object('equipment_id', v_equipment.id, 'asset_code', v_equipment.asset_code));
  return jsonb_build_object('request_id', p_request_id, 'equipment_id', v_equipment.id, 'already_linked', false);
end;
$function$;
revoke all on function public.link_equipment_to_public_intake_request(uuid, uuid) from public, anon;
grant execute on function public.link_equipment_to_public_intake_request(uuid, uuid) to authenticated;
