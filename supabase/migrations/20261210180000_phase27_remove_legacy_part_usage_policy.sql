-- Remove the legacy SELECT policy after the scoped replacement is installed.
-- Keeping both permissive policies would broaden access and add unnecessary policy work.
drop policy if exists intervention_part_usages_read_authorized_staff
  on public.intervention_part_usages;
