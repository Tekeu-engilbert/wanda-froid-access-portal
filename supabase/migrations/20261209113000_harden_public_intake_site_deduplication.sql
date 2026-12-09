create or replace function public.create_site_from_public_intake_request(
  p_request_id uuid,
  p_site_name text,
  p_address text,
  p_city text
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_workflow public.public_intake_workflows%rowtype;
  v_request public.public_intake_requests%rowtype;
  v_site_id uuid;
  v_existing_site_id uuid;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(), 'admin'::public.app_role)
             or public.has_role(auth.uid(), 'secretaire'::public.app_role)) then
    raise exception 'Accès réservé au personnel actif habilité.' using errcode = '42501';
  end if;

  if p_request_id is null
     or length(trim(coalesce(p_site_name, ''))) < 2
     or length(trim(coalesce(p_site_name, ''))) > 160
     or length(trim(coalesce(p_address, ''))) < 5
     or length(trim(coalesce(p_city, ''))) < 2 then
    raise exception 'Le nom du site, son adresse précise et sa ville sont obligatoires.' using errcode = '22023';
  end if;

  select * into v_request from public.public_intake_requests where id = p_request_id for update;
  if not found then raise exception 'Demande publique introuvable.' using errcode = 'P0002'; end if;

  select * into v_workflow from public.public_intake_workflows where request_id = p_request_id for update;
  if not found or v_workflow.matched_client_id is null then
    raise exception 'Rattachez d’abord cette demande à un client ERP.' using errcode = '23514';
  end if;
  if v_workflow.qualification_status = 'sans_suite' then
    raise exception 'Une demande classée sans suite ne peut pas créer de site.' using errcode = '23514';
  end if;

  if v_workflow.matched_site_id is not null then
    return jsonb_build_object('request_id', p_request_id, 'client_id', v_workflow.matched_client_id,
      'site_id', v_workflow.matched_site_id, 'already_created', true);
  end if;

  select id into v_existing_site_id
  from public.client_sites
  where client_id = v_workflow.matched_client_id
    and status = 'actif'
    and lower(trim(address)) = lower(trim(p_address))
    and lower(trim(city)) = lower(trim(p_city))
  order by created_at desc
  limit 1;

  if v_existing_site_id is not null then
    v_site_id := v_existing_site_id;
  else
    insert into public.client_sites (
      client_id, name, address, city, contact_name, contact_phone
    ) values (
      v_workflow.matched_client_id, trim(p_site_name), trim(p_address), trim(p_city),
      nullif(trim(v_request.contact_name), ''), nullif(trim(v_request.phone), '')
    ) returning id into v_site_id;
  end if;

  update public.public_intake_workflows
  set matched_site_id = v_site_id, updated_at = now()
  where request_id = p_request_id;

  insert into public.public_intake_workflow_events(request_id, actor_id, event_type, details)
  values (p_request_id, auth.uid(),
    case when v_existing_site_id is not null then 'site_existant_rattache' else 'site_cree_depuis_demande' end,
    jsonb_build_object('client_id', v_workflow.matched_client_id, 'site_id', v_site_id));

  return jsonb_build_object('request_id', p_request_id, 'client_id', v_workflow.matched_client_id,
    'site_id', v_site_id, 'already_created', v_existing_site_id is not null);
end;
$function$;
