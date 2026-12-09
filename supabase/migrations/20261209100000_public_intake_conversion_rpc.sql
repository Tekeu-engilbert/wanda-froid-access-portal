-- WANDA FROID — conversion contrôlée d'une demande publique vers le référentiel ERP
begin;

create or replace function public.convert_public_intake_request(
  p_request_id uuid,
  p_existing_client_id uuid default null,
  p_create_client boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_request public.public_intake_requests%rowtype;
  v_workflow public.public_intake_workflows%rowtype;
  v_client_id uuid;
  v_quote_id uuid;
  v_client_name text;
  v_duplicate_id uuid;
  v_quote_subject text;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(), 'admin'::public.app_role)
             or public.has_role(auth.uid(), 'secretaire'::public.app_role)) then
    raise exception 'Accès réservé au personnel actif habilité.' using errcode = '42501';
  end if;

  if p_request_id is null or (p_existing_client_id is null and not coalesce(p_create_client, false))
     or (p_existing_client_id is not null and coalesce(p_create_client, false)) then
    raise exception 'Choisissez un client existant ou confirmez la création d’un nouveau client.' using errcode = '22023';
  end if;

  select * into v_request
  from public.public_intake_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Demande publique introuvable.' using errcode = 'P0002';
  end if;

  select * into v_workflow
  from public.public_intake_workflows
  where request_id = p_request_id
  for update;

  if found and v_workflow.matched_client_id is not null then
    if p_existing_client_id is not null and p_existing_client_id <> v_workflow.matched_client_id then
      raise exception 'Cette demande est déjà rattachée à un autre client.' using errcode = '23505';
    end if;
    v_client_id := v_workflow.matched_client_id;
    v_quote_id := v_workflow.created_quote_id;
    return jsonb_build_object(
      'request_id', p_request_id,
      'client_id', v_client_id,
      'quote_id', v_quote_id,
      'already_converted', true
    );
  end if;

  if p_existing_client_id is not null then
    select id into v_client_id
    from public.clients
    where id = p_existing_client_id and status = 'actif';
    if v_client_id is null then
      raise exception 'Le client sélectionné est introuvable ou archivé.' using errcode = '23503';
    end if;
  else
    if length(trim(v_request.phone)) < 3 then
      raise exception 'Le numéro de téléphone est insuffisant pour créer une fiche client.' using errcode = '22023';
    end if;

    select c.id into v_duplicate_id
    from public.clients c
    where c.status = 'actif'
      and (
        regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g') =
          regexp_replace(coalesce(v_request.phone, ''), '[^0-9]', '', 'g')
        or (
          nullif(lower(trim(v_request.email)), '') is not null
          and lower(trim(coalesce(c.email, ''))) = lower(trim(v_request.email))
        )
      )
    order by c.created_at desc
    limit 1;

    if v_duplicate_id is not null then
      raise exception 'Un client actif semble déjà exister avec ce téléphone ou cet e-mail. Recherchez-le puis rattachez la demande.' using errcode = '23505';
    end if;

    v_client_name := coalesce(nullif(trim(v_request.company), ''), nullif(trim(v_request.contact_name), ''));
    if v_client_name is null then
      raise exception 'Le nom du client est obligatoire.' using errcode = '22023';
    end if;

    insert into public.clients (
      client_type, display_name, legal_name, contact_name, email, phone,
      billing_city, notes, created_by
    ) values (
      case when v_request.client_type = 'professionnel' then 'professionnel' else 'particulier' end,
      left(v_client_name, 180),
      nullif(left(trim(coalesce(v_request.company, '')), 180), ''),
      nullif(left(trim(v_request.contact_name), 180), ''),
      nullif(lower(trim(v_request.email)), ''),
      trim(v_request.phone),
      nullif(left(trim(coalesce(v_request.city, '')), 120), ''),
      'Fiche créée depuis la demande publique ' || v_request.id::text || E'\n' || left(v_request.message, 2000),
      auth.uid()
    ) returning id into v_client_id;
  end if;

  if v_request.request_type = 'devis' then
    v_quote_subject := left('Demande de devis — ' || coalesce(nullif(trim(v_request.equipment), ''), v_request.contact_name), 220);
    insert into public.quotes (client_id, subject, description, internal_notes)
    values (
      v_client_id,
      v_quote_subject,
      left(v_request.message, 10000),
      'Brouillon généré depuis la demande publique ' || v_request.id::text || '. À vérifier et compléter avant envoi.'
    ) returning id into v_quote_id;
  end if;

  if v_workflow.request_id is null then
    insert into public.public_intake_workflows(request_id, qualification_status, matched_client_id, created_quote_id, qualified_at, qualified_by)
    values (p_request_id, 'qualifiee', v_client_id, v_quote_id, now(), auth.uid());
  else
    update public.public_intake_workflows
    set qualification_status = 'qualifiee',
        matched_client_id = v_client_id,
        created_quote_id = coalesce(created_quote_id, v_quote_id),
        qualified_at = now(),
        qualified_by = auth.uid(),
        updated_at = now()
    where request_id = p_request_id;
  end if;

  insert into public.public_intake_workflow_events(request_id, actor_id, event_type, details)
  values (
    p_request_id,
    auth.uid(),
    case when p_existing_client_id is null then 'client_cree_depuis_demande' else 'client_existant_rattache' end,
    jsonb_build_object('client_id', v_client_id, 'quote_id', v_quote_id, 'request_type', v_request.request_type)
  );

  return jsonb_build_object(
    'request_id', p_request_id,
    'client_id', v_client_id,
    'quote_id', v_quote_id,
    'already_converted', false
  );
end;
$function$;

revoke all on function public.convert_public_intake_request(uuid, uuid, boolean) from public, anon;
grant execute on function public.convert_public_intake_request(uuid, uuid, boolean) to authenticated;

commit;
