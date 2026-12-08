-- WANDA FROID — création contrôlée des projets de facture et archivage horodaté
begin;

-- Les créations de facture passent exclusivement par la RPC contrôlée.
-- Les lignes ne sont plus directement insérables/supprimables via la Data API.
revoke insert (source_quote_id, client_id, subject, description, due_date, currency)
  on table public.invoices from authenticated;
revoke insert, update, delete on table public.invoice_items from authenticated;

create or replace function private.create_invoice_draft_from_quote(
  _quote_id uuid,
  _due_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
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
    discount_percent, spare_part_id, source_usage_id, unit_cost_ht_snapshot
  )
  select
    v_invoice_id, qi.position, qi.item_type, qi.description, qi.quantity, qi.unit,
    qi.unit_price, qi.discount_percent, qi.spare_part_id, qi.source_usage_id,
    qi.unit_cost_ht_snapshot
  from public.quote_items qi
  where qi.quote_id = _quote_id
  order by qi.position;

  return v_invoice_id;
end;
$function$;

revoke all on function private.create_invoice_draft_from_quote(uuid, date)
  from public, anon, authenticated, service_role;
grant execute on function private.create_invoice_draft_from_quote(uuid, date)
  to authenticated;

-- La RPC publique conserve SECURITY INVOKER : le privilège élevé reste cantonné
-- à la fonction privée qui contrôle elle-même identité, rôle, statut et source.
create or replace function public.create_invoice_draft_from_quote(
  _quote_id uuid,
  _due_date date default null
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.create_invoice_draft_from_quote(_quote_id, _due_date);
$function$;

revoke all on function public.create_invoice_draft_from_quote(uuid, date)
  from public, anon;
grant execute on function public.create_invoice_draft_from_quote(uuid, date)
  to authenticated;

-- L'acteur et l'heure d'archivage/restauration sont imposés par PostgreSQL.
create or replace function private.guard_invoice_archive()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not coalesce(public.is_profile_active(auth.uid()), false)
     or not (
       coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false)
       or coalesce(public.has_role(auth.uid(), 'secretaire'::public.app_role), false)
     ) then
    raise exception 'Archivage réservé à un compte actif de l’équipe.'
      using errcode = '42501';
  end if;

  if old.archived_at is null and new.archived_at is not null then
    new.archived_at := now();
    new.archived_by := auth.uid();
  elsif old.archived_at is not null and new.archived_at is null then
    new.archived_by := null;
  elsif old.archived_at is not null and new.archived_at is not null then
    raise exception 'Restaurez le projet avant de modifier son archivage.'
      using errcode = '23514';
  elsif new.archived_by is not null then
    raise exception 'L’acteur d’archivage est renseigné automatiquement.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

revoke all on function private.guard_invoice_archive()
  from public, anon, authenticated, service_role;

drop trigger if exists invoices_guard_archive on public.invoices;
create trigger invoices_guard_archive
before update of archived_at, archived_by on public.invoices
for each row
execute function private.guard_invoice_archive();

commit;
