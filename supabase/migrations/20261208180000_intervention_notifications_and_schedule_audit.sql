-- In-app notifications for intervention assignment, schedule and status changes.
-- Notifications are generated from the immutable intervention event journal.

create table public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  intervention_id uuid not null references public.interventions(id) on delete cascade,
  event_id bigint not null references public.intervention_events(id) on delete cascade,
  notification_type text not null check (notification_type in (
    'technician_assigned',
    'technician_unassigned',
    'appointment_created',
    'appointment_rescheduled',
    'intervention_status'
  )),
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint user_notifications_event_recipient_unique unique (event_id, recipient_id)
);

create index user_notifications_recipient_created_idx
  on public.user_notifications (recipient_id, created_at desc);
create index user_notifications_unread_idx
  on public.user_notifications (recipient_id, created_at desc)
  where read_at is null;

alter table public.user_notifications enable row level security;

create policy user_notifications_read_own
  on public.user_notifications
  for select
  to authenticated
  using (
    recipient_id = (select auth.uid())
    and (select public.is_profile_active())
  );

create policy user_notifications_mark_own_read
  on public.user_notifications
  for update
  to authenticated
  using (
    recipient_id = (select auth.uid())
    and (select public.is_profile_active())
  )
  with check (
    recipient_id = (select auth.uid())
    and (select public.is_profile_active())
  );

revoke all on table public.user_notifications from anon, authenticated;
grant select on table public.user_notifications to authenticated;
grant update (read_at) on table public.user_notifications to authenticated;

comment on table public.user_notifications is
  'Notifications privées adressées à un profil, générées depuis le journal des interventions.';
comment on column public.user_notifications.read_at is
  'Date de lecture; seul le destinataire peut la renseigner.';

-- Preserve the complete audit data and record exact before/after schedule and assignment values.
create or replace function private.audit_intervention_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_type text;
  v_details jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.intervention_events(intervention_id, actor_id, event_type, new_status, details)
    values (
      new.id,
      auth.uid(),
      'created',
      new.status,
      jsonb_build_object(
        'reference', new.reference,
        'title', new.title,
        'new_planned_start', new.planned_start,
        'new_planned_end', new.planned_end,
        'new_assigned_technician_id', new.assigned_technician_id
      )
    );
    return new;
  end if;

  if old.status is distinct from new.status then
    v_type := 'status_changed';
  elsif old.assigned_technician_id is distinct from new.assigned_technician_id then
    v_type := 'assigned';
  else
    v_type := 'updated';
  end if;

  v_details := jsonb_build_object(
    'title_changed', old.title is distinct from new.title,
    'schedule_changed', old.planned_start is distinct from new.planned_start
      or old.planned_end is distinct from new.planned_end,
    'assignment_changed', old.assigned_technician_id is distinct from new.assigned_technician_id,
    'old_planned_start', old.planned_start,
    'new_planned_start', new.planned_start,
    'old_planned_end', old.planned_end,
    'new_planned_end', new.planned_end,
    'old_assigned_technician_id', old.assigned_technician_id,
    'new_assigned_technician_id', new.assigned_technician_id
  );

  insert into public.intervention_events(
    intervention_id, actor_id, event_type, old_status, new_status, details
  )
  values (new.id, auth.uid(), v_type, old.status, new.status, v_details);

  return new;
end;
$function$;

create or replace function private.create_intervention_event_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_client_id uuid;
  v_assigned_technician_id uuid;
  v_reference text;
  v_title text;
  v_start timestamptz;
  v_end timestamptz;
  v_old_technician_id uuid;
  v_schedule_changed boolean := coalesce((new.details ->> 'schedule_changed')::boolean, false);
  v_assignment_changed boolean := coalesce((new.details ->> 'assignment_changed')::boolean, false);
  v_local_slot text;
  v_recipient record;
  v_notification_type text;
  v_notification_title text;
  v_notification_body text;
