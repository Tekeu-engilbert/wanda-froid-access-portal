CREATE OR REPLACE FUNCTION private.link_intervention_part_usage_equipment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_intervention record;
  v_equipment record;
BEGIN
  SELECT i.client_id, i.site_id, i.equipment_id
    INTO v_intervention
  FROM public.interventions i
  WHERE i.id = NEW.intervention_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Intervention introuvable pour cette consommation.'
      USING ERRCODE = '23503';
  END IF;

  IF v_intervention.equipment_id IS NULL THEN
    RAISE EXCEPTION 'Associez un équipement à l’intervention avant d’enregistrer une pièce.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.equipment_id IS NOT NULL
     AND NEW.equipment_id IS DISTINCT FROM v_intervention.equipment_id THEN
    RAISE EXCEPTION 'L’équipement de la consommation doit être celui de l’intervention.'
      USING ERRCODE = '23514';
  END IF;

  NEW.equipment_id := v_intervention.equipment_id;

  SELECT e.client_id, e.site_id
    INTO v_equipment
  FROM public.equipments e
  WHERE e.id = NEW.equipment_id;

  IF NOT FOUND OR v_equipment.client_id IS DISTINCT FROM v_intervention.client_id THEN
    RAISE EXCEPTION 'L’équipement doit appartenir au même client que l’intervention.'
      USING ERRCODE = '23514';
  END IF;

  IF v_equipment.site_id IS NOT NULL
     AND v_equipment.site_id IS DISTINCT FROM v_intervention.site_id THEN
    RAISE EXCEPTION 'L’équipement et l’intervention doivent être rattachés au même site.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.link_intervention_part_usage_equipment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS intervention_part_usage_equipment_link ON public.intervention_part_usages;
CREATE TRIGGER intervention_part_usage_equipment_link
BEFORE INSERT OR UPDATE OF intervention_id, equipment_id
ON public.intervention_part_usages
FOR EACH ROW
EXECUTE FUNCTION private.link_intervention_part_usage_equipment();
