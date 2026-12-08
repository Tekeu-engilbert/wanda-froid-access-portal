drop policy if exists "intervention_attachments_insert_assigned_draft" on storage.objects;
create policy "intervention_attachments_insert_assigned_draft"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'intervention-attachments'
  and (select public.is_profile_active())
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id::text = (storage.foldername(name))[1]
      and r.status in ('brouillon','a_corriger')
      and r.created_by = (select auth.uid())
      and i.assigned_technician_id = (select auth.uid())
      and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

drop policy if exists "intervention_attachments_delete_assigned_draft" on storage.objects;
create policy "intervention_attachments_delete_assigned_draft"
on storage.objects for delete to authenticated
using (
  bucket_id = 'intervention-attachments'
  and (select public.is_profile_active())
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id::text = (storage.foldername(name))[1]
      and r.status in ('brouillon','a_corriger')
      and r.created_by = (select auth.uid())
      and i.assigned_technician_id = (select auth.uid())
      and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);
