-- Remove broad table-level write grants inherited from the initial contract phase.
-- New visits can only be submitted with their relationship and scheduled date;
-- the database supplies identity/status/timestamps and the protected RPC links interventions.
revoke insert, update on table public.contract_visits from authenticated;
grant insert (contract_id, client_id, scheduled_date) on public.contract_visits to authenticated;
grant update (status, completed_at, report) on public.contract_visits to authenticated;
revoke all on table public.contract_visits from anon;
