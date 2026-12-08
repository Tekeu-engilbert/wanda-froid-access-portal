-- Renforce les droits de consultation des lignes de facture et autorise
-- uniquement l'archivage/restauration des projets par le personnel habilité.
drop policy if exists invoice_items_staff_select on public.invoice_items;
drop policy if exists invoice_items_staff_insert on public.invoice_items;
drop policy if exists invoice_items_staff_update on public.invoice_items;
drop policy if exists invoice_items_staff_delete on public.invoice_items;

create policy invoice_items_staff_select on public.invoice_items
for select to authenticated
using (
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  ) and
  exists (select 1 from public.invoices i where i.id = invoice_id)
);

create policy invoice_items_staff_insert on public.invoice_items
for insert to authenticated
with check (
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  ) and
  exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'brouillon')
);

create policy invoice_items_staff_update on public.invoice_items
for update to authenticated
using (
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  ) and
  exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'brouillon')
)
with check (
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  ) and
  exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'brouillon')
);

create policy invoice_items_staff_delete on public.invoice_items
for delete to authenticated
using (
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  ) and
  exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'brouillon')
);

drop policy if exists invoices_staff_update_draft on public.invoices;
create policy invoices_staff_update_draft on public.invoices
for update to authenticated
using (
  status = 'brouillon' and
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
)
with check (
  status = 'brouillon' and
  (select public.is_profile_active((select auth.uid()))) and
  (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role)) or
    (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
  )
);

grant update (archived_at, archived_by) on public.invoices to authenticated;
