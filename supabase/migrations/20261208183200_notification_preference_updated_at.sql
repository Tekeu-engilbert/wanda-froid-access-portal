create or replace function private.touch_notification_preference_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $function$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$function$;
revoke all on function private.touch_notification_preference_updated_at() from public, anon, authenticated;
drop trigger if exists touch_notification_preference_updated_at on public.user_notification_preferences;
create trigger touch_notification_preference_updated_at
before update on public.user_notification_preferences
for each row execute function private.touch_notification_preference_updated_at();
