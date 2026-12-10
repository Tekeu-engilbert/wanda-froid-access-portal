-- Phase 27: remove duplicate permissive policies and cache auth checks per statement.

drop policy if exists intervention_checklist_templates_manage on public.intervention_checklist_templates;
drop policy if exists intervention_checklist_templates_insert on public.intervention_checklist_templates;
create policy intervention_checklist_templates_insert on public.intervention_checklist_templates
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);
drop policy if exists intervention_checklist_templates_update on public.intervention_checklist_templates;
create policy intervention_checklist_templates_update on public.intervention_checklist_templates
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);
drop policy if exists intervention_checklist_templates_delete on public.intervention_checklist_templates;
create policy intervention_checklist_templates_delete on public.intervention_checklist_templates
for delete to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists intervention_reports_review on public.intervention_reports;
drop policy if exists intervention_reports_update_draft on public.intervention_reports;
drop policy if exists intervention_reports_update_scoped on public.intervention_reports;
create policy intervention_reports_update_scoped on public.intervention_reports
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (
      status = 'soumis'
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
      )
    )
    or (
      status = any (array['brouillon'::text, 'a_corriger'::text])
      and created_by = (select auth.uid())
      and exists (
        select 1 from public.interventions i
        where i.id = intervention_reports.intervention_id
          and i.assigned_technician_id = (select auth.uid())
          and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      )
    )
  )
)
with check (
  (select public.is_profile_active())
  and (
    (
      status = any (array['valide'::text, 'a_corriger'::text])
      and reviewed_by = (select auth.uid())
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
      )
    )
    or (
      status = any (array['brouillon'::text, 'a_corriger'::text, 'soumis'::text])
      and created_by = (select auth.uid())
      and exists (
        select 1 from public.interventions i
        where i.id = intervention_reports.intervention_id
          and i.assigned_technician_id = (select auth.uid())
          and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
      )
    )
  )
);

drop policy if exists spare_parts_read_staff on public.spare_parts;
drop policy if exists spare_parts_read_staff on public.spare_parts;
create policy spare_parts_read_staff on public.spare_parts
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
  )
);

drop policy if exists spare_parts_insert_office on public.spare_parts;
drop policy if exists spare_parts_insert_office on public.spare_parts;
create policy spare_parts_insert_office on public.spare_parts
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
  and created_by = (select auth.uid())
);

drop policy if exists spare_parts_update_office on public.spare_parts;
drop policy if exists spare_parts_update_office on public.spare_parts;
create policy spare_parts_update_office on public.spare_parts
for update to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists spare_part_movements_read_staff on public.spare_part_stock_movements;
drop policy if exists spare_part_movements_read_staff on public.spare_part_stock_movements;
create policy spare_part_movements_read_staff on public.spare_part_stock_movements
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
  )
);

drop policy if exists spare_part_movements_insert_office on public.spare_part_stock_movements;
drop policy if exists spare_part_movements_insert_office on public.spare_part_stock_movements;
create policy spare_part_movements_insert_office on public.spare_part_stock_movements
for insert to authenticated
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
  and created_by = (select auth.uid())
  and usage_id is null
  and movement_type = any (array['entree'::text, 'ajustement'::text])
);

drop policy if exists intervention_part_usages_read_staff on public.intervention_part_usages;
drop policy if exists intervention_part_usages_read_staff on public.intervention_part_usages;
create policy intervention_part_usages_read_staff on public.intervention_part_usages
for select to authenticated
using (
  (select public.is_profile_active())
  and exists (
    select 1 from public.interventions i
    where i.id = intervention_part_usages.intervention_id
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

drop policy if exists intervention_part_usages_insert_assigned on public.intervention_part_usages;
drop policy if exists intervention_part_usages_insert_assigned on public.intervention_part_usages;
create policy intervention_part_usages_insert_assigned on public.intervention_part_usages
for insert to authenticated
with check (
  (select public.is_profile_active())
  and created_by = (select auth.uid())
  and exists (
    select 1 from public.interventions i
    where i.id = intervention_part_usages.intervention_id
      and i.status <> 'annulee'::text
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

drop policy if exists technician_cost_rates_office on public.technician_cost_rates;
drop policy if exists technician_cost_rates_office on public.technician_cost_rates;
create policy technician_cost_rates_office on public.technician_cost_rates
for all to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
  and updated_by = (select auth.uid())
);

drop policy if exists intervention_operational_costs_office on public.intervention_operational_costs;
drop policy if exists intervention_operational_costs_office on public.intervention_operational_costs;
create policy intervention_operational_costs_office on public.intervention_operational_costs
for all to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
  and updated_by = (select auth.uid())
);

drop policy if exists technician_cost_rate_history_office_read on public.technician_cost_rate_history;
drop policy if exists technician_cost_rate_history_office_read on public.technician_cost_rate_history;
create policy technician_cost_rate_history_office_read on public.technician_cost_rate_history
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists technician_overtime_premium_office_read on public.technician_overtime_premium_history;
drop policy if exists technician_overtime_premium_office_read on public.technician_overtime_premium_history;
create policy technician_overtime_premium_office_read on public.technician_overtime_premium_history
for select to authenticated
using (
  (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

drop policy if exists technician_overtime_premium_office_insert on public.technician_overtime_premium_history;
drop policy if exists technician_overtime_premium_office_insert on public.technician_overtime_premium_history;
create policy technician_overtime_premium_office_insert on public.technician_overtime_premium_history
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);
