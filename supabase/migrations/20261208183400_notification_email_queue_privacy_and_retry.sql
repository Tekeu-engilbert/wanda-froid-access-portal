create policy notification_email_outbox_deny_clients
  on public.notification_email_outbox
  for all
  to anon, authenticated
  using (false)
  with check (false);

create or replace function private.claim_notification_email_batch(p_limit integer default 20)
returns table (
  outbox_id uuid,
  notification_id uuid,
  recipient_id uuid,
  recipient_email text,
  title text,
  body text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p
    join public.user_roles r on r.user_id = p.id
    where p.id = v_user_id and p.actif
      and r.role in ('admin'::public.app_role, 'secretaire'::public.app_role)
  ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  update public.notification_email_outbox q
  set status = 'skipped',
      last_error = case
        when not exists (
          select 1 from public.user_notification_preferences p
          where p.user_id = q.recipient_id and p.email_enabled = true
        ) then 'Notifications e-mail désactivées par le destinataire.'
        when not exists (
          select 1 from public.profiles p where p.id = q.recipient_id and p.actif
        ) then 'Compte destinataire inactif.'
        else 'Adresse e-mail du compte absente.'
      end,
      updated_at = pg_catalog.now()
  where q.status in ('pending','failed') and q.attempt_count < 3
    and (
      not exists (
        select 1 from public.user_notification_preferences p
        where p.user_id = q.recipient_id and p.email_enabled = true
      )
      or not exists (
        select 1 from public.profiles p where p.id = q.recipient_id and p.actif
      )
      or not exists (
        select 1 from auth.users u where u.id = q.recipient_id and u.email is not null and u.email <> ''
      )
    );

  return query
  with candidates as (
    select q.id
    from public.notification_email_outbox q
    join public.user_notification_preferences pref
      on pref.user_id = q.recipient_id and pref.email_enabled = true
    join public.profiles profile
      on profile.id = q.recipient_id and profile.actif
    join auth.users u
      on u.id = q.recipient_id and u.email is not null and u.email <> ''
    where (q.status in ('pending','failed') and q.attempt_count < 3)
       or (q.status = 'processing' and q.updated_at < pg_catalog.now() - interval '15 minutes')
    order by q.created_at
    for update of q skip locked
    limit least(greatest(coalesce(p_limit,20),1),50)
  ),
  claimed as (
    update public.notification_email_outbox q
    set status = 'processing',
        attempt_count = q.attempt_count + 1,
        updated_at = pg_catalog.now(),
        last_error = null
    from candidates c
    where q.id = c.id
    returning q.id, q.notification_id, q.recipient_id
  )
  select c.id, c.notification_id, c.recipient_id, u.email::text, n.title, n.body
  from claimed c
  join auth.users u on u.id = c.recipient_id
  join public.user_notifications n on n.id = c.notification_id;
end;
$function$;
revoke all on function private.claim_notification_email_batch(integer) from public, anon, authenticated;
