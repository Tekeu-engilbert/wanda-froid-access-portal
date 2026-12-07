-- Les employés lisent les interventions dans l'application : ils ont donc besoin
-- des noms des techniciens affectés pour afficher correctement le calendrier.
-- Cette RPC ne donne accès qu'à l'annuaire minimal des techniciens actifs.
create or replace function private.list_active_technicians_impl()
returns table(id uuid, prenom text, nom text)
language sql stable security definer
set search_path = pg_catalog, public, private
as $function$
  select p.id, p.prenom, p.nom
  from public.profiles p
  where p.actif is true
    and exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'technicien'::public.app_role)
    and private.is_profile_active()
    and (
      private.has_role(auth.uid(), 'admin'::public.app_role)
      or private.has_role(auth.uid(), 'secretaire'::public.app_role)
      or private.has_role(auth.uid(), 'employe'::public.app_role)
      or p.id = auth.uid()
    )
  order by p.nom nulls last, p.prenom nulls last;
$function$;
revoke all on function private.list_active_technicians_impl() from public, anon;
grant execute on function private.list_active_technicians_impl() to authenticated;
