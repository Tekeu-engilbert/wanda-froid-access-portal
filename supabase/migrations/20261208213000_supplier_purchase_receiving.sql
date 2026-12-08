begin;

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) >= 2),
  contact_name text,
  email text,
  phone text,
  address text,
  vat_number text,
  notes text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists suppliers_name_unique_ci
  on public.suppliers (lower(btrim(name)));

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (length(btrim(reference)) >= 3),
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  status text not null default 'brouillon'
    check (status in ('brouillon','commandee','partiellement_recue','recue','annulee')),
  order_date date not null default (now() at time zone 'Europe/Paris')::date,
  expected_date date,
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expected_date is null or expected_date >= order_date)
);

create index if not exists purchase_orders_supplier_date_idx
  on public.purchase_orders (supplier_id, order_date desc);

create table if not exists public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  spare_part_id uuid not null references public.spare_parts(id) on delete restrict,
  description text not null check (length(btrim(description)) >= 2),
  ordered_quantity numeric(12,3) not null check (ordered_quantity > 0),
  received_quantity numeric(12,3) not null default 0 check (received_quantity >= 0 and received_quantity <= ordered_quantity),
  unit_cost_ht_snapshot numeric(12,4) not null check (unit_cost_ht_snapshot >= 0),
  created_at timestamptz not null default now(),
  unique (purchase_order_id, spare_part_id)
);

create index if not exists purchase_order_items_part_idx
  on public.purchase_order_items (spare_part_id);

create table if not exists public.purchase_receipts (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  reference text not null unique,
  received_at timestamptz not null default now(),
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists purchase_receipts_order_idx
  on public.purchase_receipts (purchase_order_id, received_at desc);

create table if not exists public.purchase_receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.purchase_receipts(id) on delete restrict,
  purchase_order_item_id uuid not null references public.purchase_order_items(id) on delete restrict,
  quantity_received numeric(12,3) not null check (quantity_received > 0),
  unit_cost_ht_snapshot numeric(12,4) not null check (unit_cost_ht_snapshot >= 0),
  created_at timestamptz not null default now(),
  unique (receipt_id, purchase_order_item_id)
);

alter table public.spare_part_stock_movements
  add column if not exists purchase_receipt_id uuid
  references public.purchase_receipts(id) on delete restrict;

create index if not exists spare_part_movements_receipt_idx
  on public.spare_part_stock_movements (purchase_receipt_id)
  where purchase_receipt_id is not null;

alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.purchase_receipts enable row level security;
alter table public.purchase_receipt_items enable row level security;

drop policy if exists suppliers_read_office on public.suppliers;
create policy suppliers_read_office on public.suppliers
for select to authenticated
using (public.is_profile_active() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));
drop policy if exists suppliers_insert_office on public.suppliers;
create policy suppliers_insert_office on public.suppliers
for insert to authenticated
with check (public.is_profile_active() and created_by=auth.uid() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));
drop policy if exists suppliers_update_office on public.suppliers;
create policy suppliers_update_office on public.suppliers
for update to authenticated
using (public.is_profile_active() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
))
with check (public.is_profile_active() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));

drop policy if exists purchase_orders_read_office on public.purchase_orders;
create policy purchase_orders_read_office on public.purchase_orders
for select to authenticated
using (public.is_profile_active() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));
drop policy if exists purchase_orders_insert_office on public.purchase_orders;
create policy purchase_orders_insert_office on public.purchase_orders
for insert to authenticated
with check (public.is_profile_active() and created_by=auth.uid() and status='brouillon' and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));
drop policy if exists purchase_orders_update_office on public.purchase_orders;
create policy purchase_orders_update_office on public.purchase_orders
for update to authenticated
using (public.is_profile_active() and status='brouillon' and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
))
with check (public.is_profile_active() and status='brouillon' and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));

