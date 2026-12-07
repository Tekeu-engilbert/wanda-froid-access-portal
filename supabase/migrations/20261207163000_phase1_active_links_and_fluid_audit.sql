-- Phase 1 hardening: active parent links and immutable fluid correction history.

CREATE OR REPLACE FUNCTION private.enforce_active_client_site_links()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
DECLARE
  parent_status text;
  linked_site_status text;
BEGIN
  IF TG_TABLE_NAME = 'client_sites' THEN
    IF TG_OP = 'INSERT' OR NEW.status = 'actif' OR NEW.client_id IS DISTINCT FROM OLD.client_id THEN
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
    IF TG_OP = 'INSERT' OR NEW.client_id IS DISTINCT FROM OLD.client_id OR NEW.site_id IS DISTINCT FROM OLD.site_id THEN
      SELECT c.status INTO parent_status
      FROM public.clients AS c
      WHERE c.id = NEW.client_id;

      IF parent_status IS DISTINCT FROM 'actif' THEN
        RAISE EXCEPTION 'Impossible de créer ou rattacher un équipement à un client archivé ou inexistant.'
          USING ERRCODE = '23514';
      END IF;

      IF NEW.site_id IS NOT NULL THEN
        SELECT s.status INTO linked_site_status
        FROM public.client_sites AS s
        WHERE s.id = NEW.site_id
          AND s.client_id = NEW.client_id;

        IF linked_site_status IS DISTINCT FROM 'actif' THEN
          RAISE EXCEPTION 'Un équipement doit être rattaché à un site actif du même client.'
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_active_client_before_site_write ON public.client_sites;
CREATE TRIGGER enforce_active_client_before_site_write
BEFORE INSERT OR UPDATE OF client_id, status ON public.client_sites
FOR EACH ROW EXECUTE FUNCTION private.enforce_active_client_site_links();

DROP TRIGGER IF EXISTS enforce_active_client_before_equipment_write ON public.equipments;
CREATE TRIGGER enforce_active_client_before_equipment_write
BEFORE INSERT OR UPDATE OF client_id, site_id ON public.equipments
FOR EACH ROW EXECUTE FUNCTION private.enforce_active_client_site_links();

ALTER TABLE public.equipment_fluids
  ADD COLUMN IF NOT EXISTS change_reason text;

GRANT UPDATE (change_reason) ON public.equipment_fluids TO authenticated;

CREATE TABLE IF NOT EXISTS private.equipment_fluid_change_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  equipment_fluid_id uuid NOT NULL REFERENCES public.equipment_fluids(id) ON DELETE RESTRICT,
  equipment_id uuid NOT NULL REFERENCES public.equipments(id) ON DELETE RESTRICT,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 5 AND 500),
  before_values jsonb NOT NULL,
  after_values jsonb NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.equipment_fluid_change_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.equipment_fluid_change_log FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE private.equipment_fluid_change_log_id_seq FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.audit_equipment_fluid_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  old_values jsonb;
  new_values jsonb;
  actor uuid;
BEGIN
  old_values := jsonb_build_object(
    'refrigerant_code', OLD.refrigerant_code,
    'charge_kg', OLD.charge_kg,
    'gwp', OLD.gwp,
    'installed_at', OLD.installed_at,
    'recovered_kg', OLD.recovered_kg,
    'notes', OLD.notes
  );
  new_values := jsonb_build_object(
    'refrigerant_code', NEW.refrigerant_code,
    'charge_kg', NEW.charge_kg,
    'gwp', NEW.gwp,
    'installed_at', NEW.installed_at,
    'recovered_kg', NEW.recovered_kg,
    'notes', NEW.notes
  );

  IF old_values IS NOT DISTINCT FROM new_values THEN
    RETURN NEW;
  END IF;

  IF length(btrim(coalesce(NEW.change_reason, ''))) < 5
     OR length(btrim(NEW.change_reason)) > 500 THEN
    RAISE EXCEPTION 'Le motif de correction doit contenir entre 5 et 500 caractères.'
      USING ERRCODE = '23514';
  END IF;

  actor := auth.uid();

  IF actor IS NOT NULL AND NOT (
    private.has_role(actor, 'admin'::public.app_role)
    OR private.has_role(actor, 'secretaire'::public.app_role)
    OR private.has_role(actor, 'technicien'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'Rôle insuffisant pour corriger un fluide frigorigène.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.equipment_fluid_change_log (
    equipment_fluid_id, equipment_id, actor_id, reason, before_values, after_values
  ) VALUES (
    NEW.id, NEW.equipment_id, actor, btrim(NEW.change_reason), old_values, new_values
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.audit_equipment_fluid_update() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS audit_equipment_fluid_update ON public.equipment_fluids;
CREATE TRIGGER audit_equipment_fluid_update
AFTER UPDATE ON public.equipment_fluids
FOR EACH ROW EXECUTE FUNCTION private.audit_equipment_fluid_update();
