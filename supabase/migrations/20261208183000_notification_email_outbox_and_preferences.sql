create table public.user_notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_notification_preferences enable row level security;
create policy notification_preferences_read_own on public.user_notification_preferences
  for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_profile_active()));
create policy notification_preferences_insert_own on public.user_notification_preferences
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_profile_active()));
create policy notification_preferences_update_own on public.user_notification_preferences
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_profile_active()))
  with check (user_id = (select auth.uid()) and (select public.is_profile_active()));
revoke all on public.user_notification_preferences from anon, authenticated;
grant select, insert on public.user_notification_preferences to authenticated;
grant update (email_enabled) on public.user_notification_preferences to authenticated;

create table public.notification_email_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.user_notifications(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','processing','sent','failed','skipped')),
  attempt_count integer not null default 0 check (attempt_count between 0 and 10),
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notification_email_outbox_pending_idx
  on public.notification_email_outbox(status, created_at)
  where status in ('pending','failed');
alter table public.notification_email_outbox enable row level security;
revoke all on public.notification_email_outbox from public, anon, authenticated;
grant select, update on public.notification_email_outbox to service_role;

create or replace function private.enqueue_notification_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if exists (
    select 1 from public.user_notification_preferences p
    where p.user_id = new.recipient_id and p.email_enabled = true
  ) then
    insert into public.notification_email_outbox(notification_id, recipient_id)
    values (new.id, new.recipient_id)
    on conflict (notification_id) do nothing;
  end if;
  return new;
end;
$function$;
revoke all on function private.enqueue_notification_email() from public, anon, authenticated;
drop trigger if exists enqueue_notification_email on public.user_notifications;
create trigger enqueue_notification_email
  after insert on public.user_notifications
  for each row execute function private.enqueue_notification_email();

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
      last_error = 'Adresse e-mail du compte absente.',
      updated_at = pg_catalog.now()
  where q.status in ('pending','failed') and q.attempt_count < 3
    and not exists (
      select 1 from auth.users u where u.id = q.recipient_id and u.email is not null and u.email <> ''
    );

  return query
  with candidates as (
    select q.id
    from public.notification_email_outbox q
    where q.status in ('pending','failed') and q.attempt_count < 3
    order by q.created_at
    for update skip locked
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

create or replace function public.claim_notification_email_batch(p_limit integer default 20)
returns table (
  outbox_id uuid,
  notification_id uuid,
  recipient_id uuid,
  recipient_email text,
  title text,
  body text
)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.claim_notification_email_batch(p_limit);
$function$;
revoke all on function public.claim_notification_email_batch(integer) from public, anon;
grant execute on function public.claim_notification_email_batch(integer) to authenticated;
