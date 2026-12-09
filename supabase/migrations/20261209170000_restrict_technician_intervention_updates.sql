-- Restrict technician updates to their own intervention's operational status.
-- Admins and secretaries keep the existing management workflow.
create or replace function private.guard_technician_intervention_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_actor uuid := auth.uid();
  v_is_admin boolean;
  v_is_secretary boolean;
  v_is_technician boolean;
begin
  if v_actor is null or not public.is_profile_active() then
    raise exception 'Profil actif requis pour modifier une intervention.'
      using errcode = '42501';
  end if;

  v_is_admin := public.has_role(v_actor, 'admin'::public.app_role);
  v_is_secretary := public.has_role(v_actor, 'secretaire'::public.app_role);
  v_is_technician := public.has_role(v_actor, 'technicien'::public.app_role);

  -- Management roles retain the existing, audited management workflow.
  if v_is_admin or v_is_secretary then
    return new;
  end if;

  if not v_is_technician or old.assigned_technician_id is distinct from v_actor then
    raise exception 'Seul le technicien affecté peut mettre à jour le suivi de cette intervention.'
      using errcode = '42501';
  end if;

  -- Before the normal preparation trigger sets timestamps, a technician may
  -- change only status. All business, assignment, schedule and audit fields
  -- must remain exactly as stored.
  if (to_jsonb(new) - array['status','updated_at','started_at','completed_at'])
       is distinct from
     (to_jsonb(old) - array['status','updated_at','started_at','completed_at']) then
    raise exception 'Le technicien ne peut modifier ni l’affectation, ni le client, ni le site, ni l’équipement, ni le créneau ou les notes internes.'
      using errcode = '42501';
  end if;

  if new.status is distinct from old.status and not (
    (old.status = 'confirmee' and new.status in ('en_route','en_cours'))
    or (old.status = 'en_route' and new.status = 'en_cours')
    or (old.status = 'en_cours' and new.status in ('en_attente','terminee'))
    or (old.status = 'en_attente' and new.status = 'en_cours')
  ) then
    raise exception 'Cette transition de statut n’est pas autorisée au technicien affecté.'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

drop trigger if exists a_interventions_technician_scope_guard on public.interventions;
create trigger a_interventions_technician_scope_guard
before update on public.interventions
for each row execute function private.guard_technician_intervention_update();

revoke all on function private.guard_technician_intervention_update() from public, anon, authenticated;
