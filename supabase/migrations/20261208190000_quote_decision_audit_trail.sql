-- WANDA FROID — Traçabilité serveur des décisions de devis
-- Toute transition envoye -> accepte/refuse est horodatée et journalisée en base.
begin;

alter table public.quotes
  add column if not exists decided_by uuid references auth.users(id) on delete set null;

create index if not exists quotes_decided_by_idx
  on public.quotes(decided_by)
  where decided_by is not null;

create or replace function private.stamp_quote_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.status = 'envoye' and new.status in ('accepte', 'refuse') then
    if auth.uid() is null or not coalesce(private.is_profile_active(auth.uid()), false) then
      raise exception 'Une décision de devis doit être rattachée à un utilisateur actif.'
        using errcode = '42501';
    end if;
    new.decided_at := coalesce(new.decided_at, now());
    new.decided_by := auth.uid();
  elsif new.status not in ('accepte', 'refuse') then
    new.decided_at := null;
    new.decided_by := null;
  end if;
  return new;
end;
$function$;

revoke all on function private.stamp_quote_decision() from public, anon, authenticated, service_role;

drop trigger if exists quotes_stamp_decision on public.quotes;
create trigger quotes_stamp_decision
before update of status on public.quotes
for each row
when (old.status is distinct from new.status)
execute function private.stamp_quote_decision();

create or replace function private.log_quote_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_decision_label text;
  v_actor_label text;
begin
  if old.status = 'envoye' and new.status in ('accepte', 'refuse') then
    v_decision_label := case new.status
      when 'accepte' then 'accepté'
      else 'refusé'
    end;
    v_actor_label := case
      when exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.client_id = new.client_id
      ) then 'Décision enregistrée depuis le portail client'
      else 'Décision enregistrée par un membre de l’équipe'
    end;

    insert into public.quote_communications (
      quote_id, event_type, direction, status, subject, details,
      occurred_at, created_by
    ) values (
      new.id, 'note', 'interne', 'effectue',
      'Décision du client : ' || v_decision_label,
      v_actor_label || '. Statut précédent : envoyé. Nouveau statut : ' ||
        v_decision_label || '.',
      coalesce(new.decided_at, now()),
      auth.uid()
    );
  end if;
  return new;
end;
$function$;

revoke all on function private.log_quote_decision() from public, anon, authenticated, service_role;

drop trigger if exists quotes_log_decision on public.quotes;
create trigger quotes_log_decision
after update of status on public.quotes
for each row
when (old.status is distinct from new.status)
execute function private.log_quote_decision();

commit;
