begin;

alter table public.purchase_receipt_items
  add column if not exists returned_quantity numeric(12,3) not null default 0
  check (returned_quantity >= 0 and returned_quantity <= quantity_received);

create table if not exists public.supplier_returns (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  reference text not null unique,
  returned_at timestamptz not null default now(),
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.supplier_return_items (
  id uuid primary key default gen_random_uuid(),
  supplier_return_id uuid not null references public.supplier_returns(id) on delete restrict,
  purchase_receipt_item_id uuid not null references public.purchase_receipt_items(id) on delete restrict,
  quantity_returned numeric(12,3) not null check (quantity_returned > 0),
  unit_cost_ht_snapshot numeric(12,4) not null check (unit_cost_ht_snapshot >= 0),
  created_at timestamptz not null default now(),
  unique (supplier_return_id, purchase_receipt_item_id)
);

alter table public.spare_part_stock_movements
  add column if not exists supplier_return_id uuid
  references public.supplier_returns(id) on delete restrict;

create index if not exists supplier_returns_order_idx
  on public.supplier_returns (purchase_order_id, returned_at desc);
create index if not exists supplier_return_items_receipt_item_idx
  on public.supplier_return_items (purchase_receipt_item_id);
create index if not exists spare_part_movements_supplier_return_idx
  on public.spare_part_stock_movements (supplier_return_id)
  where supplier_return_id is not null;

alter table public.supplier_returns enable row level security;
alter table public.supplier_return_items enable row level security;

drop policy if exists supplier_returns_read_office on public.supplier_returns;
create policy supplier_returns_read_office on public.supplier_returns
for select to authenticated
using (public.is_profile_active() and (
  public.has_role(auth.uid(),'admin'::public.app_role)
  or public.has_role(auth.uid(),'secretaire'::public.app_role)
));

drop policy if exists supplier_return_items_read_office on public.supplier_return_items;
create policy supplier_return_items_read_office on public.supplier_return_items
for select to authenticated
using (public.is_profile_active() and exists (
  select 1 from public.supplier_returns r
  where r.id=supplier_return_id
  and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
));

revoke all on public.supplier_returns, public.supplier_return_items from anon, authenticated;
grant select on public.supplier_returns, public.supplier_return_items to authenticated;

create or replace function private.return_supplier_goods(
  p_order_id uuid,
  p_lines jsonb,
  p_returned_at timestamptz default now(),
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.purchase_orders%rowtype;
  v_receipt_item public.purchase_receipt_items%rowtype;
  v_order_item public.purchase_order_items%rowtype;
  v_part public.spare_parts%rowtype;
  v_line jsonb;
  v_return_id uuid;
  v_qty numeric(12,3);
  v_reference text;
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Accès réservé à l’administration et au secrétariat.' using errcode='42501';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines)=0 then
    raise exception 'Le retour doit contenir au moins une ligne.' using errcode='22023';
  end if;

  select * into v_order from public.purchase_orders where id=p_order_id for update;
  if not found or v_order.status not in ('recue','partiellement_recue') then
    raise exception 'Seules les commandes ayant fait l’objet d’une réception peuvent être retournées.' using errcode='23514';
  end if;

  v_reference := 'RET-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.supplier_returns(purchase_order_id,reference,returned_at,notes,created_by)
  values(p_order_id,v_reference,coalesce(p_returned_at,now()),nullif(btrim(p_notes),''),auth.uid())
  returning id into v_return_id;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    if not (v_line ? 'receipt_item_id') or not (v_line ? 'quantity') then
      raise exception 'Ligne de retour invalide.' using errcode='22023';
    end if;
    v_qty := (v_line->>'quantity')::numeric;
    if v_qty <= 0 then
      raise exception 'La quantité retournée doit être positive.' using errcode='23514';
    end if;

    select ri.* into v_receipt_item
    from public.purchase_receipt_items ri
    join public.purchase_receipts r on r.id=ri.receipt_id
    where ri.id=(v_line->>'receipt_item_id')::uuid
      and r.purchase_order_id=p_order_id
    for update of ri;

    if not found or v_receipt_item.returned_quantity + v_qty > v_receipt_item.quantity_received then
      raise exception 'La quantité retournée dépasse la quantité reçue disponible.' using errcode='23514';
    end if;

    select oi.* into v_order_item
    from public.purchase_order_items oi
    where oi.id=v_receipt_item.purchase_order_item_id;
    select sp.* into v_part
    from public.spare_parts sp
    where sp.id=v_order_item.spare_part_id
    for update;

    if not found or v_part.current_stock < v_qty then
      raise exception 'Stock insuffisant pour enregistrer ce retour fournisseur.' using errcode='23514';
    end if;

    update public.purchase_receipt_items
      set returned_quantity=returned_quantity+v_qty
      where id=v_receipt_item.id;

    insert into public.supplier_return_items(
      supplier_return_id,purchase_receipt_item_id,quantity_returned,unit_cost_ht_snapshot
    ) values (
      v_return_id,v_receipt_item.id,v_qty,v_receipt_item.unit_cost_ht_snapshot
    );

    insert into public.spare_part_stock_movements(
      spare_part_id,movement_type,quantity_delta,reason,created_by,supplier_return_id
    ) values (
      v_part.id,'sortie',-v_qty,'Retour fournisseur ' || v_reference,auth.uid(),v_return_id
    );
  end loop;

  insert into public.audit_log(actor_id,action,table_name,record_id,details)
  values(auth.uid(),'supplier_return_recorded','supplier_returns',v_return_id::text,
         jsonb_build_object('purchase_order_id',p_order_id,'reference',v_reference,'line_count',jsonb_array_length(p_lines)));

  return v_return_id;
end;
$function$;

revoke all on function private.return_supplier_goods(uuid,jsonb,timestamptz,text) from public, anon, authenticated;

create or replace function public.return_supplier_goods(
  p_order_id uuid,p_lines jsonb,p_returned_at timestamptz default now(),p_notes text default null
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.return_supplier_goods(p_order_id,p_lines,p_returned_at,p_notes); $$;

revoke all on function public.return_supplier_goods(uuid,jsonb,timestamptz,text) from public, anon;
grant execute on function public.return_supplier_goods(uuid,jsonb,timestamptz,text) to authenticated;

commit;