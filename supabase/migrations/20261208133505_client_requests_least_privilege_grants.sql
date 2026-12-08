begin;
revoke all privileges on public.client_service_requests from authenticated;
grant select (
  id, requester_id, client_id, request_type, subject, message,
  urgency, status, created_at, updated_at
) on public.client_service_requests to authenticated;
grant insert (
  requester_id, client_id, request_type, subject, message, urgency
) on public.client_service_requests to authenticated;
grant update (status, assigned_to, internal_note, updated_at)
  on public.client_service_requests to authenticated;
commit;
