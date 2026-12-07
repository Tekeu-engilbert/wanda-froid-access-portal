-- WANDA FROID — Devis et lignes de devis
begin;
create sequence if not exists public.quote_reference_seq;
create table if not exists public.quotes (
 id uuid primary key default gen_random_uuid(),
 reference text not null unique default ('DV-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('public.quote_reference_seq')::text,6,'0')),
 client_id uuid not null references public.clients(id) on delete restrict,
 intervention_id uuid references public.interventions(id) on delete restrict,
 subject text not null check (length(btrim(subject)) between 3 and 220),
 description text,
 status text not null default 'brouillon' check (status in ('brouillon','envoye','accepte','refuse','expire','annule')),
 issue_date date not null default current_date,
 valid_until date,
 currency text not null default 'EUR' check (currency in ('EUR','XAF','USD')),
 payment_terms text, delivery_terms text, internal_notes text,
 created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
 sent_at timestamptz, decided_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint quotes_validity_after_issue check (valid_until is null or valid_until >= issue_date)
);
create table if not exists public.quote_items (
 id uuid primary key default gen_random_uuid(),
 quote_id uuid not null references public.quotes(id) on delete restrict,
 position integer not null default 1 check (position > 0),
 item_type text not null default 'prestation' check (item_type in ('prestation','piece','main_oeuvre','deplacement','autre')),
 description text not null check (length(btrim(description)) between 2 and 500),
 quantity numeric(14,3) not null default 1 check (quantity > 0),
 unit text not null default 'unité' check (length(btrim(unit)) between 1 and 30),
 unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
 discount_percent numeric(5,2) not null default 0 check (discount_percent >= 0 and discount_percent <= 100),
 tax_rate numeric(5,2) check (tax_rate is null or (tax_rate >= 0 and tax_rate <= 100)),
 line_total_ht numeric(16,2) generated always as (round(quantity * unit_price * (1 - discount_percent / 100),2)) stored,
 line_tax_amount numeric(16,2) generated always as (case when tax_rate is null then null else round(quantity * unit_price * (1 - discount_percent / 100) * tax_rate / 100,2) end) stored,
 line_total_ttc numeric(16,2) generated always as (case when tax_rate is null then null else round(quantity * unit_price * (1 - discount_percent / 100) * (1 + tax_rate / 100),2) end) stored,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint quote_items_position_unique unique (quote_id,position)
);
create index if not exists quotes_client_id_idx on public.quotes(client_id);
create index if not exists quotes_intervention_id_idx on public.quotes(intervention_id);
create index if not exists quotes_created_by_idx on public.quotes(created_by);
create index if not exists quote_items_quote_id_position_idx on public.quote_items(quote_id,position);
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
create policy quotes_staff_read on public.quotes for select to authenticated using ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))));
create policy quotes_staff_insert on public.quotes for insert to authenticated with check ((select public.is_profile_active()) and status='brouillon' and created_by=(select auth.uid()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))));
create policy quotes_staff_update on public.quotes for update to authenticated using ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))) with check ((select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))));
create policy quote_items_staff_read on public.quote_items for select to authenticated using (exists (select 1 from public.quotes q where q.id=quote_items.quote_id and (select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))));
create policy quote_items_staff_insert on public.quote_items for insert to authenticated with check (exists (select 1 from public.quotes q where q.id=quote_items.quote_id and q.status='brouillon' and (select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))));
create policy quote_items_staff_update on public.quote_items for update to authenticated using (exists (select 1 from public.quotes q where q.id=quote_items.quote_id and q.status='brouillon' and (select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role))))) with check (exists (select 1 from public.quotes q where q.id=quote_items.quote_id and q.status='brouillon' and (select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))));
create policy quote_items_staff_delete on public.quote_items for delete to authenticated using (exists (select 1 from public.quotes q where q.id=quote_items.quote_id and q.status='brouillon' and (select public.is_profile_active()) and ((select public.has_role((select auth.uid()),'admin'::public.app_role)) or (select public.has_role((select auth.uid()),'secretaire'::public.app_role)))));
create or replace function private.prepare_quote() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $function$
begin
 if tg_op='INSERT' then
  new.created_by := auth.uid(); new.status := 'brouillon';
 else
  if new.id is distinct from old.id or new.reference is distinct from old.reference or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then raise exception 'Identité et référence du devis immuables.' using errcode='23514'; end if;
  if old.status <> 'brouillon' then
   if new.client_id is distinct from old.client_id or new.intervention_id is distinct from old.intervention_id or new.subject is distinct from old.subject or new.description is distinct from old.description or new.issue_date is distinct from old.issue_date or new.valid_until is distinct from old.valid_until or new.currency is distinct from old.currency or new.payment_terms is distinct from old.payment_terms or new.delivery_terms is distinct from old.delivery_terms or new.internal_notes is distinct from old.internal_notes then raise exception 'Le contenu du devis est verrouillé après envoi.' using errcode='23514'; end if;
   if old.status <> new.status and not (old.status='envoye' and new.status in ('accepte','refuse','expire','annule')) then raise exception 'Transition de statut du devis non autorisée.' using errcode='23514'; end if;
  else
   if old.status <> new.status and new.status not in ('envoye','annule') then raise exception 'Transition de statut du devis non autorisée.' using errcode='23514'; end if;
   if new.status='envoye' then new.sent_at:=now(); end if;
  end if;
  if old.status='envoye' and new.status in ('accepte','refuse') then new.decided_at:=now(); end if;
 end if;
 if not exists(select 1 from public.clients c where c.id=new.client_id and c.status='actif') then raise exception 'Le client doit être actif pour créer ou modifier un devis.' using errcode='23514'; end if;
 if new.intervention_id is not null and not exists(select 1 from public.interventions i where i.id=new.intervention_id and i.client_id=new.client_id) then raise exception 'L’intervention sélectionnée doit appartenir au même client.' using errcode='23514'; end if;
 if new.valid_until is not null and new.valid_until < new.issue_date then raise exception 'La date de validité doit être égale ou postérieure à la date du devis.' using errcode='23514'; end if;
 new.updated_at:=now(); return new;
