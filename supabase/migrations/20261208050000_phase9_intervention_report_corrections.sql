alter table public.intervention_reports add column if not exists review_note text;
alter table public.intervention_reports drop constraint if exists intervention_reports_status_check;
alter table public.intervention_reports add constraint intervention_reports_status_check check (status = any (array['brouillon','soumis','a_corriger','valide']::text[]));

drop policy if exists intervention_reports_review on public.intervention_reports;
create policy intervention_reports_review on public.intervention_reports for update to authenticated
using ((select public.is_profile_active()) and status = 'soumis' and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))))
with check ((select public.is_profile_active()) and status in ('valide','a_corriger') and reviewed_by = (select auth.uid()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))));

drop policy if exists intervention_reports_update_draft on public.intervention_reports;
create policy intervention_reports_update_draft on public.intervention_reports for update to authenticated
using ((select public.is_profile_active()) and status in ('brouillon','a_corriger') and created_by = (select auth.uid()) and exists (select 1 from public.interventions i where i.id = intervention_reports.intervention_id and i.assigned_technician_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))))
with check ((select public.is_profile_active()) and status in ('brouillon','a_corriger','soumis') and created_by = (select auth.uid()) and exists (select 1 from public.interventions i where i.id = intervention_reports.intervention_id and i.assigned_technician_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))));

create or replace function private.prepare_intervention_report()
returns trigger language plpgsql set search_path = pg_catalog, public as $function$
begin
  if tg_op = 'INSERT' then
    new.reference := 'RAP-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.intervention_report_reference_seq')::text, 6, '0');
    new.created_by := auth.uid(); new.status := 'brouillon';
  else
    if new.id is distinct from old.id or new.intervention_id is distinct from old.intervention_id or new.reference is distinct from old.reference or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
      raise exception 'Les liens et la référence du rapport sont immuables.' using errcode = '23514';
    end if;
    if old.status = 'valide' then raise exception 'Un rapport validé est définitif.' using errcode = '23514'; end if;
    if old.status = 'soumis' and not (new.status in ('valide','a_corriger') and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role)))) then
      raise exception 'Un rapport soumis doit être traité par le secrétariat.' using errcode = '23514';
    end if;
    if old.status = 'a_corriger' and new.status not in ('a_corriger','soumis') then raise exception 'Le technicien doit corriger puis resoumettre le rapport.' using errcode = '23514'; end if;
    if old.status = 'brouillon' and new.status = 'valide' then raise exception 'Le rapport doit être soumis avant validation.' using errcode = '23514'; end if;
  end if;
  if new.arrival_time is not null and new.departure_time is not null and new.departure_time <= new.arrival_time then raise exception 'L’heure de départ doit être postérieure à l’arrivée.' using errcode = '23514'; end if;
  if new.status = 'soumis' then
    if length(btrim(coalesce(new.technician_name,''))) < 2 or length(btrim(coalesce(new.findings,''))) < 10 or length(btrim(coalesce(new.work_done,''))) < 10 or new.arrival_time is null or new.departure_time is null then
      raise exception 'Renseignez le technicien, les horaires, le constat et les travaux avant de soumettre.' using errcode = '23514';
    end if;
    if tg_op = 'INSERT' or old.status in ('brouillon','a_corriger') then new.submitted_at := now(); if tg_op = 'UPDATE' and old.status = 'a_corriger' then new.review_note := null; end if; end if;
  end if;
  if tg_op = 'UPDATE' and new.status in ('valide','a_corriger') and old.status = 'soumis' then
    if new.status = 'a_corriger' and length(btrim(coalesce(new.review_note,''))) < 5 then raise exception 'Précisez les corrections attendues (5 caractères minimum).' using errcode = '23514'; end if;
    new.reviewed_by := auth.uid(); new.reviewed_at := now();
  end if;
  new.updated_at := now(); return new;
end; $function$;

create or replace function private.log_intervention_report_status()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $function$
begin
  if tg_op = 'INSERT' then
    insert into public.intervention_events(intervention_id, actor_id, event_type, details) values (new.intervention_id, auth.uid(), 'rapport_brouillon_cree', jsonb_build_object('report_id', new.id, 'reference', new.reference));
  elsif new.status is distinct from old.status then
    insert into public.intervention_events(intervention_id, actor_id, event_type, old_status, new_status, details)
    values (new.intervention_id, auth.uid(), 'rapport_' || new.status, old.status, new.status, jsonb_build_object('report_id', new.id, 'reference', new.reference, 'review_note', case when new.status = 'a_corriger' then new.review_note else null end));
  end if;
  return new;
end; $function$;
revoke all on function private.log_intervention_report_status() from public, anon, authenticated;
drop trigger if exists intervention_report_status_audit on public.intervention_reports;
create trigger intervention_report_status_audit after insert or update on public.intervention_reports for each row execute function private.log_intervention_report_status();
