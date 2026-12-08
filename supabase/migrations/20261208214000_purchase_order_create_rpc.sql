begin;
create or replace function private.create_purchase_order(
  p_reference text,
  p_supplier_id uuid,
  p_order_date date,
  p_expected_date date,
  p_notes text,
  p_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order_id uuid;
  v_line jsonb;
  v_part public.spare_parts%rowtype;
  v_qty numeric(12,3);
  v_cost numeric(12,4);
begin
  if auth.uid() is null or not public.is_profile_active()
     or not (public.has_role(auth.uid(),'admin'::public.app_role) or public.has_role(auth.uid(),'secretaire'::public.app_role)) then
    raise exception 'Accès réservé à l’administration et au secrétariat.' using errcode='42501';
  end if;
  if length(btrim(coalesce(p_reference,''))) < 3 then
    raise exception 'La référence de commande doit contenir au moins 3 caractères.' using errcode='22023';
  end if;
  if not exists(select 1 from public.suppliers where id=p_supplier_id and active=true) then
    raise exception 'Sélectionnez un fournisseur actif.' using errcode='23503';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines)=0 then
    raise exception 'Ajoutez au moins une ligne de pièce à la commande.' using errcode='22023';
  end if;
  insert into public.purchase_orders(reference,supplier_id,order_date,expected_date,notes,created_by)
  values(btrim(p_reference),p_supplier_id,coalesce(p_order_date,(now() at time zone 'Europe/Paris')::date),p_expected_date,nullif(btrim(p_notes),''),auth.uid())
  returning id into v_order_id;
  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_qty := (v_line->>'quantity')::numeric;
    v_cost := (v_line->>'unit_cost_ht')::numeric;
    if v_qty <= 0 or v_cost < 0 then
      raise exception 'Quantité ou coût d’achat invalide.' using errcode='23514';
    end if;
    select * into v_part from public.spare_parts
      where id=(v_line->>'spare_part_id')::uuid and active=true;
    if not found then raise exception 'Une pièce sélectionnée est inactive ou introuvable.' using errcode='23503'; end if;
    insert into public.purchase_order_items(purchase_order_id,spare_part_id,description,ordered_quantity,unit_cost_ht_snapshot)
    values(v_order_id,v_part.id,v_part.designation,v_qty,v_cost);
  end loop;
  insert into public.audit_log(actor_id,action,table_name,record_id,details)
  values(auth.uid(),'purchase_order_created','purchase_orders',v_order_id::text,jsonb_build_object('reference',btrim(p_reference),'supplier_id',p_supplier_id));
  return v_order_id;
end;
$function$;
revoke all on function private.create_purchase_order(text,uuid,date,date,text,jsonb) from public,anon,authenticated;
create or replace function public.create_purchase_order(
  p_reference text,p_supplier_id uuid,p_order_date date,p_expected_date date,p_notes text,p_lines jsonb
)
returns uuid language sql security invoker set search_path=''
as $$ select private.create_purchase_order(p_reference,p_supplier_id,p_order_date,p_expected_date,p_notes,p_lines); $$;
revoke all on function public.create_purchase_order(text,uuid,date,date,text,jsonb) from public,anon;
grant execute on function public.create_purchase_order(text,uuid,date,date,text,jsonb) to authenticated;
commit;