begin;

create table if not exists public.client_service_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete restrict,
  client_id uuid not null references public.clients(id) on delete restrict,
  request_type text not null check (request_type in ('devis','depannage','installation','maintenance','information','autre')),
  subject text not null check (length(btrim(subject)) between 3 and 160),
  message text not null check (length(btrim(message)) between 10 and 4000),
  urgency text not null default 'normale' check (urgency in ('normale','urgente','activite_bloquee')),
  status text not null default 'nouvelle' check (status in ('nouvelle','en_cours','en_attente','traitee','archivee')),
  assigned_to uuid references auth.users(id) on delete set null,
  internal_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists client_service_requests_owner_created_idx on public.client_service_requests(requester_id, created_at desc);
create index if not exists client_service_requests_client_created_idx on public.client_service_requests(client_id, created_at desc);
create index if not exists client_service_requests_status_created_idx on public.client_service_requests(status, created_at desc);
alter table public.client_service_requests enable row level security;
revoke all on public.client_service_requests from public, anon;
grant select, insert on public.client_service_requests to authenticated;
grant update (status, assigned_to, internal_note, updated_at) on public.client_service_requests to authenticated;

create policy client_service_requests_read_own on public.client_service_requests for select to authenticated
using (requester_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.actif = true and p.client_id = client_service_requests.client_id));
create policy client_service_requests_create_own on public.client_service_requests for insert to authenticated
with check (requester_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.actif = true and p.client_id = client_service_requests.client_id));
create policy client_service_requests_read_staff on public.client_service_requests for select to authenticated
using (private.is_profile_active() and (private.has_role((select auth.uid()), 'admin'::public.app_role) or private.has_role((select auth.uid()), 'secretaire'::public.app_role)));
create policy client_service_requests_update_staff on public.client_service_requests for update to authenticated
using (private.is_profile_active() and (private.has_role((select auth.uid()), 'admin'::public.app_role) or private.has_role((select auth.uid()), 'secretaire'::public.app_role)))
with check (private.is_profile_active() and (private.has_role((select auth.uid()), 'admin'::public.app_role) or private.has_role((select auth.uid()), 'secretaire'::public.app_role)));

commit;
