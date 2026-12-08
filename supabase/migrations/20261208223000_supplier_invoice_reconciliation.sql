create table public.supplier_invoices (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  invoice_number text not null check (length(btrim(invoice_number)) between 1 and 100),
  invoice_date date not null,
  due_date date,
  currency text not null default 'EUR' check (currency = 'EUR'),
  total_ht numeric(14,2) not null check (total_ht >= 0),
  total_vat numeric(14,2) not null check (total_vat >= 0),
  total_ttc numeric(14,2) not null check (total_ttc >= 0),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint supplier_invoice_due_date_check check (due_date is null or due_date >= invoice_date),
  constraint supplier_invoice_number_per_supplier unique (supplier_id, invoice_number)
);

create table public.supplier_invoice_items (
  id uuid primary key default gen_random_uuid(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete restrict,
  purchase_order_item_id uuid references public.purchase_order_items(id) on delete restrict,
  description text not null check (length(btrim(description)) between 1 and 300),
  billed_quantity numeric(12,3) not null check (billed_quantity > 0),
  unit_price_ht numeric(14,4) not null check (unit_price_ht >= 0),
  vat_rate numeric(5,2) not null check (vat_rate between 0 and 100),
  line_ht numeric(14,2) not null check (line_ht >= 0),
  line_vat numeric(14,2) not null check (line_vat >= 0),
  line_ttc numeric(14,2) not null check (line_ttc >= 0),
  created_at timestamptz not null default now()
);

create index supplier_invoices_order_idx on public.supplier_invoices(purchase_order_id, invoice_date desc);
create index supplier_invoice_items_order_item_idx on public.supplier_invoice_items(purchase_order_item_id) where purchase_order_item_id is not null;

alter table public.supplier_invoices enable row level security;
alter table public.supplier_invoice_items enable row level security;

create policy supplier_invoices_manager_read on public.supplier_invoices
for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.actif = true)
  and (public.has_role((select auth.uid()), 'admin'::public.app_role) or public.has_role((select auth.uid()), 'secretaire'::public.app_role)));

create policy supplier_invoice_items_manager_read on public.supplier_invoice_items
for select to authenticated
using (exists (select 1 from public.supplier_invoices i join public.profiles p on p.id = (select auth.uid())
  where i.id = supplier_invoice_id and p.actif = true
  and (public.has_role((select auth.uid()), 'admin'::public.app_role) or public.has_role((select auth.uid()), 'secretaire'::public.app_role))));

revoke all on public.supplier_invoices, public.supplier_invoice_items from anon, authenticated;
grant select on public.supplier_invoices, public.supplier_invoice_items to authenticated;

