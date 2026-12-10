create table public.supplier_credit_notes (
  id uuid primary key default gen_random_uuid(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete restrict,
  supplier_return_id uuid references public.supplier_returns(id) on delete restrict,
  credit_note_number text not null check (length(btrim(credit_note_number)) between 1 and 100),
  credit_note_date date not null,
  reason text not null check (length(btrim(reason)) between 5 and 1000),
  total_ht numeric(14,2) not null check (total_ht >= 0),
  total_vat numeric(14,2) not null check (total_vat >= 0),
  total_ttc numeric(14,2) not null check (total_ttc > 0 and abs(total_ttc - total_ht - total_vat) <= 0.02),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint supplier_credit_note_number_per_invoice unique (supplier_invoice_id, credit_note_number)
);
create index supplier_credit_notes_invoice_idx on public.supplier_credit_notes(supplier_invoice_id, credit_note_date desc);
create index supplier_credit_notes_return_idx on public.supplier_credit_notes(supplier_return_id) where supplier_return_id is not null;
create table public.supplier_credit_note_refunds (
  id uuid primary key default gen_random_uuid(),
  supplier_credit_note_id uuid not null references public.supplier_credit_notes(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  refund_date date not null,
  refund_method text not null check (refund_method in ('virement','cheque','especes','carte','autre')),
  refund_reference text check (refund_reference is null or length(refund_reference) <= 120),
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index supplier_credit_note_refunds_credit_note_idx on public.supplier_credit_note_refunds(supplier_credit_note_id, refund_date desc, created_at desc);
alter table public.supplier_credit_notes enable row level security;
alter table public.supplier_credit_note_refunds enable row level security;
create policy supplier_credit_notes_manager_read on public.supplier_credit_notes for select to authenticated
using (exists (select 1 from public.supplier_invoices i join public.profiles p on p.id=(select auth.uid()) where i.id=supplier_invoice_id and p.actif=true and (public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'secretaire'::public.app_role))));
create policy supplier_credit_note_refunds_manager_read on public.supplier_credit_note_refunds for select to authenticated
using (exists (select 1 from public.supplier_credit_notes cn join public.supplier_invoices i on i.id=cn.supplier_invoice_id join public.profiles p on p.id=(select auth.uid()) where cn.id=supplier_credit_note_id and p.actif=true and (public.has_role((select auth.uid()),'admin'::public.app_role) or public.has_role((select auth.uid()),'secretaire'::public.app_role))));
revoke all on public.supplier_credit_notes,public.supplier_credit_note_refunds from anon,authenticated;
grant select on public.supplier_credit_notes,public.supplier_credit_note_refunds to authenticated;
create or replace function private.register_supplier_credit_note(p_invoice_id uuid,p_credit_note_number text,p_credit_note_date date,p_reason text,p_total_ht numeric,p_total_vat numeric,p_total_ttc numeric,p_supplier_return_id uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_invoice public.supplier_invoices%rowtype; v_credit_total numeric(14,2); v_credit_note_id uuid;
begin
if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.actif=true) or not(public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then raise exception 'Accès réservé à l’administration et au secrétariat.'; end if;
if p_invoice_id is null or length(btrim(coalesce(p_credit_note_number,''))) not between 1 and 100 or p_credit_note_date is null or p_credit_note_date>(now() at time zone 'Europe/Paris')::date or length(btrim(coalesce(p_reason,''))) not between 5 and 1000 or p_total_ht is null or p_total_ht<0 or p_total_vat is null or p_total_vat<0 or p_total_ttc is null or p_total_ttc<=0 or abs(p_total_ttc-p_total_ht-p_total_vat)>0.02 then raise exception 'Les informations ou les montants de l’avoir sont invalides.'; end if;
select * into v_invoice from public.supplier_invoices where id=p_invoice_id for update;
if not found then raise exception 'Facture fournisseur introuvable.'; end if;
if p_supplier_return_id is not null and not exists(select 1 from public.supplier_returns sr where sr.id=p_supplier_return_id and sr.purchase_order_id=v_invoice.purchase_order_id) then raise exception 'Le retour fournisseur ne correspond pas à la commande de cette facture.'; end if;
select coalesce(sum(total_ttc),0) into v_credit_total from public.supplier_credit_notes where supplier_invoice_id=p_invoice_id;
if round(v_credit_total+p_total_ttc,2)>v_invoice.total_ttc then raise exception 'Le cumul des avoirs dépasserait le montant TTC de la facture (% EUR).',round(v_invoice.total_ttc-v_credit_total,2); end if;
insert into public.supplier_credit_notes(supplier_invoice_id,supplier_return_id,credit_note_number,credit_note_date,reason,total_ht,total_vat,total_ttc,created_by)
values(p_invoice_id,p_supplier_return_id,btrim(p_credit_note_number),p_credit_note_date,btrim(p_reason),round(p_total_ht,2),round(p_total_vat,2),round(p_total_ttc,2),auth.uid()) returning id into v_credit_note_id;
insert into public.audit_log(actor_id,action,table_name,record_id,details) values(auth.uid(),'supplier_credit_note_registered','supplier_credit_notes',v_credit_note_id::text,jsonb_build_object('supplier_invoice_id',p_invoice_id,'supplier_return_id',p_supplier_return_id,'credit_note_number',btrim(p_credit_note_number),'total_ht',round(p_total_ht,2),'total_vat',round(p_total_vat,2),'total_ttc',round(p_total_ttc,2),'reason',btrim(p_reason)));
return v_credit_note_id; end; $$;
revoke all on function private.register_supplier_credit_note(uuid,text,date,text,numeric,numeric,numeric,uuid) from public,anon,authenticated;
create or replace function public.register_supplier_credit_note(p_invoice_id uuid,p_credit_note_number text,p_credit_note_date date,p_reason text,p_total_ht numeric,p_total_vat numeric,p_total_ttc numeric,p_supplier_return_id uuid default null) returns uuid language sql security invoker set search_path='' as $$ select private.register_supplier_credit_note(p_invoice_id,p_credit_note_number,p_credit_note_date,p_reason,p_total_ht,p_total_vat,p_total_ttc,p_supplier_return_id); $$;
revoke all on function public.register_supplier_credit_note(uuid,text,date,text,numeric,numeric,numeric,uuid) from public,anon;
grant execute on function public.register_supplier_credit_note(uuid,text,date,text,numeric,numeric,numeric,uuid) to authenticated;
grant execute on function private.register_supplier_credit_note(uuid,text,date,text,numeric,numeric,numeric,uuid) to authenticated;
create or replace function private.register_supplier_credit_note_refund(p_credit_note_id uuid,p_amount numeric,p_refund_date date,p_refund_method text,p_refund_reference text default null,p_notes text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_invoice_id uuid; v_invoice public.supplier_invoices%rowtype; v_credit_note public.supplier_credit_notes%rowtype; v_total_credits numeric(14,2); v_total_paid numeric(14,2); v_total_refunded numeric(14,2); v_note_refunded numeric(14,2); v_cash_credit_available numeric(14,2); v_refund_id uuid;
begin
if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.actif=true) or not(public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then raise exception 'Accès réservé à l’administration et au secrétariat.'; end if;
if p_credit_note_id is null or p_amount is null or p_amount<=0 or p_refund_date is null or p_refund_date>(now() at time zone 'Europe/Paris')::date or p_refund_method not in ('virement','cheque','especes','carte','autre') or length(coalesce(p_refund_reference,''))>120 or length(coalesce(p_notes,''))>1000 then raise exception 'Les informations du remboursement sont invalides.'; end if;
select cn.supplier_invoice_id into v_invoice_id from public.supplier_credit_notes cn where cn.id=p_credit_note_id;
if not found then raise exception 'Avoir fournisseur introuvable.'; end if;
select * into v_invoice from public.supplier_invoices where id=v_invoice_id for update;
select * into v_credit_note from public.supplier_credit_notes where id=p_credit_note_id and supplier_invoice_id=v_invoice_id for update;
if not found then raise exception 'Avoir fournisseur introuvable.'; end if;
select coalesce(sum(total_ttc),0) into v_total_credits from public.supplier_credit_notes where supplier_invoice_id=v_invoice_id;
select coalesce(sum(p.amount),0) into v_total_paid from public.supplier_invoice_payments p where p.supplier_invoice_id=v_invoice_id and not exists(select 1 from public.supplier_invoice_payment_reversals r where r.supplier_invoice_payment_id=p.id);
select coalesce(sum(r.amount),0) into v_total_refunded from public.supplier_credit_note_refunds r join public.supplier_credit_notes cn on cn.id=r.supplier_credit_note_id where cn.supplier_invoice_id=v_invoice_id;
select coalesce(sum(amount),0) into v_note_refunded from public.supplier_credit_note_refunds where supplier_credit_note_id=p_credit_note_id;
v_cash_credit_available:=greatest(0,v_total_paid-greatest(0,v_invoice.total_ttc-v_total_credits)-v_total_refunded);
if round(v_note_refunded+p_amount,2)>v_credit_note.total_ttc or round(p_amount,2)>v_cash_credit_available then raise exception 'Remboursement supérieur au crédit fournisseur disponible (% EUR).',least(v_credit_note.total_ttc-v_note_refunded,v_cash_credit_available); end if;
insert into public.supplier_credit_note_refunds(supplier_credit_note_id,amount,refund_date,refund_method,refund_reference,notes,created_by) values(p_credit_note_id,round(p_amount,2),p_refund_date,p_refund_method,nullif(btrim(coalesce(p_refund_reference,'')),''),nullif(btrim(coalesce(p_notes,'')),''),auth.uid()) returning id into v_refund_id;
insert into public.audit_log(actor_id,action,table_name,record_id,details) values(auth.uid(),'supplier_credit_note_refund_registered','supplier_credit_note_refunds',v_refund_id::text,jsonb_build_object('supplier_credit_note_id',p_credit_note_id,'supplier_invoice_id',v_invoice_id,'amount',round(p_amount,2),'refund_date',p_refund_date,'refund_method',p_refund_method,'refund_reference',nullif(btrim(coalesce(p_refund_reference,'')),'')));
return v_refund_id; end; $$;
revoke all on function private.register_supplier_credit_note_refund(uuid,numeric,date,text,text,text) from public,anon,authenticated;
create or replace function public.register_supplier_credit_note_refund(p_credit_note_id uuid,p_amount numeric,p_refund_date date,p_refund_method text,p_refund_reference text default null,p_notes text default null) returns uuid language sql security invoker set search_path='' as $$ select private.register_supplier_credit_note_refund(p_credit_note_id,p_amount,p_refund_date,p_refund_method,p_refund_reference,p_notes); $$;
revoke all on function public.register_supplier_credit_note_refund(uuid,numeric,date,text,text,text) from public,anon;
grant execute on function public.register_supplier_credit_note_refund(uuid,numeric,date,text,text,text) to authenticated;
grant execute on function private.register_supplier_credit_note_refund(uuid,numeric,date,text,text,text) to authenticated;
