-- Client quote portal: never present HT as TTC when a line has no explicitly configured tax rate.
-- Preserve the existing secure client scoping by delegating to the previous SECURITY DEFINER implementation.

ALTER FUNCTION private.get_client_quote_tracking()
  RENAME TO get_client_quote_tracking_legacy;

REVOKE ALL ON FUNCTION private.get_client_quote_tracking_legacy() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.get_client_quote_tracking()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_result jsonb;
  v_quote jsonb;
  v_items jsonb;
  v_fixed_items jsonb;
  v_has_missing_tax boolean;
  v_quotes jsonb := '[]'::jsonb;
BEGIN
  v_result := private.get_client_quote_tracking_legacy();

  FOR v_quote IN
    SELECT item.value
    FROM jsonb_array_elements(coalesce(v_result -> 'quotes', '[]'::jsonb))
      WITH ORDINALITY AS item(value, position)
    ORDER BY item.position
  LOOP
    v_items := coalesce(v_quote -> 'items', '[]'::jsonb);

    SELECT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(v_items) AS item(value)
      WHERE jsonb_typeof(item.value -> 'tax_rate') IS DISTINCT FROM 'number'
    )
    INTO v_has_missing_tax;

    IF v_has_missing_tax THEN
      SELECT coalesce(
        jsonb_agg(
          CASE
            WHEN jsonb_typeof(item.value -> 'tax_rate') IS DISTINCT FROM 'number'
              THEN jsonb_set(
                jsonb_set(item.value, '{line_tax_amount}', 'null'::jsonb, true),
                '{line_total_ttc}', 'null'::jsonb, true
              )
            ELSE item.value
          END
          ORDER BY item.position
        ),
        '[]'::jsonb
      )
      INTO v_fixed_items
      FROM jsonb_array_elements(v_items) WITH ORDINALITY AS item(value, position);

      v_quote := jsonb_set(v_quote, '{items}', v_fixed_items, true);
      v_quote := jsonb_set(v_quote, '{total_tax}', 'null'::jsonb, true);
      v_quote := jsonb_set(v_quote, '{total_ttc}', 'null'::jsonb, true);
    END IF;

    v_quotes := v_quotes || jsonb_build_array(v_quote);
  END LOOP;

  RETURN jsonb_set(coalesce(v_result, '{}'::jsonb), '{quotes}', v_quotes, true);
END;
$function$;

REVOKE ALL ON FUNCTION private.get_client_quote_tracking() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_client_quote_tracking() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_client_quote_tracking()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $function$
  SELECT private.get_client_quote_tracking();
$function$;

REVOKE ALL ON FUNCTION public.get_client_quote_tracking() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_client_quote_tracking() TO authenticated;

COMMENT ON FUNCTION private.get_client_quote_tracking() IS
  'Returns only the authenticated client account data; TTC and tax totals remain NULL when any quote line has no explicit tax rate.';
