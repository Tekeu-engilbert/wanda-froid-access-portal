begin;
drop policy if exists spare_parts_manage_office on public.spare_parts;
create policy spare_parts_insert_office on public.spare_parts
for insert to authenticated
with check (
 public.is_profile_active()
 and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
 and created_by=auth.uid()
);
create policy spare_parts_update_office on public.spare_parts
for update to authenticated
using (
 public.is_profile_active()
 and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
)
with check (
 public.is_profile_active()
 and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
);
drop policy if exists spare_part_movements_insert_office on public.spare_part_stock_movements;
create policy spare_part_movements_insert_office on public.spare_part_stock_movements
for insert to authenticated
with check (
 public.is_profile_active()
 and (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role))
 and created_by=auth.uid()
 and usage_id is null
 and movement_type in ('entree','ajustement')
);
commit;