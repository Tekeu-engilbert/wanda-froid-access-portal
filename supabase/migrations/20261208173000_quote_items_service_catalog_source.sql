alter table public.quote_items
  add column if not exists source_service_id uuid null
  references public.service_catalog(id) on delete set null;
create index if not exists quote_items_source_service_id_idx
  on public.quote_items(source_service_id)
  where source_service_id is not null;
comment on column public.quote_items.source_service_id is
  'Prestation du catalogue à l’origine de la ligne. La désignation et le prix restent des instantanés modifiables du devis.';
