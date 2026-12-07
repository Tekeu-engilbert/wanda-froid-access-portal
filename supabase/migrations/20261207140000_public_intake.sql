-- WANDA FROID — réception sécurisée des demandes publiques
-- Cette migration crée une zone d'entrée séparée des données opérationnelles ERP.
-- Les visiteurs anonymes ne disposent d'aucun droit SQL sur ces tables.

begin;

create table if not exists public.public_intake_requests (
  id uuid primary key default gen_random_uuid(),
  client_type text not null check (client_type in ('professionnel', 'particulier')),
  contact_name text not null,
  email text,
  phone text not null,
  company text,
  city text,
  equipment text,
  request_type text not null check (request_type in ('devis', 'depannage', 'installation', 'maintenance', 'autre')),
  urgency text not null default 'normale' check (urgency in ('normale', 'urgente', 'activite_bloquee')),
  message text not null,
  consent_at timestamptz not null,
  status text not null default 'nouvelle' check (status in ('nouvelle', 'en_cours', 'traitee', 'archivee')),
  created_at timestamptz not null default now()
);

create index if not exists public_intake_requests_created_at_idx
  on public.public_intake_requests(created_at desc);
create index if not exists public_intake_requests_status_idx
  on public.public_intake_requests(status, created_at desc);

alter table public.public_intake_requests enable row level security;
revoke all on public.public_intake_requests from public, anon, authenticated;
grant insert on public.public_intake_requests to service_role;

-- Compteur de limitation de débit. Aucun accès direct depuis les rôles API.
create table if not exists public.public_intake_rate_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null,
  attempt_count integer not null check (attempt_count >= 0)
);

alter table public.public_intake_rate_limits enable row level security;
revoke all on public.public_intake_rate_limits from public, anon, authenticated, service_role;

-- Appel atomique par la fonction Edge exécutée avec la clé service_role.
create or replace function public.consume_public_intake_rate_limit(_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_attempt_count integer;
begin
  if _ip_hash is null or length(_ip_hash) <> 64 then
    return false;
  end if;

  insert into public.public_intake_rate_limits(ip_hash, window_started_at, attempt_count)
  values (_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when public.public_intake_rate_limits.window_started_at < now() - interval '1 hour'
            then now()
          else public.public_intake_rate_limits.window_started_at
        end,
        attempt_count = case
          when public.public_intake_rate_limits.window_started_at < now() - interval '1 hour'
            then 1
          else public.public_intake_rate_limits.attempt_count + 1
        end
  returning attempt_count into v_attempt_count;

  return v_attempt_count <= 5;
end;
$function$;

revoke all on function public.consume_public_intake_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_public_intake_rate_limit(text) to service_role;

commit;
