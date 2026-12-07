-- Add covering indexes for foreign keys flagged by Supabase's performance advisor.
-- These indexes support joins and parent-row delete/update checks.
create index if not exists equipment_fluid_change_log_actor_id_idx
  on private.equipment_fluid_change_log (actor_id);
create index if not exists equipment_fluid_change_log_equipment_fluid_id_idx
  on private.equipment_fluid_change_log (equipment_fluid_id);
create index if not exists equipment_fluid_change_log_equipment_id_idx
  on private.equipment_fluid_change_log (equipment_id);
create index if not exists intervention_events_actor_id_idx
  on public.intervention_events (actor_id);
create index if not exists interventions_created_by_idx
  on public.interventions (created_by);
create index if not exists interventions_equipment_client_fk_idx
  on public.interventions (equipment_id, client_id);
create index if not exists interventions_site_client_fk_idx
  on public.interventions (site_id, client_id);
