-- Renforce les droits de consultation des lignes de facture et autorise
-- uniquement l'archivage/restauration des projets par le personnel habilité.
drop policy if exists invoice_items_staff_select on public.invoice_items;
drop policy if exists invoice_items_staff_insert on public.invoice_items;
drop policy if exists invoice_items_staff_update on public.invoice_items;
drop policy if exists invoice_items_staff_delete on public.invoice_items;

create policy invoice_items_staff_select on public.invoice_items
for select to authenticated
using (
  (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
  )
);

create policy invoice_items_staff_insert on public.invoice_items
for insert to authenticated
with check (
  exists (
    select 1 from public.invoices i
    where i.id = invoice_items.invoice_id
      and i.status = 'brouillon'
      and (select private.is_profile_active((select auth.uid())))
      and (
        (select private.has_role((select auth.uid()), 'admin'::app_role))
        or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
      )
  )
);

create policy invoice_items_staff_update on public.invoice_items
for update to authenticated
using (
  exists (
    select 1 from public.invoices i
    where i.id = invoice_items.invoice_id
      and i.status = 'brouillon'
      and (select private.is_profile_active((select auth.uid())))
      and (
        (select private.has_role((select auth.uid()), 'admin'::app_role))
        or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
      )
  )
)
with check (
  exists (
    select 1 from public.invoices i
    where i.id = invoice_items.invoice_id
      and i.status = 'brouillon'
      and (select private.is_profile_active((select auth.uid())))
      and (
        (select private.has_role((select auth.uid()), 'admin'::app_role))
        or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
      )
  )
);

create policy invoice_items_staff_delete on public.invoice_items
for delete to authenticated
using (
  exists (
    select 1 from public.invoices i
    where i.id = invoice_items.invoice_id
      and i.status = 'brouillon'
      and (select private.is_profile_active((select auth.uid())))
      and (
        (select private.has_role((select auth.uid()), 'admin'::app_role))
        or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
      )
  )
);

drop policy if exists invoices_staff_update_draft on public.invoices;
create policy invoices_staff_update_draft on public.invoices
for update to authenticated
using (
  status = 'brouillon'
  and (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
  )
)
with check (
  status = 'brouillon'
  and (select private.is_profile_active((select auth.uid())))
  and (
    (select private.has_role((select auth.uid()), 'admin'::app_role))
    or (select private.has_role((select auth.uid()), 'secretaire'::app_role))
  )
);

grant update (archived_at, archived_by) on public.invoices to authenticated;
