-- WANDA FROID — Phase 1 : référentiel métier Clients / Sites / Équipements
-- Migration additive : aucune donnée existante n'est supprimée.
begin;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  client_type text not null check (client_type in ('professionnel', 'particulier')),
  display_name text not null check (length(trim(display_name)) between 2 and 180),
  legal_name text,
  contact_name text,
  email text,
  phone text not null check (length(trim(phone)) between 3 and 40),
  billing_address text,
  billing_postal_code text,
  billing_city text,
  notes text,
  status text not null default 'actif' check (status in ('actif', 'archive')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_sites (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  name text not null check (length(trim(name)) between 2 and 160),
  address text not null,
  postal_code text,
  city text not null,
  contact_name text,
  contact_phone text,
  access_instructions text,
  is_billing_site boolean not null default false,
  status text not null default 'actif' check (status in ('actif', 'archive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_sites_id_client_unique unique (id, client_id)
);

create table if not exists public.equipments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  site_id uuid,
  asset_code text not null unique default ('WF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  category text not null,
  designation text not null check (length(trim(designation)) between 2 and 180),
  brand text,
  model text,
  serial_number text,
  capacity_kw numeric(10,2) check (capacity_kw is null or capacity_kw >= 0),
  installation_date date,
  status text not null default 'en_service' check (status in ('en_service', 'a_controler', 'hors_service', 'retire')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint equipments_site_belongs_to_client
    foreign key (site_id, client_id)
    references public.client_sites(id, client_id)
    on delete restrict
);

create table if not exists public.equipment_fluids (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipments(id) on delete restrict,
  refrigerant_code text not null check (length(trim(refrigerant_code)) between 2 and 30),
  charge_kg numeric(10,3) not null check (charge_kg >= 0),
  gwp numeric(12,2) not null check (gwp >= 0),
  co2e_tonnes numeric(14,5) generated always as ((charge_kg * gwp) / 1000) stored,
  installed_at date,
  recovered_kg numeric(10,3) not null default 0 check (recovered_kg >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Le rattachement d'un compte client à sa fiche est réservé aux opérations
-- d'administration (la colonne n'est jamais modifiable par le client lui-même).
alter table public.profiles
  add column if not exists client_id uuid references public.clients(id) on delete set null;

create index if not exists clients_status_name_idx on public.clients(status, display_name);
create index if not exists clients_phone_idx on public.clients(phone);
create index if not exists client_sites_client_idx on public.client_sites(client_id, status);
create index if not exists equipments_client_idx on public.equipments(client_id, status);
create index if not exists equipments_site_idx on public.equipments(site_id);
create index if not exists equipments_serial_idx on public.equipments(client_id, serial_number) where serial_number is not null;
create index if not exists equipment_fluids_equipment_idx on public.equipment_fluids(equipment_id);
create index if not exists profiles_client_id_idx on public.profiles(client_id) where client_id is not null;

-- Mise à jour automatique des dates de modification.
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;
revoke all on function private.touch_updated_at() from public, anon, authenticated, service_role;

drop trigger if exists clients_touch_updated_at on public.clients;
create trigger clients_touch_updated_at before update on public.clients
for each row execute function private.touch_updated_at();
drop trigger if exists client_sites_touch_updated_at on public.client_sites;
create trigger client_sites_touch_updated_at before update on public.client_sites
for each row execute function private.touch_updated_at();
drop trigger if exists equipments_touch_updated_at on public.equipments;
create trigger equipments_touch_updated_at before update on public.equipments
for each row execute function private.touch_updated_at();
drop trigger if exists equipment_fluids_touch_updated_at on public.equipment_fluids;
create trigger equipment_fluids_touch_updated_at before update on public.equipment_fluids
for each row execute function private.touch_updated_at();

alter table public.clients enable row level security;
alter table public.client_sites enable row level security;
alter table public.equipments enable row level security;
alter table public.equipment_fluids enable row level security;

-- Personnel actif : lecture du référentiel. Un client ne voit que sa fiche.
drop policy if exists clients_read_staff_or_own on public.clients;
create policy clients_read_staff_or_own on public.clients
for select to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
    or public.has_role(auth.uid(), 'employe'::public.app_role)
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.actif is true and p.client_id = clients.id
    )
  )
);

drop policy if exists clients_insert_staff on public.clients;
create policy clients_insert_staff on public.clients
for insert to authenticated
with check (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
);

drop policy if exists clients_update_staff on public.clients;
create policy clients_update_staff on public.clients
for update to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
)
with check (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
);

-- Sites : accès au personnel et au client propriétaire.
drop policy if exists client_sites_read_staff_or_own on public.client_sites;
create policy client_sites_read_staff_or_own on public.client_sites
for select to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
    or public.has_role(auth.uid(), 'employe'::public.app_role)
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.actif is true and p.client_id = client_sites.client_id
    )
  )
);

drop policy if exists client_sites_write_staff on public.client_sites;
create policy client_sites_write_staff on public.client_sites
for all to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
)
with check (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
);

-- Équipements : le rattachement site/client est aussi garanti par la clé étrangère composite.
drop policy if exists equipments_read_staff_or_own on public.equipments;
create policy equipments_read_staff_or_own on public.equipments
for select to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
    or public.has_role(auth.uid(), 'employe'::public.app_role)
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.actif is true and p.client_id = equipments.client_id
    )
  )
);

drop policy if exists equipments_write_staff on public.equipments;
create policy equipments_write_staff on public.equipments
for all to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
)
with check (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
);

-- Fluides : héritent de l'autorisation de l'équipement propriétaire.
drop policy if exists equipment_fluids_read_staff_or_own on public.equipment_fluids;
create policy equipment_fluids_read_staff_or_own on public.equipment_fluids
for select to authenticated
using (
  public.is_profile_active()
  and exists (
    select 1 from public.equipments e
    where e.id = equipment_fluids.equipment_id
  )
);

drop policy if exists equipment_fluids_write_staff on public.equipment_fluids;
create policy equipment_fluids_write_staff on public.equipment_fluids
for all to authenticated
using (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
)
with check (
  public.is_profile_active()
  and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    or public.has_role(auth.uid(), 'technicien'::public.app_role)
  )
);

-- Aucun effacement physique via l'API : archivage logique des fiches.
revoke all on public.clients, public.client_sites, public.equipments, public.equipment_fluids from anon, authenticated;
grant select, insert, update on public.clients, public.client_sites, public.equipments, public.equipment_fluids to authenticated;
grant select on public.profiles to authenticated;

commit;