drop policy if exists purchase_order_items_read_office on public.purchase_order_items;
create policy purchase_order_items_read_office on public.purchase_order_items
for select to authenticated
using (public.is_profile_active() and exists (
  select 1 from public.purchase_orders po where po.id=purchase_order_id
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
));
drop policy if exists purchase_order_items_insert_draft on public.purchase_order_items;
create policy purchase_order_items_insert_draft on public.purchase_order_items
for insert to authenticated
with check (public.is_profile_active() and exists (
  select 1 from public.purchase_orders po where po.id=purchase_order_id and po.status='brouillon'
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
));
drop policy if exists purchase_order_items_update_draft on public.purchase_order_items;
create policy purchase_order_items_update_draft on public.purchase_order_items
for update to authenticated
using (public.is_profile_active() and exists (
  select 1 from public.purchase_orders po where po.id=purchase_order_id and po.status='brouillon'
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
))
with check (public.is_profile_active() and exists (
  select 1 from public.purchase_orders po where po.id=purchase_order_id and po.status='brouillon'
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
));
drop policy if exists purchase_order_items_delete_draft on public.purchase_order_items;
create policy purchase_order_items_delete_draft on public.purchase_order_items
for delete to authenticated
using (public.is_profile_active() and exists (
  select 1 from public.purchase_orders po where po.id=purchase_order_id and po.status='brouillon'
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
));

drop policy if exists purchase_receipts_read_office on public.purchase_receipts;
create policy purchase_receipts_read_office on public.purchase_receipts
for select to authenticated
using (public.is_profile_active() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));
drop policy if exists purchase_receipt_items_read_office on public.purchase_receipt_items;
create policy purchase_receipt_items_read_office on public.purchase_receipt_items
for select to authenticated
using (public.is_profile_active() and exists (
  select 1 from public.purchase_receipts r where r.id=receipt_id
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
));

revoke all on public.suppliers, public.purchase_orders, public.purchase_order_items,
  public.purchase_receipts, public.purchase_receipt_items from anon;
grant select, insert, update on public.suppliers to authenticated;
grant select, insert, update on public.purchase_orders to authenticated;
grant select, delete on public.purchase_order_items to authenticated;
grant insert (purchase_order_id,spare_part_id,description,ordered_quantity,unit_cost_ht_snapshot) on public.purchase_order_items to authenticated;
grant update (spare_part_id,description,ordered_quantity,unit_cost_ht_snapshot) on public.purchase_order_items to authenticated;
grant select on public.purchase_receipts, public.purchase_receipt_items to authenticated;
revoke insert, update, delete on public.purchase_receipts, public.purchase_receipt_items from authenticated;


create or replace function private.submit_purchase_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare v_order public.purchase_orders%rowtype;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Accès réservé à l’administration et au secrétariat.' using errcode='42501';
  end if;
  select * into v_order from public.purchase_orders where id=p_order_id for update;
  if not found or v_order.status <> 'brouillon' then
    raise exception 'Cette commande ne peut plus être validée.' using errcode='23514';
  end if;
  if not exists(select 1 from public.purchase_order_items where purchase_order_id=p_order_id) then
    raise exception 'Ajoutez au moins une ligne avant de valider la commande.' using errcode='23514';
  end if;
  update public.purchase_orders set status='commandee',updated_at=now() where id=p_order_id;
  insert into public.audit_log (actor_id, action, table_name, record_id, details)
  values (auth.uid(),'purchase_order_submitted','purchase_orders',p_order_id::text,
          jsonb_build_object('reference',v_order.reference));
end;
$function$;

