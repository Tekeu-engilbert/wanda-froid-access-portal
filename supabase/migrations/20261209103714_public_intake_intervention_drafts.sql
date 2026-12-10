create table if not exists public.public_intake_intervention_drafts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.public_intake_requests(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  site_id uuid not null,
  equipment_id uuid,
  title text not null check (char_length(btrim(title)) between 3 and 180),
  description text,
  intervention_type text not null check (intervention_type in ('depannage','diagnostic','maintenance_preventive','installation','controle','autre')),
  urgency text not null check (urgency in ('normale','urgente','critique')),
  preferred_timing text,
  status text not null default 'brouillon' check (status = 'brouillon'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_intake_intervention_drafts_site_client_fk foreign key (site_id,client_id) references public.client_sites(id,client_id) on delete restrict,
  constraint public_intake_intervention_drafts_equipment_client_fk foreign key (equipment_id,client_id) references public.equipments(id,client_id) on delete restrict
);
create index if not exists public_intake_intervention_drafts_client_site_idx on public.public_intake_intervention_drafts(client_id,site_id);
alter table public.public_intake_intervention_drafts enable row level security;
create policy public_intake_intervention_drafts_staff_read on public.public_intake_intervention_drafts for select to authenticated using (public.is_profile_active() and (public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'secretaire'::public.app_role)));
create policy public_intake_intervention_drafts_staff_insert on public.public_intake_intervention_drafts for insert to authenticated with check (public.is_profile_active() and created_by=(select auth.uid()) and (public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'secretaire'::public.app_role)));
create policy public_intake_intervention_drafts_staff_update on public.public_intake_intervention_drafts for update to authenticated using (public.is_profile_active() and (public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'secretaire'::public.app_role))) with check (public.is_profile_active() and (public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'secretaire'::public.app_role)));
grant select,insert,update on public.public_intake_intervention_drafts to authenticated;
revoke all on public.public_intake_intervention_drafts from anon;

create or replace function public.create_public_intake_intervention_draft(p_request_id uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $function$
declare
  v_request public.public_intake_requests%rowtype;
  v_workflow public.public_intake_workflows%rowtype;
  v_draft public.public_intake_intervention_drafts%rowtype;
  v_title text;
  v_type text;
  v_urgency text;
  v_description text;
begin
  if auth.uid() is null or not public.is_profile_active() or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Accès réservé au personnel actif habilité.' using errcode='42501';
  end if;
  select * into v_request from public.public_intake_requests where id=p_request_id for update;
  if not found then raise exception 'Demande publique introuvable.' using errcode='P0002'; end if;
  select * into v_workflow from public.public_intake_workflows where request_id=p_request_id for update;
  if not found or v_workflow.matched_client_id is null or v_workflow.matched_site_id is null then
    raise exception 'Rattachez d’abord la demande à un client et à un site ERP.' using errcode='23514';
  end if;
  if v_workflow.qualification_status='sans_suite' then raise exception 'Une demande classée sans suite ne peut pas créer de brouillon.' using errcode='23514'; end if;
  if v_request.request_type='devis' then raise exception 'Une demande de devis doit suivre le parcours devis, pas le parcours intervention.' using errcode='23514'; end if;
  if not exists(select 1 from public.client_sites s where s.id=v_workflow.matched_site_id and s.client_id=v_workflow.matched_client_id and s.status='actif') then
    raise exception 'Le site ERP est inactif ou ne correspond pas au client.' using errcode='23514';
  end if;
  if v_workflow.matched_equipment_id is not null and not exists(select 1 from public.equipments e where e.id=v_workflow.matched_equipment_id and e.client_id=v_workflow.matched_client_id and e.site_id=v_workflow.matched_site_id and e.status<>'retire') then
    raise exception 'L’équipement rattaché ne correspond plus au client et au site.' using errcode='23514';
  end if;
  select * into v_draft from public.public_intake_intervention_drafts where request_id=p_request_id;
  if found then return jsonb_build_object('draft_id',v_draft.id,'already_created',true,'status',v_draft.status); end if;
  v_type:=case v_request.request_type when 'depannage' then 'depannage' when 'installation' then 'installation' when 'maintenance' then 'maintenance_preventive' else 'autre' end;
  v_urgency:=case v_request.urgency when 'activite_bloquee' then 'critique' when 'urgente' then 'urgente' else 'normale' end;
  v_title:=left(trim(coalesce(nullif(v_request.equipment,''),nullif(v_request.symptoms,''),'Intervention à qualifier')),180);
  if char_length(v_title)<3 then v_title:='Intervention à qualifier'; end if;
  v_description:=concat_ws(E'\\n\\n',nullif(trim(coalesce(v_request.symptoms,'')),''),nullif(trim(coalesce(v_request.message,'')),''),
    case when v_request.equipment_brand is not null or v_request.equipment_model is not null then 'Équipement déclaré : '||concat_ws(' ',nullif(v_request.equipment_brand,''),nullif(v_request.equipment_model,'')) end,
    case when v_request.installation_address is not null then 'Adresse déclarée : '||v_request.installation_address end);
  insert into public.public_intake_intervention_drafts(request_id,client_id,site_id,equipment_id,title,description,intervention_type,urgency,preferred_timing,created_by)
  values(p_request_id,v_workflow.matched_client_id,v_workflow.matched_site_id,v_workflow.matched_equipment_id,v_title,nullif(v_description,''),v_type,v_urgency,v_request.preferred_timing,auth.uid())
  returning * into v_draft;
  insert into public.public_intake_workflow_events(request_id,actor_id,event_type,details)
  values(p_request_id,auth.uid(),'brouillon_intervention_prepare',jsonb_build_object('draft_id',v_draft.id,'client_id',v_draft.client_id,'site_id',v_draft.site_id,'equipment_id',v_draft.equipment_id,'intervention_type',v_draft.intervention_type,'urgency',v_draft.urgency));
  return jsonb_build_object('draft_id',v_draft.id,'already_created',false,'status',v_draft.status);
end;
$function$;
revoke all on function public.create_public_intake_intervention_draft(uuid) from public,anon;
grant execute on function public.create_public_intake_intervention_draft(uuid) to authenticated;
