begin;

-- Le portail client ne doit jamais pouvoir lire ni injecter les champs internes.
revoke select on public.client_service_requests from authenticated;
grant select (
  id, requester_id, client_id, request_type, subject, message,
  urgency, status, created_at, updated_at
) on public.client_service_requests to authenticated;

revoke insert on public.client_service_requests from authenticated;
grant insert (
  requester_id, client_id, request_type, subject, message, urgency
) on public.client_service_requests to authenticated;

commit;
