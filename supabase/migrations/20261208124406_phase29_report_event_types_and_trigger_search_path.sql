-- Phase 29: allow the report lifecycle events written by the audit trigger.
alter table public.intervention_events
  drop constraint if exists intervention_events_event_type_check;

alter table public.intervention_events
  add constraint intervention_events_event_type_check
  check (
    event_type = any (array[
      'created'::text,
      'updated'::text,
      'status_changed'::text,
      'assigned'::text,
      'rapport_brouillon_cree'::text,
      'rapport_brouillon'::text,
      'rapport_soumis'::text,
      'rapport_valide'::text,
      'rapport_a_corriger'::text
    ])
  );

create or replace function private.log_intervention_report_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' and new.status = 'brouillon' then
    insert into public.intervention_events(intervention_id, actor_id, event_type, details)
    values (
      new.intervention_id,
      auth.uid(),
      'rapport_brouillon_cree',
      pg_catalog.jsonb_build_object('report_id', new.id, 'reference', new.reference)
    );
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.intervention_events(
      intervention_id, actor_id, event_type, old_status, new_status, details
    )
    values (
      new.intervention_id,
      auth.uid(),
      'rapport_' || new.status,
      old.status,
      new.status,
      pg_catalog.jsonb_build_object(
        'report_id', new.id,
        'reference', new.reference,
        'review_note', case when new.status = 'a_corriger' then new.review_note else null end
      )
    );
  end if;
  return new;
end;
$function$;

revoke all on function private.log_intervention_report_status()
  from public, anon, authenticated, service_role;
