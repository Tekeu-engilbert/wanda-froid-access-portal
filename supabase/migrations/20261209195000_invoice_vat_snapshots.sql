-- Preserve VAT rates from an accepted quote when creating an internal invoice draft.
-- Existing invoice rows remain explicitly unclassified (tax_rate NULL); no VAT is guessed.

alter table public.invoice_items
  add column tax_rate numeric;

alter table public.invoice_items
  add constraint invoice_items_tax_rate_check
  check (tax_rate is null or (tax_rate >= 0 and tax_rate <= 100));

alter table public.invoice_items
  add column line_tax_amount numeric
  generated always as (
    case
      when tax_rate is null then null
      else round(
        (quantity * unit_price * (1 - discount_percent / 100)) * tax_rate / 100,
        2
      )
    end
  ) stored;

alter table public.invoice_items
  add column line_total_ttc numeric
  generated always as (
    case
      when tax_rate is null then null
      else
        round(quantity * unit_price * (1 - discount_percent / 100), 2)
        + round(
          (quantity * unit_price * (1 - discount_percent / 100)) * tax_rate / 100,
          2
        )
    end
  ) stored;

create or replace function private.create_invoice_draft_from_quote(
  _quote_id uuid,
  _due_date date default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_quote public.quotes%rowtype;
  v_invoice_id uuid;
begin
  if auth.uid() is null
     or not coalesce(public.is_profile_active(auth.uid()), false)
     or not (
       coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false)
       or coalesce(public.has_role(auth.uid(), 'secretaire'::public.app_role), false)
     ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  select q.* into v_quote
  from public.quotes q
  where q.id = _quote_id
  for update;

  if not found then
    raise exception 'Devis introuvable.';
  end if;
  if v_quote.status <> 'accepte' then
    raise exception 'Seul un devis accepté peut être transformé en projet de facture.';
  end if;
  if v_quote.archived_at is not null then
    raise exception 'Restaurez le devis avant de créer son projet de facture.';
  end if;
  if not exists (select 1 from public.quote_items qi where qi.quote_id = _quote_id) then
    raise exception 'Le devis ne contient aucune ligne.';
  end if;
  if exists (select 1 from public.invoices i where i.source_quote_id = _quote_id) then
    raise exception 'Un projet de facture existe déjà pour ce devis.';
  end if;

  insert into public.invoices (
    source_quote_id, client_id, subject, description, due_date, currency, created_by
  ) values (
    v_quote.id, v_quote.client_id, v_quote.subject, v_quote.description,
    _due_date, v_quote.currency, auth.uid()
  )
  returning id into v_invoice_id;

  insert into public.invoice_items (
    invoice_id, position, item_type, description, quantity, unit, unit_price,
    discount_percent, tax_rate, spare_part_id, source_usage_id, unit_cost_ht_snapshot
  )
  select
    v_invoice_id, qi.position, qi.item_type, qi.description, qi.quantity, qi.unit,
    qi.unit_price, qi.discount_percent, qi.tax_rate, qi.spare_part_id,
    qi.source_usage_id, qi.unit_cost_ht_snapshot
  from public.quote_items qi
  where qi.quote_id = _quote_id
  order by qi.position;

  return v_invoice_id;
end;
$function$;

comment on column public.invoice_items.tax_rate is
  'VAT rate copied from the accepted quote; NULL means not specified and must not be interpreted as 0%.';
comment on column public.invoice_items.line_tax_amount is
  'Generated VAT amount snapshot derived from the invoice line and tax_rate.';
comment on column public.invoice_items.line_total_ttc is
  'Generated gross line total; NULL when VAT rate is not specified.';
