-- WANDA FROID — Archivage non destructif et historique des versions commerciales
begin;
alter table public.quotes add column if not exists archived_at timestamptz;
alter table public.quotes add column if not exists archived_by uuid references auth.users(id) on delete set null;
alter table public.invoices add column if not exists archived_at timestamptz;
alter table public.invoices add column if not exists archived_by uuid references auth.users(id) on delete set null;
create index if not exists quotes_archived_created_idx on public.quotes(archived_at, created_at desc);
create index if not exists invoices_archived_created_idx on public.invoices(archived_at, created_at desc);
grant update (archived_at, archived_by) on public.quotes, public.invoices to authenticated;
create table if not exists public.commercial_document_versions (
 id uuid primary key default gen_random_uuid(),
 document_type text not null check (document_type in ('quote','invoice')),
 document_id uuid not null,
 version_number integer not null check (version_number > 0),
 snapshot jsonb not null,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(document_type, document_id, version_number)
);
create index if not exists commercial_document_versions_lookup_idx on public.commercial_document_versions(document_type, document_id, version_number desc);
alter table public.commercial_document_versions enable row level security;
drop policy if exists commercial_document_versions_staff_read on public.commercial_document_versions;
create policy commercial_document_versions_staff_read on public.commercial_document_versions for select to authenticated using (
 (select public.is_profile_active((select auth.uid()))) and
 ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role)))
);
revoke all on public.commercial_document_versions from anon, authenticated;
grant select on public.commercial_document_versions to authenticated;
create or replace function private.snapshot_commercial_document()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_type text; v_id uuid; v_parent jsonb; v_items jsonb; v_snapshot jsonb; v_version integer;
begin
 if tg_table_name = 'quotes' then
  v_type := 'quote';
  if tg_op = 'DELETE' then v_id := (to_jsonb(old)->>'id')::uuid; else v_id := (to_jsonb(new)->>'id')::uuid; end if;
 elsif tg_table_name = 'quote_items' then
  v_type := 'quote';
  if tg_op = 'DELETE' then v_id := (to_jsonb(old)->>'quote_id')::uuid; else v_id := (to_jsonb(new)->>'quote_id')::uuid; end if;
 elsif tg_table_name = 'invoices' then
  v_type := 'invoice';
  if tg_op = 'DELETE' then v_id := (to_jsonb(old)->>'id')::uuid; else v_id := (to_jsonb(new)->>'id')::uuid; end if;
 elsif tg_table_name = 'invoice_items' then
  v_type := 'invoice';
  if tg_op = 'DELETE' then v_id := (to_jsonb(old)->>'invoice_id')::uuid; else v_id := (to_jsonb(new)->>'invoice_id')::uuid; end if;
 else raise exception 'Table non prise en charge pour l’historique commercial.';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_type || ':' || v_id::text, 0));
 if v_type = 'quote' then
  select to_jsonb(q) into v_parent from public.quotes q where q.id = v_id;
  if v_parent is null then return null; end if;
  select coalesce(jsonb_agg(to_jsonb(i) order by i.position), '[]'::jsonb) into v_items from public.quote_items i where i.quote_id = v_id;
 else
  select to_jsonb(i) into v_parent from public.invoices i where i.id = v_id;
  if v_parent is null then return null; end if;
  select coalesce(jsonb_agg(to_jsonb(li) order by li.position), '[]'::jsonb) into v_items from public.invoice_items li where li.invoice_id = v_id;
 end if;
 v_snapshot := jsonb_build_object('document', v_parent, 'items', v_items);
 select coalesce(max(version_number), 0) + 1 into v_version from public.commercial_document_versions where document_type = v_type and document_id = v_id;
 insert into public.commercial_document_versions(document_type, document_id, version_number, snapshot, created_by) values (v_type, v_id, v_version, v_snapshot, auth.uid());
 if tg_op = 'DELETE' then return old; end if;
 return new;
end; $function$;
revoke all on function private.snapshot_commercial_document() from public, anon, authenticated, service_role;
drop trigger if exists quotes_snapshot_version on public.quotes;
create trigger quotes_snapshot_version after insert or update on public.quotes for each row execute function private.snapshot_commercial_document();
drop trigger if exists quote_items_snapshot_version on public.quote_items;
create trigger quote_items_snapshot_version after insert or update or delete on public.quote_items for each row execute function private.snapshot_commercial_document();
drop trigger if exists invoices_snapshot_version on public.invoices;
create trigger invoices_snapshot_version after insert or update on public.invoices for each row execute function private.snapshot_commercial_document();
drop trigger if exists invoice_items_snapshot_version on public.invoice_items;
create trigger invoice_items_snapshot_version after insert or update or delete on public.invoice_items for each row execute function private.snapshot_commercial_document();
commit;
