create or replace function private.get_notification_email_queue_summary()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_summary jsonb;
begin
  if v_user_id is null or not exists (
    select 1
    from public.profiles p
    join public.user_roles r on r.user_id = p.id
    where p.id = v_user_id
      and p.actif
      and r.role in ('admin'::public.app_role, 'secretaire'::public.app_role)
  ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'pending', count(*) filter (where q.status = 'pending'),
    'processing', count(*) filter (where q.status = 'processing'),
    'sent', count(*) filter (where q.status = 'sent'),
    'failed', count(*) filter (where q.status = 'failed'),
    'skipped', count(*) filter (where q.status = 'skipped'),
    'stale_processing', count(*) filter (
      where q.status = 'processing'
        and q.updated_at < pg_catalog.now() - interval '15 minutes'
    ),
    'exhausted', count(*) filter (
      where q.status in ('failed', 'processing') and q.attempt_count >= 3
    )
  )
  into v_summary
  from public.notification_email_outbox q;

  return coalesce(v_summary, '{}'::jsonb);
end;
$function$;

revoke all on function private.get_notification_email_queue_summary() from public, anon, authenticated;
grant execute on function private.get_notification_email_queue_summary() to authenticated;

create or replace function public.get_notification_email_queue_summary()
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.get_notification_email_queue_summary();
$function$;

revoke all on function public.get_notification_email_queue_summary() from public, anon;
grant execute on function public.get_notification_email_queue_summary() to authenticated;
