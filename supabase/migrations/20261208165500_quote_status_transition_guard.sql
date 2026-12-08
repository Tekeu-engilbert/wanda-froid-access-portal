-- WANDA FROID — Verrouillage des transitions de statut des devis
begin;

create or replace function private.stamp_quote_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.status is distinct from new.status then
    if old.archived_at is not null then
      raise exception 'Restaurez le devis avant de modifier son statut.'
        using errcode = '23514';
    end if;

    if old.status = 'brouillon' and new.status not in ('envoye', 'annule') then
      raise exception 'Un brouillon doit être transmis avant de recevoir une décision.'
        using errcode = '23514';
    elsif old.status = 'envoye' and new.status not in ('accepte', 'refuse', 'annule', 'expire') then
      raise exception 'Transition de statut du devis non autorisée.'
        using errcode = '23514';
    elsif old.status in ('accepte', 'refuse', 'annule', 'expire') then
      raise exception 'Ce statut est définitif. Créez un nouveau devis si une correction est nécessaire.'
        using errcode = '23514';
    end if;

    if new.status = 'envoye' and new.sent_at is null then
      raise exception 'La transmission doit être horodatée par la procédure de confirmation d’envoi.'
        using errcode = '23514';
    end if;
  end if;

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

commit;
