-- Journalise aussi les modifications bancaires sans stocker les valeurs sensibles.
create or replace function private.audit_company_settings_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_changed text[];
  v_sensitive boolean;
begin
  select coalesce(array_agg(key order by key), array[]::text[])
  into v_changed
  from jsonb_object_keys(to_jsonb(new)) as keys(key)
  where key not in ('iban','bic','bank_name','updated_at','updated_by')
    and to_jsonb(old) -> key is distinct from to_jsonb(new) -> key;

  v_sensitive :=
    (to_jsonb(old) -> 'iban' is distinct from to_jsonb(new) -> 'iban'
     or to_jsonb(old) -> 'bic' is distinct from to_jsonb(new) -> 'bic'
     or to_jsonb(old) -> 'bank_name' is distinct from to_jsonb(new) -> 'bank_name');

  if tg_op = 'INSERT' then
    v_changed := array['initialisation'];
  end if;

  if cardinality(v_changed) > 0 or v_sensitive then
    insert into public.audit_log(actor_id, action, table_name, record_id, details)
    values (
      auth.uid(), tg_op, 'company_settings', '1',
      jsonb_build_object('changed_fields', to_jsonb(v_changed), 'sensitive_bank_details_changed', v_sensitive)
    );
  end if;
  return new;
end;
$function$;

revoke all on function private.audit_company_settings_change() from public, anon, authenticated;