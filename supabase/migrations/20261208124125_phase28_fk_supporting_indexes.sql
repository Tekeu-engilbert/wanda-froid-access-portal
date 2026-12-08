-- Phase 28: add indexes supporting foreign-key joins and referential checks.
create index if not exists commercial_document_versions_created_by_idx
  on public.commercial_document_versions (created_by);

create index if not exists contract_visit_interventions_created_by_idx
  on public.contract_visit_interventions (created_by);
create index if not exists contract_visit_interventions_equipment_id_idx
  on public.contract_visit_interventions (equipment_id);
create index if not exists contract_visit_interventions_site_id_idx
  on public.contract_visit_interventions (site_id);
create index if not exists contract_visit_interventions_technician_id_idx
  on public.contract_visit_interventions (technician_id);

create index if not exists intervention_operational_costs_updated_by_idx
  on public.intervention_operational_costs (updated_by);

create index if not exists intervention_part_usages_cancelled_by_idx
  on public.intervention_part_usages (cancelled_by);
create index if not exists intervention_part_usages_created_by_idx
  on public.intervention_part_usages (created_by);

create index if not exists invoice_items_source_usage_id_idx
  on public.invoice_items (source_usage_id);
create index if not exists invoices_archived_by_idx
  on public.invoices (archived_by);
create index if not exists quotes_archived_by_idx
  on public.quotes (archived_by);

create index if not exists spare_part_stock_movements_created_by_idx
  on public.spare_part_stock_movements (created_by);
create index if not exists spare_parts_created_by_idx
  on public.spare_parts (created_by);
create index if not exists technician_absences_created_by_idx
  on public.technician_absences (created_by);
create index if not exists technician_cost_rate_history_recorded_by_idx
  on public.technician_cost_rate_history (recorded_by);
create index if not exists technician_cost_rates_updated_by_idx
  on public.technician_cost_rates (updated_by);
create index if not exists technician_overtime_premium_history_created_by_idx
  on public.technician_overtime_premium_history (created_by);
