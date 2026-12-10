-- Replace deployment-specific Paris timezone assumptions with the configured company timezone.
-- Also remove the remaining WANDA FROID label from the last-admin protection message.
-- This migration changes function definitions only; it does not alter business records.

CREATE OR REPLACE FUNCTION private.company_timezone_for_business()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT NULLIF(BTRIM(cs.timezone), '')
  FROM public.company_settings cs
  WHERE cs.id = 1;
$function$;

REVOKE ALL ON FUNCTION private.company_timezone_for_business() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.company_timezone_for_business() TO authenticated, service_role;

DO $migration$
DECLARE
  v_function record;
  v_definition text;
  v_updated_definition text;
  v_updated_count integer := 0;
BEGIN
  IF to_regprocedure('private.company_timezone_for_business()') IS NULL THEN
    RAISE EXCEPTION 'private.company_timezone_for_business() must exist before applying company timezone portability.';
  END IF;

  FOR v_function IN
    SELECT p.oid
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.prokind = 'f'
      AND n.nspname IN ('public', 'private')
      AND (
        pg_get_functiondef(p.oid) LIKE '%''Europe/Paris''%'
        OR pg_get_functiondef(p.oid) ILIKE '%WANDA FROID%'
      )
  LOOP
    v_definition := pg_get_functiondef(v_function.oid);
    v_updated_definition := replace(
      v_definition,
      '''Europe/Paris''',
      'coalesce(private.company_timezone_for_business(), ''UTC'')'
    );
    v_updated_definition := replace(
      v_updated_definition,
      'Europe/Paris',
      'fuseau horaire de votre entreprise'
    );
    v_updated_definition := replace(
      v_updated_definition,
      'WANDA FROID',
      'votre entreprise'
    );

    IF v_updated_definition IS DISTINCT FROM v_definition THEN
      EXECUTE v_updated_definition;
      v_updated_count := v_updated_count + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'Updated % company-specific function definitions.', v_updated_count;
END;
$migration$;
