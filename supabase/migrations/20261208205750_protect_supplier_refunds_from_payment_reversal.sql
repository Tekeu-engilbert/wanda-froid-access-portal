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
  v_invoice public.supplier_invoices%rowtype;
  v_payment public.supplier_invoice_payments%rowtype;
  v_paid numeric(14,2);
  v_credits numeric(14,2);
  v_refunded numeric(14,2);
  v_reversal_id uuid;
begin
  if auth.uid() is null
    or not exists(select 1 from public.profiles pr where pr.id=auth.uid() and pr.actif=true)
    or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Accès réservé à l’administration et au secrétariat.';
  end if;
  if p_payment_id is null or p_reason is null or length(btrim(p_reason))<5 or length(btrim(p_reason))>500
    or p_reversal_date is null or p_reversal_date>(now() at time zone 'Europe/Paris')::date then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères et la date doit être valide.';
  end if;

  select supplier_invoice_id into v_invoice_id from public.supplier_invoice_payments where id=p_payment_id;
  if not found then raise exception 'Règlement fournisseur introuvable.'; end if;
  select * into v_invoice from public.supplier_invoices where id=v_invoice_id for update;
  select * into v_payment from public.supplier_invoice_payments where id=p_payment_id and supplier_invoice_id=v_invoice_id for update;
  if not found then raise exception 'Règlement fournisseur introuvable.'; end if;
  if exists(select 1 from public.supplier_invoice_payment_reversals r where r.supplier_invoice_payment_id=p_payment_id) then
    raise exception 'Ce règlement a déjà été annulé.';
  end if;

  select coalesce(sum(p.amount),0) into v_paid
  from public.supplier_invoice_payments p
  where p.supplier_invoice_id=v_invoice_id
    and not exists(select 1 from public.supplier_invoice_payment_reversals r where r.supplier_invoice_payment_id=p.id);
  select coalesce(sum(cn.total_ttc),0) into v_credits
  from public.supplier_credit_notes cn where cn.supplier_invoice_id=v_invoice_id;
  select coalesce(sum(r.amount),0) into v_refunded
  from public.supplier_credit_note_refunds r
  join public.supplier_credit_notes cn on cn.id=r.supplier_credit_note_id
  where cn.supplier_invoice_id=v_invoice_id;

  if v_refunded > greatest(0,(v_paid-v_payment.amount)-greatest(0,v_invoice.total_ttc-v_credits)) then
    raise exception 'Impossible d’annuler ce règlement : un remboursement d’avoir déjà enregistré dépend de ce paiement.';
  end if;

  insert into public.supplier_invoice_payment_reversals(supplier_invoice_payment_id,reversal_date,reason,reversed_by)
  values(p_payment_id,p_reversal_date,btrim(p_reason),auth.uid()) returning id into v_reversal_id;
  insert into public.audit_log(actor_id,action,table_name,record_id,details)
  values(auth.uid(),'supplier_invoice_payment_reversed','supplier_invoice_payment_reversals',v_reversal_id::text,
    jsonb_build_object('supplier_invoice_payment_id',p_payment_id,'supplier_invoice_id',v_invoice_id,
      'amount',v_payment.amount,'reversal_date',p_reversal_date,'reason',btrim(p_reason)));
  return v_reversal_id;
end;
$$;
revoke all on function private.reverse_supplier_invoice_payment(uuid,text,date) from public,anon,authenticated;
grant execute on function private.reverse_supplier_invoice_payment(uuid,text,date) to authenticated;
