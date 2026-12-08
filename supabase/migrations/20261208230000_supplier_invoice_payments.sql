create table public.supplier_invoice_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null,
  payment_method text not null check (payment_method in ('virement','carte','cheque','especes','prelevement','autre')),
  payment_reference text check (payment_reference is null or length(payment_reference) <= 120),
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index supplier_invoice_payments_invoice_date_idx
  on public.supplier_invoice_payments(supplier_invoice_id, payment_date desc, created_at desc);

alter table public.supplier_invoice_payments enable row level security;

create policy supplier_invoice_payments_manager_read
on public.supplier_invoice_payments
for select to authenticated
using (
  exists (
    select 1 from public.supplier_invoices i
    join public.profiles p on p.id = (select auth.uid())
    where i.id = supplier_invoice_id and p.actif = true
      and (
        public.has_role((select auth.uid()), 'admin'::public.app_role)
        or public.has_role((select auth.uid()), 'secretaire'::public.app_role)
      )
  )
);

revoke all on public.supplier_invoice_payments from anon, authenticated;
grant select on public.supplier_invoice_payments to authenticated;

create or replace function private.register_supplier_invoice_payment(
  p_invoice_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_method text,
  p_payment_reference text default null,
  p_notes text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.supplier_invoices%rowtype;
  v_paid numeric(14,2);
  v_payment_id uuid;
begin
  if auth.uid() is null
    or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.actif = true)
    or not (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    )
  then
    raise exception 'Accès réservé à l’administration et au secrétariat.';
  end if;

  if p_invoice_id is null or p_amount is null or p_amount <= 0
    or p_payment_date is null or p_payment_date > (now() at time zone 'Europe/Paris')::date
    or p_payment_method not in ('virement','carte','cheque','especes','prelevement','autre')
    or length(coalesce(p_payment_reference,'')) > 120
    or length(coalesce(p_notes,'')) > 1000
  then
    raise exception 'Les informations du règlement sont invalides.';
  end if;

  select * into v_invoice
  from public.supplier_invoices
  where id = p_invoice_id
  for update;

  if not found then
    raise exception 'Facture fournisseur introuvable.';
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.supplier_invoice_payments
  where supplier_invoice_id = p_invoice_id;

  if round(v_paid + p_amount, 2) > v_invoice.total_ttc then
    raise exception 'Le règlement dépasse le solde restant de la facture (% EUR).',
      round(v_invoice.total_ttc - v_paid, 2);
  end if;

  insert into public.supplier_invoice_payments (
    supplier_invoice_id, amount, payment_date, payment_method,
    payment_reference, notes, created_by
  ) values (
    p_invoice_id, round(p_amount,2), p_payment_date, p_payment_method,
    nullif(btrim(coalesce(p_payment_reference,'')), ''),
    nullif(btrim(coalesce(p_notes,'')), ''), auth.uid()
  ) returning id into v_payment_id;

  insert into public.audit_log(actor_id, action, table_name, record_id, details)
  values (
    auth.uid(), 'supplier_invoice_payment_registered', 'supplier_invoice_payments',
    v_payment_id::text,
    jsonb_build_object(
      'supplier_invoice_id', p_invoice_id,
      'amount', round(p_amount,2),
      'payment_date', p_payment_date,
      'payment_method', p_payment_method,
      'payment_reference', nullif(btrim(coalesce(p_payment_reference,'')), '')
    )
  );

  return v_payment_id;
end;
$$;

revoke all on function private.register_supplier_invoice_payment(uuid,numeric,date,text,text,text)
  from public, anon, authenticated;

create or replace function public.register_supplier_invoice_payment(
  p_invoice_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_method text,
  p_payment_reference text default null,
  p_notes text default null
) returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.register_supplier_invoice_payment(
    p_invoice_id, p_amount, p_payment_date, p_payment_method, p_payment_reference, p_notes
  );
$$;

revoke all on function public.register_supplier_invoice_payment(uuid,numeric,date,text,text,text)
  from public, anon;
grant execute on function public.register_supplier_invoice_payment(uuid,numeric,date,text,text,text)
  to authenticated;
grant execute on function private.register_supplier_invoice_payment(uuid,numeric,date,text,text,text)
  to authenticated;