create or replace function private.register_supplier_invoice(
  p_supplier_id uuid,
  p_purchase_order_id uuid,
  p_invoice_number text,
  p_invoice_date date,
  p_due_date date,
  p_lines jsonb,
  p_notes text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice_id uuid;
  v_order_supplier uuid;
  v_line jsonb;
  v_order_item_id uuid;
  v_description text;
  v_quantity numeric(12,3);
  v_unit_price numeric(14,4);
  v_vat_rate numeric(5,2);
  v_received numeric(12,3);
  v_already_billed numeric(14,3);
  v_ht numeric(14,2);
  v_vat numeric(14,2);
  v_ttc numeric(14,2);
  v_total_ht numeric(14,2) := 0;
  v_total_vat numeric(14,2) := 0;
  v_total_ttc numeric(14,2) := 0;
  v_seen uuid[] := array[]::uuid[];
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.actif = true
  ) or not (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'secretaire'::public.app_role)
  ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.';
  end if;

  if p_supplier_id is null or p_purchase_order_id is null
     or length(btrim(coalesce(p_invoice_number, ''))) = 0
     or p_invoice_date is null
     or (p_due_date is not null and p_due_date < p_invoice_date)
     or coalesce(jsonb_typeof(p_lines), '') <> 'array' or jsonb_array_length(coalesce(p_lines, '[]'::jsonb)) = 0 then
    raise exception 'Informations de facture incomplètes.';
  end if;

  select po.supplier_id into v_order_supplier
  from public.purchase_orders po
  where po.id = p_purchase_order_id
  for update;
  if not found or v_order_supplier <> p_supplier_id then
    raise exception 'La commande sélectionnée ne correspond pas au fournisseur.';
  end if;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_order_item_id := nullif(v_line->>'order_item_id', '')::uuid;
    v_description := btrim(coalesce(v_line->>'description', ''));
    if coalesce(v_line->>'quantity', '') = '' or coalesce(v_line->>'unit_price_ht', '') = '' or coalesce(v_line->>'vat_rate', '') = '' then raise exception 'Quantité, prix HT et taux de TVA obligatoires.'; end if;
    v_quantity := (v_line->>'quantity')::numeric;
    v_unit_price := (v_line->>'unit_price_ht')::numeric;
    v_vat_rate := (v_line->>'vat_rate')::numeric;

    if length(v_description) = 0 or length(v_description) > 300
       or v_quantity <= 0 or v_unit_price < 0 or v_vat_rate < 0 or v_vat_rate > 100 then
      raise exception 'Une ligne de facture contient des valeurs invalides.';
    end if;

    if v_order_item_id is not null then
      if v_order_item_id = any(v_seen) then
        raise exception 'Une ligne de commande ne peut être rapprochée qu’une fois par facture.';
      end if;
      v_seen := array_append(v_seen, v_order_item_id);

      select poi.received_quantity into v_received
      from public.purchase_order_items poi
      where poi.id = v_order_item_id and poi.purchase_order_id = p_purchase_order_id
      for update;
      if not found or v_received <= 0 then
        raise exception 'La ligne rapprochée ne fait pas partie de cette commande ou n’a pas encore été réceptionnée.';
      end if;

      select coalesce(sum(sii.billed_quantity), 0) into v_already_billed
      from public.supplier_invoice_items sii
      join public.supplier_invoices si on si.id = sii.supplier_invoice_id
      where sii.purchase_order_item_id = v_order_item_id;
      if v_already_billed + v_quantity > v_received then
        raise exception 'La quantité facturée dépasse la quantité réceptionnée disponible pour : %.', v_description;
      end if;
    end if;

    v_ht := round(v_quantity * v_unit_price, 2);
    v_vat := round(v_ht * v_vat_rate / 100, 2);
    v_ttc := v_ht + v_vat;
    v_total_ht := v_total_ht + v_ht;
    v_total_vat := v_total_vat + v_vat;
    v_total_ttc := v_total_ttc + v_ttc;
  end loop;

  insert into public.supplier_invoices (
    supplier_id, purchase_order_id, invoice_number, invoice_date, due_date,
    total_ht, total_vat, total_ttc, notes, created_by
  ) values (
    p_supplier_id, p_purchase_order_id, btrim(p_invoice_number), p_invoice_date, p_due_date,
    v_total_ht, v_total_vat, v_total_ttc, nullif(btrim(coalesce(p_notes, '')), ''), auth.uid()
  ) returning id into v_invoice_id;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_order_item_id := nullif(v_line->>'order_item_id', '')::uuid;
    v_description := btrim(v_line->>'description');
    v_quantity := (v_line->>'quantity')::numeric;
    v_unit_price := (v_line->>'unit_price_ht')::numeric;
    v_vat_rate := (v_line->>'vat_rate')::numeric;
    v_ht := round(v_quantity * v_unit_price, 2);
    v_vat := round(v_ht * v_vat_rate / 100, 2);
    v_ttc := v_ht + v_vat;
    insert into public.supplier_invoice_items (
      supplier_invoice_id, purchase_order_item_id, description,
      billed_quantity, unit_price_ht, vat_rate, line_ht, line_vat, line_ttc
    ) values (
      v_invoice_id, v_order_item_id, v_description,
      v_quantity, v_unit_price, v_vat_rate, v_ht, v_vat, v_ttc
    );
  end loop;

  insert into public.audit_log (actor_id, action, table_name, record_id, details)
  values (auth.uid(), 'supplier_invoice_registered', 'supplier_invoices', v_invoice_id,
    jsonb_build_object('invoice_number', btrim(p_invoice_number), 'purchase_order_id', p_purchase_order_id,
      'total_ht', v_total_ht, 'total_vat', v_total_vat, 'total_ttc', v_total_ttc));

  return v_invoice_id;
end;
$$;

revoke all on function private.register_supplier_invoice(uuid,uuid,text,date,date,jsonb,text) from public, anon, authenticated;

create or replace function public.register_supplier_invoice(
  p_supplier_id uuid,
  p_purchase_order_id uuid,
  p_invoice_number text,
  p_invoice_date date,
  p_due_date date,
  p_lines jsonb,
  p_notes text default null
) returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.register_supplier_invoice(
    p_supplier_id, p_purchase_order_id, p_invoice_number, p_invoice_date, p_due_date, p_lines, p_notes
  );
$$;

revoke all on function public.register_supplier_invoice(uuid,uuid,text,date,date,jsonb,text) from public, anon;
grant execute on function public.register_supplier_invoice(uuid,uuid,text,date,date,jsonb,text) to authenticated;