begin
  select i.client_id, i.assigned_technician_id, i.reference, i.title, i.planned_start, i.planned_end
    into v_client_id, v_assigned_technician_id, v_reference, v_title, v_start, v_end
  from public.interventions i
  where i.id = new.intervention_id;

  if not found then
    return new;
  end if;

  v_old_technician_id := nullif(new.details ->> 'old_assigned_technician_id', '')::uuid;
  v_local_slot := to_char(v_start at time zone 'Europe/Paris', 'DD/MM/YYYY "à" HH24:MI')
    || ' – ' || to_char(v_end at time zone 'Europe/Paris', 'HH24:MI');

  -- Notify the newly assigned technician, or the current technician when their
  -- appointment has moved or its operational status changed.
  if v_assigned_technician_id is not null
    and new.event_type in ('created', 'assigned', 'updated', 'status_changed')
    and (new.event_type in ('created', 'assigned', 'status_changed') or v_schedule_changed)
    and new.actor_id is distinct from v_assigned_technician_id
    and exists (
      select 1 from public.profiles p
      join public.user_roles ur on ur.user_id = p.id
      where p.id = v_assigned_technician_id
        and p.actif
        and ur.role = 'technicien'::public.app_role
    )
  then
    if new.event_type = 'created' or v_assignment_changed then
      v_notification_type := 'technician_assigned';
      v_notification_title := 'Nouvelle intervention affectée';
      v_notification_body := v_reference || ' — ' || v_title || '. Rendez-vous : ' || v_local_slot || '.';
    elsif v_schedule_changed then
      v_notification_type := 'appointment_rescheduled';
      v_notification_title := 'Intervention reprogrammée';
      v_notification_body := v_reference || ' — ' || v_title || '. Nouveau rendez-vous : ' || v_local_slot || '.';
    else
      v_notification_type := 'intervention_status';
      v_notification_title := 'Mise à jour de l’intervention';
      v_notification_body := v_reference || ' — ' || v_title || '. Statut : ' || coalesce(new.new_status, 'mis à jour') || '.';
    end if;

    insert into public.user_notifications(
      recipient_id, intervention_id, event_id, notification_type, title, body
    ) values (
      v_assigned_technician_id, new.intervention_id, new.id,
      v_notification_type, v_notification_title, v_notification_body
    ) on conflict (event_id, recipient_id) do nothing;
  end if;

  -- Tell the former technician that the intervention has been reassigned.
  if v_assignment_changed
    and v_old_technician_id is not null
    and v_old_technician_id is distinct from v_assigned_technician_id
    and new.actor_id is distinct from v_old_technician_id
    and exists (
      select 1 from public.profiles p
      join public.user_roles ur on ur.user_id = p.id
      where p.id = v_old_technician_id
        and p.actif
        and ur.role = 'technicien'::public.app_role
    )
  then
    insert into public.user_notifications(
      recipient_id, intervention_id, event_id, notification_type, title, body
    ) values (
      v_old_technician_id, new.intervention_id, new.id,
      'technician_unassigned',
      'Intervention réaffectée',
      v_reference || ' — ' || v_title || '. Cette intervention ne vous est plus affectée.'
    ) on conflict (event_id, recipient_id) do nothing;
  end if;

  -- Client portal accounts are linked through profiles.client_id. No email or
  -- phone data is copied into the notification payload.
  if new.event_type = 'created'
    or new.event_type = 'status_changed'
    or v_schedule_changed
    or v_assignment_changed
  then
    if new.event_type = 'created' then
      v_notification_type := 'appointment_created';
      v_notification_title := 'Nouvelle intervention planifiée';
      v_notification_body := v_reference || ' — ' || v_title || '. Rendez-vous : ' || v_local_slot || '.';
    elsif v_schedule_changed then
      v_notification_type := 'appointment_rescheduled';
      v_notification_title := 'Rendez-vous modifié';
      v_notification_body := v_reference || ' — ' || v_title || '. Nouveau rendez-vous : ' || v_local_slot || '.';
    else
      v_notification_type := 'intervention_status';
      v_notification_title := 'Suivi de votre intervention mis à jour';
      v_notification_body := v_reference || ' — ' || v_title || '. Le statut de votre intervention a été mis à jour.';
    end if;

    for v_recipient in
      select distinct p.id
      from public.profiles p
      join public.user_roles ur on ur.user_id = p.id
      where p.client_id = v_client_id
        and p.actif
        and ur.role = 'client'::public.app_role
        and p.id is distinct from new.actor_id
    loop
      insert into public.user_notifications(
        recipient_id, intervention_id, event_id, notification_type, title, body
      ) values (
        v_recipient.id, new.intervention_id, new.id,
        v_notification_type, v_notification_title, v_notification_body
      ) on conflict (event_id, recipient_id) do nothing;
    end loop;
  end if;

  return new;
end;
$function$;

revoke all on function private.create_intervention_event_notifications() from public, anon, authenticated;

drop trigger if exists intervention_event_notifications on public.intervention_events;
create trigger intervention_event_notifications
  after insert on public.intervention_events
  for each row execute function private.create_intervention_event_notifications();
