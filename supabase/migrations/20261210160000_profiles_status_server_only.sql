-- Keep account activation/deactivation behind the authenticated admin Edge Function.
-- Ordinary authenticated users may edit their own contact/name fields, never actif.
begin;
revoke update (actif) on table public.profiles from authenticated;
commit;
