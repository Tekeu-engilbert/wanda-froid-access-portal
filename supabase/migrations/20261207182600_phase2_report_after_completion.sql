-- Autoriser le technicien affecté à créer le rapport même après clôture opérationnelle.
drop policy if exists intervention_reports_insert_assigned_technician on public.intervention_reports;
create policy intervention_reports_insert_assigned_technician on public.intervention_reports for insert to authenticated
with check ((select public.is_profile_active()) and status = 'brouillon' and created_by = (select auth.uid()) and exists (
 select 1 from public.interventions i where i.id = intervention_reports.intervention_id
 and i.assigned_technician_id = (select auth.uid()) and i.status in ('en_route','en_cours','en_attente','terminee')
 and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
));