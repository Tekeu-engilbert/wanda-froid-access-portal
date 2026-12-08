-- Ces tables privées sont manipulées uniquement par le propriétaire et les fonctions internes contrôlées.
-- Ajoute un refus explicite pour les rôles exposés par l'API, en défense en profondeur.
drop policy if exists deny_api_roles_equipment_fluid_change_log on private.equipment_fluid_change_log;
create policy deny_api_roles_equipment_fluid_change_log
on private.equipment_fluid_change_log
for all to anon, authenticated
using (false)
with check (false);

drop policy if exists deny_api_roles_public_intake_rate_limits on private.public_intake_rate_limits;
create policy deny_api_roles_public_intake_rate_limits
on private.public_intake_rate_limits
for all to anon, authenticated
using (false)
with check (false);
