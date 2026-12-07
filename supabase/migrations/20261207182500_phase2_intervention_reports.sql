-- WANDA FROID — Rapports terrain / bons d'intervention
begin;
create sequence if not exists public.intervention_report_reference_seq;
create table if not exists public.intervention_reports (
 id uuid primary key default gen_random_uuid(),
 intervention_id uuid not null unique references public.interventions(id) on delete restrict,
 reference text not null unique,
 status text not null default 'brouillon' check (status in ('brouillon','soumis','valide')),
 visit_date date not null default current_date,
 arrival_time time, departure_time time, technician_name text,
 findings text not null default '', work_done text not null default '',
 measurements jsonb not null default '{}'::jsonb,
 parts_used text not null default '',
 refrigerant_added_kg numeric(12,3) not null default 0 check (refrigerant_added_kg >= 0),
 refrigerant_recovered_kg numeric(12,3) not null default 0 check (refrigerant_recovered_kg >= 0),
 follow_up text, recommendations text, client_contact_name text, client_comment text,
 created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
 submitted_at timestamptz, reviewed_by uuid references auth.users(id) on delete restrict,
 reviewed_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint intervention_reports_time_order check (arrival_time is null or departure_time is null or departure_time > arrival_time),
 constraint intervention_reports_measurements_object check (jsonb_typeof(measurements) = 'object')
);
create index if not exists intervention_reports_status_idx on public.intervention_reports(status, updated_at desc);
alter table public.intervention_reports enable row level security;
create policy intervention_reports_read_staff on public.intervention_reports for select to authenticated
using ((select public.is_profile_active()) and exists (
 select 1 from public.interventions i where i.id = intervention_reports.intervention_id and (
 (select public.has_role((select auth.uid()), 'admin'::public.app_role))
 or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
 or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
 or ((select public.has_role((select auth.uid()), 'technicien'::public.app_role)) and i.assigned_technician_id = (select auth.uid()))
)));
create policy intervention_reports_insert_assigned_technician on public.intervention_reports for insert to authenticated
with check ((select public.is_profile_active()) and status = 'brouillon' and created_by = (select auth.uid()) and exists (
 select 1 from public.interventions i where i.id = intervention_reports.intervention_id
 and i.assigned_technician_id = (select auth.uid()) and i.status in ('en_route','en_cours','en_attente','terminee')
 and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
));
create policy intervention_reports_update_draft on public.intervention_reports for update to authenticated
using ((select public.is_profile_active()) and status = 'brouillon' and created_by = (select auth.uid()) and exists (
 select 1 from public.interventions i where i.id = intervention_reports.intervention_id
 and i.assigned_technician_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
))
with check ((select public.is_profile_active()) and status in ('brouillon','soumis') and created_by = (select auth.uid()) and exists (
 select 1 from public.interventions i where i.id = intervention_reports.intervention_id
 and i.assigned_technician_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
));
create policy intervention_reports_review on public.intervention_reports for update to authenticated
using ((select public.is_profile_active()) and status = 'soumis' and (
 (select public.has_role((select auth.uid()), 'admin'::public.app_role))
 or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
))
with check ((select public.is_profile_active()) and status = 'valide' and reviewed_by = (select auth.uid()) and (
 (select public.has_role((select auth.uid()), 'admin'::public.app_role))
 or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
));
create or replace function private.prepare_intervention_report()
returns trigger language plpgsql security invoker set search_path = pg_catalog, public as $function$
begin
 if tg_op = 'INSERT' then
  new.reference := 'RAP-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.intervention_report_reference_seq')::text, 6, '0');
  new.created_by := auth.uid(); new.status := 'brouillon';
 else
  if new.id is distinct from old.id or new.intervention_id is distinct from old.intervention_id
   or new.reference is distinct from old.reference or new.created_by is distinct from old.created_by
   or new.created_at is distinct from old.created_at then
   raise exception 'Les liens et la référence du rapport sont immuables.' using errcode = '23514';
  end if;
  if old.status <> 'brouillon' and not (old.status = 'soumis' and new.status = 'valide' and (
   (select public.has_role((select auth.uid()), 'admin'::public.app_role))
   or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )) then raise exception 'Un rapport soumis ne peut plus être modifié.' using errcode = '23514'; end if;
  if old.status = 'brouillon' and new.status = 'valide' then raise exception 'Le rapport doit être soumis avant validation.' using errcode = '23514'; end if;
 end if;
 if new.arrival_time is not null and new.departure_time is not null and new.departure_time <= new.arrival_time then
  raise exception 'L’heure de départ doit être postérieure à l’arrivée.' using errcode = '23514';
 end if;
 if new.status = 'soumis' then
  if length(btrim(coalesce(new.technician_name,''))) < 2 or length(btrim(coalesce(new.findings,''))) < 10
   or length(btrim(coalesce(new.work_done,''))) < 10 or new.arrival_time is null or new.departure_time is null then
   raise exception 'Renseignez le technicien, les horaires, le constat et les travaux avant de soumettre.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and old.status = 'brouillon' then new.submitted_at := now(); end if;
 end if;
 if tg_op = 'UPDATE' and new.status = 'valide' and old.status = 'soumis' then
  new.reviewed_by := auth.uid(); new.reviewed_at := now();
 end if;
 new.updated_at := now(); return new;
end; $function$;
revoke all on function private.prepare_intervention_report() from public, anon, authenticated, service_role;
drop trigger if exists intervention_reports_prepare on public.intervention_reports;
create trigger intervention_reports_prepare before insert or update on public.intervention_reports for each row execute function private.prepare_intervention_report();
revoke all on public.intervention_reports from anon, authenticated;
grant select, insert, update on public.intervention_reports to authenticated;
grant usage, select on sequence public.intervention_report_reference_seq to authenticated;
commit;