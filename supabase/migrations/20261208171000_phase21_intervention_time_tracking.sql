begin;
alter table public.intervention_reports
  add column if not exists break_minutes integer not null default 0,
  add column if not exists overtime_minutes integer not null default 0,
  add column if not exists billable_minutes integer;
alter table public.intervention_reports
  drop constraint if exists intervention_reports_break_minutes_check,
  add constraint intervention_reports_break_minutes_check check (break_minutes >= 0),
  drop constraint if exists intervention_reports_overtime_minutes_check,
  add constraint intervention_reports_overtime_minutes_check check (overtime_minutes >= 0),
  drop constraint if exists intervention_reports_billable_minutes_check,
  add constraint intervention_reports_billable_minutes_check check (billable_minutes is null or billable_minutes >= 0);
comment on column public.intervention_reports.break_minutes is 'Durée totale des pauses en minutes, saisie par le technicien.';
comment on column public.intervention_reports.overtime_minutes is 'Durée des heures supplémentaires incluse dans la durée de présence, en minutes.';
comment on column public.intervention_reports.billable_minutes is 'Durée facturable validée en minutes; NULL signifie durée travaillée nette des pauses.';
commit;