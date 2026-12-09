-- WANDA FROID — qualification des demandes publiques avant conversion ERP
begin;
create table if not exists public.public_intake_workflows (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.public_intake_requests(id) on delete restrict,
  qualification_status text not null default 'a_qualifier'
    check (qualification_status in ('a_qualifier','qualifiee','en_attente_client','convertie','sans_suite')),
  assigned_to uuid references public.profiles(id) on delete set null,
  matched_client_id uuid references public.clients(id) on delete restrict,
  matched_site_id uuid references public.client_sites(id) on delete restrict,
  created_quote_id uuid references public.quotes(id) on delete set null,
  created_intervention_id uuid references public.interventions(id) on delete set null,
  internal_note text check (internal_note is null or length(internal_note) <= 4000),
  qualified_at timestamptz,
  qualified_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_intake_workflow_site_client_consistency check (matched_site_id is null or matched_client_id is not null)
);
create index if not exists public_intake_workflows_assigned_to_idx on public.public_intake_workflows(assigned_to, qualification_status);
create index if not exists public_intake_workflows_client_idx on public.public_intake_workflows(matched_client_id) where matched_client_id is not null;
create table if not exists public.public_intake_workflow_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.public_intake_requests(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (length(trim(event_type)) between 2 and 60),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists public_intake_workflow_events_request_idx on public.public_intake_workflow_events(request_id, created_at desc);
alter table public.public_intake_workflows enable row level security;
alter table public.public_intake_workflow_events enable row level security;
revoke all on public.public_intake_workflows, public.public_intake_workflow_events from public, anon, authenticated;
grant select, insert on public.public_intake_workflows to authenticated;
grant update (qualification_status, assigned_to, matched_client_id, matched_site_id, created_quote_id, created_intervention_id, internal_note, qualified_at, qualified_by, updated_at) on public.public_intake_workflows to authenticated;
grant select, insert on public.public_intake_workflow_events to authenticated;
grant usage, select on sequence public.public_intake_workflow_events_id_seq to authenticated;
create policy public_intake_workflows_staff_read on public.public_intake_workflows for select to authenticated
using ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))));
create policy public_intake_workflows_staff_insert on public.public_intake_workflows for insert to authenticated
with check ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))) and qualified_by is null and qualified_at is null);
create policy public_intake_workflows_staff_update on public.public_intake_workflows for update to authenticated
using ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))))
with check ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))));
create policy public_intake_workflow_events_staff_read on public.public_intake_workflow_events for select to authenticated
using ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))));
create policy public_intake_workflow_events_staff_insert on public.public_intake_workflow_events for insert to authenticated
with check ((select public.is_profile_active()) and actor_id = (select auth.uid()) and ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))));
create trigger public_intake_workflows_touch_updated_at before update on public.public_intake_workflows for each row execute function private.touch_updated_at();
commit;