create or replace function private.receive_purchase_order(
  p_order_id uuid,
  p_lines jsonb,
  p_received_at timestamptz default now(),
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.purchase_orders%rowtype;
  v_item public.purchase_order_items%rowtype;
  v_part public.spare_parts%rowtype;
  v_line jsonb;
  v_receipt_id uuid;
  v_qty numeric(12,3);
  v_old_stock numeric(12,3);
  v_new_stock numeric(12,3);
  v_fully_received boolean;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Accès réservé à l’administration et au secrétariat.' using errcode='42501';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines)=0 then
    raise exception 'La réception doit contenir au moins une ligne.' using errcode='22023';
  end if;
  select * into v_order from public.purchase_orders where id=p_order_id for update;
  if not found or v_order.status not in ('commandee','partiellement_recue') then
    raise exception 'Cette commande ne peut pas être réceptionnée.' using errcode='23514';
  end if;
  insert into public.purchase_receipts(purchase_order_id,reference,received_at,notes,created_by)
  values (p_order_id, 'REC-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), coalesce(p_received_at,now()), nullif(btrim(p_notes),''), auth.uid())
  returning id into v_receipt_id;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    if not (v_line ? 'order_item_id') or not (v_line ? 'quantity') then
      raise exception 'Ligne de réception invalide.' using errcode='22023';
    end if;
    v_qty := (v_line->>'quantity')::numeric;
    if v_qty <= 0 then raise exception 'La quantité reçue doit être positive.' using errcode='23514'; end if;
    select * into v_item from public.purchase_order_items
      where id=(v_line->>'order_item_id')::uuid and purchase_order_id=p_order_id for update;
    if not found or v_item.received_quantity + v_qty > v_item.ordered_quantity then
      raise exception 'La quantité reçue dépasse le reliquat commandé.' using errcode='23514';
    end if;
    select * into v_part from public.spare_parts where id=v_item.spare_part_id for update;
    v_old_stock := v_part.current_stock;
    insert into public.purchase_receipt_items(receipt_id,purchase_order_item_id,quantity_received,unit_cost_ht_snapshot)
    values(v_receipt_id,v_item.id,v_qty,v_item.unit_cost_ht_snapshot);
    update public.purchase_order_items set received_quantity=received_quantity+v_qty where id=v_item.id;
    insert into public.spare_part_stock_movements(spare_part_id,movement_type,quantity_delta,reason,created_by,purchase_receipt_id)
    values(v_item.spare_part_id,'entree',v_qty,'Réception achat ' || v_order.reference,auth.uid(),v_receipt_id);
    v_new_stock := v_old_stock + v_qty;
    update public.spare_parts
      set unit_cost_ht = case when v_new_stock > 0
        then round(((v_old_stock * v_part.unit_cost_ht) + (v_qty * v_item.unit_cost_ht_snapshot)) / v_new_stock,4)
        else v_item.unit_cost_ht_snapshot end,
        updated_at=now()
      where id=v_item.spare_part_id;
  end loop;

  select not exists(select 1 from public.purchase_order_items where purchase_order_id=p_order_id and received_quantity < ordered_quantity)
    into v_fully_received;
  update public.purchase_orders set status=case when v_fully_received then 'recue' else 'partiellement_recue' end,updated_at=now()
    where id=p_order_id;
  insert into public.audit_log (actor_id, action, table_name, record_id, details)
  values (auth.uid(),'purchase_order_received','purchase_orders',p_order_id::text,
          jsonb_build_object('receipt_id',v_receipt_id,'reference',v_order.reference,'line_count',jsonb_array_length(p_lines)));
  return v_receipt_id;
end;
$function$;

revoke all on function private.submit_purchase_order(uuid) from public, anon, authenticated;
revoke all on function private.receive_purchase_order(uuid,jsonb,timestamptz,text) from public, anon, authenticated;

create or replace function public.submit_purchase_order(p_order_id uuid)
returns void language sql security invoker set search_path=''
as $$ select private.submit_purchase_order(p_order_id); $$;
create or replace function public.receive_purchase_order(
  p_order_id uuid,p_lines jsonb,p_received_at timestamptz default now(),p_notes text default null
)
returns uuid language sql security invoker set search_path=''
as $$ select private.receive_purchase_order(p_order_id,p_lines,p_received_at,p_notes); $$;

revoke all on function public.submit_purchase_order(uuid) from public, anon;
revoke all on function public.receive_purchase_order(uuid,jsonb,timestamptz,text) from public, anon;
grant execute on function public.submit_purchase_order(uuid) to authenticated;
grant execute on function public.receive_purchase_order(uuid,jsonb,timestamptz,text) to authenticated;

commit;