-- Link one validated intervention report to one commercial quote draft.
-- No prices, tax rates, invoice numbers, sending, or payment state are generated here.

alter table public.quotes
  add column source_intervention_report_id uuid
  references public.intervention_reports(id) on delete restrict;

create unique index quotes_source_intervention_report_id_uidx
  on public.quotes(source_intervention_report_id)
  where source_intervention_report_id is not null;

create or replace function private.guard_quote_report_link()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
begin
  if tg_op = 'UPDATE'
     and new.source_intervention_report_id is distinct from old.source_intervention_report_id then
    raise exception 'Le rapport source associé au devis est immuable.'
      using errcode = '23514';
  end if;

  if new.source_intervention_report_id is not null and not exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id = new.source_intervention_report_id
      and r.status = 'valide'
      and i.id = new.intervention_id
      and i.client_id = new.client_id
  ) then
    raise exception 'Le rapport source doit être validé et appartenir à la même intervention et au même client.'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_quote_report_link() from public;
revoke all on function private.guard_quote_report_link() from anon;
revoke all on function private.guard_quote_report_link() from authenticated;

create trigger a_quotes_report_link_guard
before insert or update on public.quotes
for each row execute function private.guard_quote_report_link();

create or replace function public.create_quote_draft_from_validated_intervention_report(
  p_report_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_report public.intervention_reports%rowtype;
  v_intervention public.interventions%rowtype;
  v_quote_id uuid;
  v_description text;
begin
  if auth.uid() is null
     or not coalesce(public.is_profile_active(auth.uid()), false)
     or not (
       coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false)
       or coalesce(public.has_role(auth.uid(), 'secretaire'::public.app_role), false)
     ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  select r.* into v_report
  from public.intervention_reports r
  where r.id = p_report_id
  for update;

  if not found then
    raise exception 'Rapport d’intervention introuvable.';
  end if;
  if v_report.status <> 'valide' then
    raise exception 'Seul un rapport validé peut alimenter un devis brouillon.';
  end if;

  select i.* into v_intervention
  from public.interventions i
  where i.id = v_report.intervention_id
  for update;

  if not found then
    raise exception 'Intervention associée introuvable.';
  end if;
  if v_intervention.status <> 'terminee' then
    raise exception 'L’intervention doit être terminée avant le transfert commercial.';
  end if;
  if not exists (
    select 1 from public.clients c
    where c.id = v_intervention.client_id and c.status = 'actif'
  ) then
    raise exception 'Le client associé doit être actif.';
  end if;

  select q.id into v_quote_id
  from public.quotes q
  where q.source_intervention_report_id = p_report_id;

  if found then
    return v_quote_id;
  end if;

  v_description := concat_ws(E'\n\n',
    'Rapport source : ' || v_report.reference || ' — visite du ' || to_char(v_report.visit_date, 'DD/MM/YYYY'),
    case when nullif(btrim(v_report.findings), '') is not null then 'Constat : ' || btrim(v_report.findings) end,
    case when nullif(btrim(v_report.work_done), '') is not null then 'Travaux réalisés : ' || btrim(v_report.work_done) end,
    case when nullif(btrim(v_report.recommendations), '') is not null then 'Préconisations : ' || btrim(v_report.recommendations) end,
    case when nullif(btrim(v_report.follow_up), '') is not null then 'Suite à prévoir : ' || btrim(v_report.follow_up) end
  );

  insert into public.quotes (
    client_id,
    intervention_id,
    source_intervention_report_id,
    subject,
    description,
    currency,
    internal_notes
  ) values (
    v_intervention.client_id,
    v_intervention.id,
    p_report_id,
    left('Suite intervention ' || v_intervention.reference || ' — ' || v_intervention.title, 220),
    nullif(left(v_description, 10000), ''),
    'EUR',
    'Brouillon préparé depuis un rapport validé. Vérifier et compléter le chiffrage, les lignes, les taux de TVA et les mentions avant tout envoi.'
  )
  on conflict (source_intervention_report_id) where source_intervention_report_id is not null
  do nothing
  returning id into v_quote_id;

  if v_quote_id is null then
    select q.id into v_quote_id
    from public.quotes q
    where q.source_intervention_report_id = p_report_id;
  end if;

  if v_quote_id is null then
    raise exception 'Le devis brouillon n’a pas pu être créé.';
  end if;

  return v_quote_id;
end;
$function$;

revoke all on function public.create_quote_draft_from_validated_intervention_report(uuid) from public;
revoke all on function public.create_quote_draft_from_validated_intervention_report(uuid) from anon;
grant execute on function public.create_quote_draft_from_validated_intervention_report(uuid) to authenticated;
