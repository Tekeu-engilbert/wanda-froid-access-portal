create index supplier_credit_notes_created_by_idx on public.supplier_credit_notes(created_by) where created_by is not null;
create index supplier_credit_note_refunds_created_by_idx on public.supplier_credit_note_refunds(created_by) where created_by is not null;
