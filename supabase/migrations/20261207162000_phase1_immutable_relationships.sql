-- WANDA FROID — empêcher la réaffectation accidentelle des liens métier
begin;

revoke update on public.clients, public.client_sites, public.equipments, public.equipment_fluids from authenticated;

grant update (
  client_type, display_name, legal_name, contact_name, email, phone,
  billing_address, billing_postal_code, billing_city, notes, status
) on public.clients to authenticated;

grant update (
  name, address, postal_code, city, contact_name, contact_phone,
  access_instructions, is_billing_site, status
) on public.client_sites to authenticated;

grant update (
  site_id, category, designation, brand, model, serial_number,
  capacity_kw, installation_date, status, notes
) on public.equipments to authenticated;

grant update (
  refrigerant_code, charge_kg, gwp, installed_at, recovered_kg, notes
) on public.equipment_fluids to authenticated;

commit;
