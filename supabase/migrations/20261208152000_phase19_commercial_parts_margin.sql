begin;
alter table public.spare_parts
 add column if not exists unit_sale_price_ht numeric(12,2) not null default 0
 check (unit_sale_price_ht >= 0);
alter table public.quote_items
 add column if not exists spare_part_id uuid references public.spare_parts(id) on delete set null,
 add column if not exists source_usage_id uuid references public.intervention_part_usages(id) on delete restrict,
 add column if not exists unit_cost_ht_snapshot numeric(12,2);
alter table public.invoice_items
 add column if not exists spare_part_id uuid references public.spare_parts(id) on delete set null,
 add column if not exists source_usage_id uuid references public.intervention_part_usages(id) on delete restrict,
 add column if not exists unit_cost_ht_snapshot numeric(12,2);
create unique index if not exists quote_items_source_usage_unique on public.quote_items(source_usage_id) where source_usage_id is not null;
create index if not exists quote_items_spare_part_idx on public.quote_items(spare_part_id) where spare_part_id is not null;
create index if not exists invoice_items_spare_part_idx on public.invoice_items(spare_part_id) where spare_part_id is not null;

create or replace function private.prepare_quote_spare_part_line()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
 v_usage public.intervention_part_usages%rowtype;
 v_quote public.quotes%rowtype;
 v_part public.spare_parts%rowtype;
begin
 if new.source_usage_id is null then
   if new.spare_part_id is not null then
     select * into v_part from public.spare_parts where id=new.spare_part_id;
     if not found then raise exception 'Pièce détachée introuvable.' using errcode='23503'; end if;
     new.unit_cost_ht_snapshot := v_part.unit_cost_ht;
   end if;
   return new;
 end if;
 select * into v_usage from public.intervention_part_usages where id=new.source_usage_id;
 if not found or v_usage.status <> 'active' then
   raise exception 'La consommation source est introuvable ou annulée.' using errcode='23514';
 end if;
 select * into v_quote from public.quotes where id=new.quote_id for update;
 if not found or v_quote.status <> 'brouillon' or v_quote.archived_at is not null then
   raise exception 'Seul un devis brouillon non archivé peut recevoir ces pièces.' using errcode='23514';
 end if;
 if v_quote.intervention_id is null or v_quote.intervention_id <> v_usage.intervention_id then
   raise exception 'La pièce utilisée ne provient pas de l’intervention associée à ce devis.' using errcode='23514';
 end if;
 select * into v_part from public.spare_parts where id=v_usage.spare_part_id;
 if not found then raise exception 'Référence de pièce introuvable.' using errcode='23503'; end if;
 new.spare_part_id := v_usage.spare_part_id;
 new.item_type := 'piece';
 new.description := v_part.reference || ' — ' || v_part.designation;
 new.quantity := v_usage.quantity;
 new.unit := case v_part.unit when 'piece' then 'pièce' else v_part.unit end;
 new.unit_price := v_part.unit_sale_price_ht;
 new.unit_cost_ht_snapshot := v_usage.unit_cost_ht;
 new.discount_percent := coalesce(new.discount_percent,0);
 return new;
end;
$function$;
revoke all on function private.prepare_quote_spare_part_line() from public,anon,authenticated,service_role;
drop trigger if exists quote_items_prepare_spare_part_line on public.quote_items;
create trigger quote_items_prepare_spare_part_line
before insert on public.quote_items
for each row execute function private.prepare_quote_spare_part_line();

create or replace function public.create_invoice_draft_from_quote(_quote_id uuid, _due_date date default null)
returns uuid
language plpgsql
set search_path = ''
as $function$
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
 insert into public.invoice_items(invoice_id,position,item_type,description,quantity,unit,unit_price,discount_percent,spare_part_id,source_usage_id,unit_cost_ht_snapshot)
 select v_invoice_id,position,item_type,description,quantity,unit,unit_price,discount_percent,spare_part_id,source_usage_id,unit_cost_ht_snapshot
 from public.quote_items where quote_id=_quote_id order by position;
 return v_invoice_id;
end;
$function$;
revoke all on function public.create_invoice_draft_from_quote(uuid,date) from public,anon;
grant execute on function public.create_invoice_draft_from_quote(uuid,date) to authenticated;

commit;