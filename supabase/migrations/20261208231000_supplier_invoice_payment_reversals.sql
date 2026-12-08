create table public.supplier_invoice_payment_reversals (
  id uuid primary key default gen_random_uuid(),
  supplier_invoice_payment_id uuid not null unique
    references public.supplier_invoice_payments(id) on delete restrict,
  reversal_date date not null,
  reason text not null check (length(btrim(reason)) between 5 and 500),
  reversed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index supplier_invoice_payment_reversals_date_idx
  on public.supplier_invoice_payment_reversals(reversal_date desc);

alter table public.supplier_invoice_payment_reversals enable row level security;

create policy supplier_invoice_payment_reversals_manager_read
on public.supplier_invoice_payment_reversals
for select to authenticated
using (
  exists (
    select 1
    from public.supplier_invoice_payments p
    join public.supplier_invoices i on i.id = p.supplier_invoice_id
    join public.profiles pr on pr.id = (select auth.uid())
    where p.id = supplier_invoice_payment_id
      and pr.actif = true
      and (
        public.has_role((select auth.uid()), 'admin'::public.app_role)
        or public.has_role((select auth.uid()), 'secretaire'::public.app_role)
      )
  )
);

revoke all on public.supplier_invoice_payment_reversals from anon, authenticated;
grant select on public.supplier_invoice_payment_reversals to authenticated;

create or replace function private.reverse_supplier_invoice_payment(
  p_payment_id uuid,
  p_reason text,
  p_reversal_date date default (now() at time zone 'Europe/Paris')::date
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice_id uuid;
  v_payment public.supplier_invoice_payments%rowtype;
  v_reversal_id uuid;
begin
  if auth.uid() is null
    or not exists (
      select 1 from public.profiles pr
      where pr.id = auth.uid() and pr.actif = true
    )
    or not (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.has_role(auth.uid(), 'secretaire'::public.app_role)
    )
  then
    raise exception 'Accès réservé à l’administration et au secrétariat.';
  end if;

  if p_payment_id is null
    or p_reason is null
    or length(btrim(p_reason)) < 5
    or length(btrim(p_reason)) > 500
    or p_reversal_date is null
    or p_reversal_date > (now() at time zone 'Europe/Paris')::date
  then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères et la date doit être valide.';
  end if;

  select supplier_invoice_id into v_invoice_id
  from public.supplier_invoice_payments
  where id = p_payment_id;

  if not found then
    raise exception 'Règlement fournisseur introuvable.';
  end if;

  perform 1 from public.supplier_invoices
  where id = v_invoice_id
  for update;

  select * into v_payment
  from public.supplier_invoice_payments
  where id = p_payment_id and supplier_invoice_id = v_invoice_id
  for update;

  if not found then
    raise exception 'Règlement fournisseur introuvable.';
  end if;

  if exists (
    select 1 from public.supplier_invoice_payment_reversals r
    where r.supplier_invoice_payment_id = p_payment_id
  ) then
    raise exception 'Ce règlement a déjà été annulé.';
  end if;

  insert into public.supplier_invoice_payment_reversals(
    supplier_invoice_payment_id, reversal_date, reason, reversed_by
  ) values (
    p_payment_id, p_reversal_date, btrim(p_reason), auth.uid()
  ) returning id into v_reversal_id;

  insert into public.audit_log(actor_id, action, table_name, record_id, details)
  values (
    auth.uid(),
    'supplier_invoice_payment_reversed',
    'supplier_invoice_payment_reversals',
    v_reversal_id::text,
    jsonb_build_object(
      'supplier_invoice_payment_id', p_payment_id,
      'supplier_invoice_id', v_invoice_id,
      'amount', v_payment.amount,
      'reversal_date', p_reversal_date,
      'reason', btrim(p_reason)
    )
  );

  return v_reversal_id;
end;
$$;

revoke all on function private.reverse_supplier_invoice_payment(uuid,text,date)
  from public, anon, authenticated;

create or replace function public.reverse_supplier_invoice_payment(
  p_payment_id uuid,
  p_reason text,
  p_reversal_date date default (now() at time zone 'Europe/Paris')::date
) returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.reverse_supplier_invoice_payment(
    p_payment_id, p_reason, p_reversal_date
  );
$$;

revoke all on function public.reverse_supplier_invoice_payment(uuid,text,date)
  from public, anon;
grant execute on function public.reverse_supplier_invoice_payment(uuid,text,date)
  to authenticated;
grant execute on function private.reverse_supplier_invoice_payment(uuid,text,date)
  to authenticated;