end; $function$;
create or replace function private.guard_quote_item() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $function$
declare v_quote_id uuid;
begin
 if tg_op='DELETE' then v_quote_id:=old.quote_id; else v_quote_id:=new.quote_id; end if;
 if tg_op='UPDATE' and (new.id is distinct from old.id or new.quote_id is distinct from old.quote_id or new.created_at is distinct from old.created_at) then raise exception 'Identité et rattachement des lignes immuables.' using errcode='23514'; end if;
 if not exists(select 1 from public.quotes q where q.id=v_quote_id and q.status='brouillon') then raise exception 'Les lignes sont modifiables uniquement sur un brouillon.' using errcode='23514'; end if;
 if tg_op='DELETE' then return old; end if;
 new.updated_at:=now(); return new;
end; $function$;
revoke all on function private.prepare_quote() from public,anon,authenticated,service_role;
revoke all on function private.guard_quote_item() from public,anon,authenticated,service_role;
drop trigger if exists quotes_prepare on public.quotes;
create trigger quotes_prepare before insert or update on public.quotes for each row execute function private.prepare_quote();
drop trigger if exists quote_items_guard on public.quote_items;
create trigger quote_items_guard before insert or update or delete on public.quote_items for each row execute function private.guard_quote_item();
revoke all on public.quotes,public.quote_items from anon,authenticated;
grant select on public.quotes,public.quote_items to authenticated;
grant insert (client_id,intervention_id,subject,description,issue_date,valid_until,currency,payment_terms,delivery_terms,internal_notes) on public.quotes to authenticated;
grant update (subject,description,valid_until,payment_terms,delivery_terms,internal_notes,status) on public.quotes to authenticated;
grant insert (quote_id,position,item_type,description,quantity,unit,unit_price,discount_percent,tax_rate) on public.quote_items to authenticated;
grant update (position,item_type,description,quantity,unit,unit_price,discount_percent,tax_rate) on public.quote_items to authenticated;
grant delete on public.quote_items to authenticated;
grant usage,select on sequence public.quote_reference_seq to authenticated;
commit;
