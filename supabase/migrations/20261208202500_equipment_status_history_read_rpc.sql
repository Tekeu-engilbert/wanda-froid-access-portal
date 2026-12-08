CREATE OR REPLACE FUNCTION private.list_equipment_status_history(p_equipment_id uuid)
RETURNS TABLE (
  id bigint,
  old_status text,
  new_status text,
  actor_id uuid,
  changed_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.is_profile_active(auth.uid())
     OR NOT (
       private.has_role(auth.uid(), 'admin'::public.app_role)
       OR private.has_role(auth.uid(), 'secretaire'::public.app_role)
     ) THEN
    RAISE EXCEPTION 'Accès réservé à l’administration et au secrétariat.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT h.id, h.old_status, h.new_status, h.actor_id, h.changed_at
  FROM private.equipment_status_change_log h
  WHERE h.equipment_id = p_equipment_id
  ORDER BY h.changed_at DESC, h.id DESC;
END;
$function$;

REVOKE ALL ON FUNCTION private.list_equipment_status_history(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_equipment_status_history(p_equipment_id uuid)
RETURNS TABLE (
  id bigint,
  old_status text,
  new_status text,
  actor_id uuid,
  changed_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.list_equipment_status_history(p_equipment_id);
$function$;

REVOKE ALL ON FUNCTION public.list_equipment_status_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_equipment_status_history(uuid) TO authenticated;
