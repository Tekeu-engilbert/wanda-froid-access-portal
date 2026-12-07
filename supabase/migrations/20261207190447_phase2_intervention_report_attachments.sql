-- Private attachments for intervention reports.
-- The report UUID is the first path segment: {report_id}/{random_file_name}.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'intervention-attachments',
  'intervention-attachments',
  false,
  8388608,
  array['image/jpeg','image/png','image/webp','application/pdf']::text[]
);

create policy "intervention_attachments_read_authorized"
on storage.objects for select to authenticated
using (
  bucket_id = 'intervention-attachments'
  and (select public.is_profile_active())
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id::text = (storage.foldername(name))[1]
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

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
      and r.status = 'brouillon'
      and r.created_by = (select auth.uid())
      and i.assigned_technician_id = (select auth.uid())
      and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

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
      and r.status = 'brouillon'
      and r.created_by = (select auth.uid())
      and i.assigned_technician_id = (select auth.uid())
      and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);
