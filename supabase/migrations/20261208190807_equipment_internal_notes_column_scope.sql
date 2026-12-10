-- Keep internal equipment notes out of the general authenticated Data API.
-- Office users retrieve them through a narrowly scoped RPC.
begin;

revoke select on table public.equipments from authenticated;
grant select (
  id, client_id, site_id, asset_code, category, designation, brand, model,
  serial_number, capacity_kw, installation_date, status, created_at, updated_at
) on table public.equipments to authenticated;

revoke select on table public.equipment_fluids from authenticated;
grant select (
  id, equipment_id, refrigerant_code, charge_kg, gwp, co2e_tonnes,
  installed_at, recovered_kg, created_at, updated_at
) on table public.equipment_fluids to authenticated;

create or replace function private.get_equipment_internal_notes(p_equipment_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_notes text;
begin
  if auth.uid() is null
     or not private.is_profile_active()
     or not (
       private.has_role(auth.uid(), 'admin'::public.app_role)
       or private.has_role(auth.uid(), 'secretaire'::public.app_role)
     ) then
    raise exception 'Accès réservé à l’administration et au secrétariat'
      using errcode = '42501';
  end if;

  select e.notes
    into v_notes
    from public.equipments e
   where e.id = p_equipment_id;

  if not found then
    raise exception 'Équipement introuvable ou inaccessible'
      using errcode = 'P0002';
  end if;

  return v_notes;
end;
$$;

revoke all on function private.get_equipment_internal_notes(uuid) from public, anon, authenticated;

create or replace function public.get_equipment_internal_notes(p_equipment_id uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select private.get_equipment_internal_notes(p_equipment_id);
$$;

revoke all on function public.get_equipment_internal_notes(uuid) from public, anon;
grant execute on function public.get_equipment_internal_notes(uuid) to authenticated;

commit;