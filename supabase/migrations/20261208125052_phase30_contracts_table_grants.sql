-- Phase 30: grant only the table operations protected by the contract RLS policies.
grant insert, update on table public.contracts to authenticated;
grant insert, update on table public.contract_visits to authenticated;
grant insert, delete on table public.contract_equipment to authenticated;
