-- WANDA FROID — Suivi des relances et horodatage des décisions de devis
begin;
alter table public.quotes add column if not exists next_reminder_at date, add column if not exists follow_up_note text;
alter table public.quotes drop constraint if exists quotes_next_reminder_only_when_sent;
alter table public.quotes add constraint quotes_next_reminder_only_when_sent check (next_reminder_at is null or status = 'envoye');
create or replace function private.track_quote_follow_up()
returns trigger language plpgsql set search_path = '' as $function$
begin
  if new.status is distinct from old.status then
    if new.status = 'envoye' then new.sent_at := coalesce(new.sent_at, now()); new.decided_at := null;
    elsif new.status in ('accepte', 'refuse') then new.decided_at := coalesce(new.decided_at, now()); new.next_reminder_at := null;
    elsif new.status in ('brouillon', 'annule', 'expire') then new.next_reminder_at := null;
    end if;
  end if;
  if new.status <> 'envoye' then new.next_reminder_at := null; end if;
  return new;
end;
$function$;
revoke all on function private.track_quote_follow_up() from public, anon, authenticated, service_role;
drop trigger if exists quotes_track_follow_up on public.quotes;
create trigger quotes_track_follow_up before update of status, next_reminder_at on public.quotes for each row execute function private.track_quote_follow_up();
comment on column public.quotes.next_reminder_at is 'Date locale prévue pour la prochaine relance manuelle du client; aucune relance automatique par e-mail.';
comment on column public.quotes.follow_up_note is 'Note interne de suivi commercial et retour client.';
commit;
