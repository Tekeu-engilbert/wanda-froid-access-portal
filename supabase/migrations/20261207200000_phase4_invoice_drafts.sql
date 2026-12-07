-- Phase 4: projets de factures internes uniquement.
-- L'émission fiscale reste bloquée tant que l'identité légale et le régime fiscal ne sont pas validés.
create sequence if not exists public.invoice_draft_reference_seq;
create table if not exists public.invoices (
 id uuid primary key default gen_random_uuid(),
 internal_reference text not null unique default ('PROJET-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('public.invoice_draft_reference_seq')::text,6,'0')),
 source_quote_id uuid not null unique references public.quotes(id) on delete restrict,
 client_id uuid not null references public.clients(id) on delete restrict,
 subject text not null,
 description text,
 issue_date date not null default current_date,
 due_date date,
 currency text not null check (currency in ('EUR','XAF','USD')),
 status text not null default 'brouillon' check (status = 'brouillon'),
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.invoice_items (
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id) on delete restrict,
 position integer not null check(position > 0),
 item_type text not null check(item_type in ('prestation','piece','main_oeuvre','deplacement','autre')),
 description text not null,
 quantity numeric not null check(quantity > 0),
 unit text not null default 'unité',
 unit_price numeric not null check(unit_price >= 0),
 discount_percent numeric not null default 0 check(discount_percent between 0 and 100),
 line_total_ht numeric generated always as (round(quantity * unit_price * (1 - discount_percent / 100), 2)) stored,
 created_at timestamptz not null default now(),
 unique(invoice_id, position)
);
create index if not exists invoices_client_created_idx on public.invoices(client_id, created_at desc);
create index if not exists invoice_items_invoice_position_idx on public.invoice_items(invoice_id, position);
create index if not exists invoices_created_by_idx on public.invoices(created_by);
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
create policy "invoices_staff_select" on public.invoices for select to authenticated using (
 (select public.is_profile_active((select auth.uid()))) and
 ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))
);
create policy "invoices_staff_insert" on public.invoices for insert to authenticated with check (
 (select public.is_profile_active(auth.uid())) and created_by = (select auth.uid()) and status='brouillon' and
 ((select public.has_role(auth.uid(),'admin'::public.app_role)) or (select public.has_role(auth.uid(),'secretaire'::public.app_role)))
);
create policy "invoices_staff_update_draft" on public.invoices for update to authenticated using (
 status='brouillon' and (select public.is_profile_active((select auth.uid()))) and
 ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))
) with check (status='brouillon');
create policy "invoice_items_staff_select" on public.invoice_items for select to authenticated using (
 exists(select 1 from public.invoices i where i.id=invoice_id)
);
create policy "invoice_items_staff_insert" on public.invoice_items for insert to authenticated with check (
 exists(select 1 from public.invoices i where i.id=invoice_id and i.status='brouillon')
);
create policy "invoice_items_staff_update" on public.invoice_items for update to authenticated using (
 exists(select 1 from public.invoices i where i.id=invoice_id and i.status='brouillon')
) with check (
 exists(select 1 from public.invoices i where i.id=invoice_id and i.status='brouillon')
);
create policy "invoice_items_staff_delete" on public.invoice_items for delete to authenticated using (
 exists(select 1 from public.invoices i where i.id=invoice_id and i.status='brouillon')
);
revoke all on public.invoices, public.invoice_items from anon, authenticated;
grant select on public.invoices to authenticated;
grant insert (source_quote_id,client_id,subject,description,due_date,currency) on public.invoices to authenticated;
grant select, insert, delete on public.invoice_items to authenticated;
grant usage, select on sequence public.invoice_draft_reference_seq to authenticated;
create or replace function public.create_invoice_draft_from_quote(_quote_id uuid, _due_date date default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare v_quote public.quotes%rowtype; v_invoice_id uuid;
begin
 if auth.uid() is null or not (public.is_profile_active(auth.uid()) and
   (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))) then
   raise exception 'Accès réservé à l’administration et au secrétariat.';
 end if;
 select * into v_quote from public.quotes where id=_quote_id for update;
 if not found then raise exception 'Devis introuvable.'; end if;
 if v_quote.status <> 'accepte' then raise exception 'Seul un devis accepté peut être transformé en projet de facture.'; end if;
 if not exists(select 1 from public.quote_items where quote_id=_quote_id) then raise exception 'Le devis ne contient aucune ligne.'; end if;
 if exists(select 1 from public.invoices where source_quote_id=_quote_id) then raise exception 'Un projet de facture existe déjà pour ce devis.'; end if;
 insert into public.invoices(source_quote_id,client_id,subject,description,due_date,currency)
 values(v_quote.id,v_quote.client_id,v_quote.subject,v_quote.description,_due_date,v_quote.currency)
 returning id into v_invoice_id;
 insert into public.invoice_items(invoice_id,position,item_type,description,quantity,unit,unit_price,discount_percent)
 select v_invoice_id,position,item_type,description,quantity,unit,unit_price,discount_percent
 from public.quote_items where quote_id=_quote_id order by position;
 return v_invoice_id;
end;
$$;
revoke all on function public.create_invoice_draft_from_quote(uuid,date) from public, anon;
grant execute on function public.create_invoice_draft_from_quote(uuid,date) to authenticated;
