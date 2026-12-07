-- Prevent reactivating equipment while its client or linked site is archived.
CREATE OR REPLACE FUNCTION private.enforce_active_client_site_links()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
DECLARE
  parent_status text;
  linked_site_status text;
  must_validate boolean;
BEGIN
  IF TG_TABLE_NAME = 'client_sites' THEN
    must_validate := TG_OP = 'INSERT'
      OR NEW.status = 'actif'
      OR NEW.client_id IS DISTINCT FROM OLD.client_id;

    IF must_validate THEN
      SELECT c.status INTO parent_status
      FROM public.clients AS c
      WHERE c.id = NEW.client_id;

      IF parent_status IS DISTINCT FROM 'actif' THEN
        RAISE EXCEPTION 'Impossible de créer ou réactiver un site pour un client archivé ou inexistant.'
          USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'equipments' THEN
    must_validate := TG_OP = 'INSERT'
      OR NEW.client_id IS DISTINCT FROM OLD.client_id
      OR NEW.site_id IS DISTINCT FROM OLD.site_id
      OR NEW.status = 'en_service';

    IF must_validate THEN
      SELECT c.status INTO parent_status
      FROM public.clients AS c
      WHERE c.id = NEW.client_id;

      IF parent_status IS DISTINCT FROM 'actif' THEN
        RAISE EXCEPTION 'Impossible de créer, rattacher ou remettre en service un équipement d’un client archivé ou inexistant.'
          USING ERRCODE = '23514';
      END IF;

      IF NEW.site_id IS NOT NULL THEN
        SELECT s.status INTO linked_site_status
        FROM public.client_sites AS s
        WHERE s.id = NEW.site_id
          AND s.client_id = NEW.client_id;

        IF linked_site_status IS DISTINCT FROM 'actif' THEN
          RAISE EXCEPTION 'Un équipement remis en service doit être rattaché à un site actif du même client.'
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_active_client_before_equipment_write ON public.equipments;
CREATE TRIGGER enforce_active_client_before_equipment_write
BEFORE INSERT OR UPDATE OF client_id, site_id, status ON public.equipments
FOR EACH ROW EXECUTE FUNCTION private.enforce_active_client_site_links();
