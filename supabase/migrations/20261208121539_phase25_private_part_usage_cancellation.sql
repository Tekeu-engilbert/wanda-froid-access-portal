-- Phase 25: keep privileged stock-consumption cancellation logic in the private schema.
create or replace function private.cancel_intervention_part_usage_impl(
  p_usage_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_usage public.intervention_part_usages%rowtype;
begin
  if auth.uid() is null
     or not private.is_profile_active()
     or not (
       private.has_role((select auth.uid()), 'admin'::public.app_role)
       or private.has_role((select auth.uid()), 'secretaire'::public.app_role)
     ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  if p_usage_id is null then
    raise exception 'Consommation introuvable ou déjà annulée.'
      using errcode = 'P0002';
  end if;

  if p_reason is null
     or pg_catalog.length(pg_catalog.btrim(p_reason)) < 5
     or pg_catalog.length(p_reason) > 500 then
    raise exception 'Le motif d’annulation doit contenir entre 5 et 500 caractères.'
      using errcode = '22023';
  end if;

  select *
  into v_usage
  from public.intervention_part_usages
  where id = p_usage_id
  for update;

  if not found or v_usage.status <> 'active' then
    raise exception 'Consommation introuvable ou déjà annulée.'
      using errcode = 'P0002';
  end if;

  update public.intervention_part_usages
  set status = 'annulee',
      cancelled_by = auth.uid(),
      cancelled_at = pg_catalog.now(),
      cancellation_reason = pg_catalog.btrim(p_reason)
  where id = p_usage_id;
end;
$function$;

revoke all on function private.cancel_intervention_part_usage_impl(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.cancel_intervention_part_usage_impl(uuid, text)
  to authenticated;

create or replace function public.cancel_intervention_part_usage(
  p_usage_id uuid,
  p_reason text
)
returns void
language sql
security invoker
set search_path = ''
as $function$
  select private.cancel_intervention_part_usage_impl(p_usage_id, p_reason);
$function$;

revoke all on function public.cancel_intervention_part_usage(uuid, text)
  from public, anon;
grant execute on function public.cancel_intervention_part_usage(uuid, text)
  to authenticated;
