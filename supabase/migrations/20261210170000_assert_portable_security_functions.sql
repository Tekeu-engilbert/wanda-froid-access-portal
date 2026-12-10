-- Fail a fresh installation if company-specific values remain in active SQL functions
-- or if authenticated users can change their own account activation flag.
DO $assertion$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.prokind = 'f'
      AND n.nspname IN ('public', 'private')
      AND (
        pg_get_functiondef(p.oid) LIKE '%''Europe/Paris''%'
        OR pg_get_functiondef(p.oid) ILIKE '%WANDA FROID%'
      )
  ) THEN
    RAISE EXCEPTION 'A SQL function still contains a fixed company name or Europe/Paris timezone.';
  END IF;

  IF has_column_privilege('authenticated', 'public.profiles', 'actif', 'UPDATE') THEN
    RAISE EXCEPTION 'Authenticated users must not be able to update profiles.actif directly.';
  END IF;
END;
$assertion$;
