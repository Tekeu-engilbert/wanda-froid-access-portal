-- Replace deployment-specific Paris timezone assumptions with the configured company timezone.
-- Also remove the remaining WANDA FROID label from the last-admin protection message.
-- This migration changes function definitions only; it does not alter business records.

DO $migration$
DECLARE
  v_function record;
  v_definition text;
  v_updated_definition text;
  v_updated_count integer := 0;
BEGIN
  IF to_regprocedure('public.get_company_timezone()') IS NULL THEN
    RAISE EXCEPTION 'public.get_company_timezone() must exist before applying company timezone portability.';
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
      'coalesce(public.get_company_timezone(), ''UTC'')'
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
