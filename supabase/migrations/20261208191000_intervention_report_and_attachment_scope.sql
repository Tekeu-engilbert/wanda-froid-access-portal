begin;

-- Les rapports terrain contiennent des constats, mesures, commentaires et pièces jointes internes.
drop policy if exists intervention_reports_read_staff on public.intervention_reports;
create policy intervention_reports_read_authorized_staff
on public.intervention_reports
for select to authenticated
using (
  (select public.is_profile_active())
  and exists (
    select 1
    from public.interventions i
    where i.id = intervention_reports.intervention_id
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

-- Les coûts et mouvements de pièces ne font pas partie du planning en consultation employé.
drop policy if exists intervention_part_usages_read_staff on public.intervention_part_usages;
create policy intervention_part_usages_read_authorized_staff
on public.intervention_part_usages
for select to authenticated
using (
  (select public.is_profile_active())
  and exists (
    select 1
    from public.interventions i
    where i.id = intervention_part_usages.intervention_id
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

-- Le bucket reste privé. Lecture réservée aux responsables et au technicien affecté.
drop policy if exists intervention_attachments_read_authorized on storage.objects;
create policy intervention_attachments_read_authorized
on storage.objects
for select to authenticated
using (
  bucket_id = 'intervention-attachments'
  and (select public.is_profile_active())
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id::text = split_part(storage.objects.name, '/', 1)
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
        or (
          (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
          and i.assigned_technician_id = (select auth.uid())
        )
      )
  )
);

-- Seul le technicien affecté peut ajouter/supprimer les pièces jointes de son rapport en brouillon.
drop policy if exists intervention_attachments_insert_assigned_draft on storage.objects;
create policy intervention_attachments_insert_assigned_draft
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'intervention-attachments'
  and (select public.is_profile_active())
  and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id::text = split_part(storage.objects.name, '/', 1)
      and r.status in ('brouillon', 'a_corriger')
      and r.created_by = (select auth.uid())
      and i.assigned_technician_id = (select auth.uid())
  )
);

drop policy if exists intervention_attachments_delete_assigned_draft on storage.objects;
create policy intervention_attachments_delete_assigned_draft
on storage.objects
for delete to authenticated
using (
  bucket_id = 'intervention-attachments'
  and (select public.is_profile_active())
  and (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  and exists (
    select 1
    from public.intervention_reports r
    join public.interventions i on i.id = r.intervention_id
    where r.id::text = split_part(storage.objects.name, '/', 1)
      and r.status in ('brouillon', 'a_corriger')
      and r.created_by = (select auth.uid())
      and i.assigned_technician_id = (select auth.uid())
  )
);

commit;