-- WANDA FROID — durcissement des fonctions déclencheurs
-- Ces fonctions sont invoquées par PostgreSQL via des triggers, jamais directement par l'API.
-- Retirer EXECUTE aux rôles API évite leur exposition comme RPC SECURITY DEFINER.

begin;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated, service_role;
revoke all on function public.protect_profile_security_fields() from public, anon, authenticated, service_role;
revoke all on function public.write_security_audit() from public, anon, authenticated, service_role;

commit;
