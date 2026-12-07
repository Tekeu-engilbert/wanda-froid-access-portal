-- WANDA FROID — supprimer les anciennes copies publiques des fonctions de triggers
-- Les triggers utilisent désormais exclusivement les fonctions du schéma privé.

begin;

drop function if exists public.handle_new_auth_user();
drop function if exists public.protect_profile_security_fields();
drop function if exists public.write_security_audit();

commit;
