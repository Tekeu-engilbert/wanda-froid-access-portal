begin;
create or replace function private.respond_to_client_quote(p_quote_id uuid, p_decision text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_client_id uuid;
  v_quote public.quotes%rowtype;
begin
  if v_user_id is null or not coalesce(private.is_profile_active(v_user_id), false) then
    raise exception 'Session invalide ou profil inactif.' using errcode='42501';
  end if;
  if p_decision not in ('accepte','refuse') then
    raise exception 'Décision non autorisée.' using errcode='22023';
  end if;
  select p.client_id into v_client_id from public.profiles p where p.id = v_user_id and p.actif is true;
  if v_client_id is null then raise exception 'Aucune fiche client associée à ce compte.' using errcode='42501'; end if;
  select q.* into v_quote from public.quotes q
  where q.id = p_quote_id and q.client_id = v_client_id and q.archived_at is null for update;
  if not found then raise exception 'Devis introuvable ou inaccessible.' using errcode='P0002'; end if;
  if v_quote.status <> 'envoye' then raise exception 'Ce devis ne peut plus recevoir de décision.' using errcode='23514'; end if;
  if v_quote.valid_until is not null and v_quote.valid_until < (now() at time zone 'Europe/Paris')::date then
    raise exception 'La validité de ce devis est expirée. Contactez WANDA FROID.' using errcode='23514';
  end if;
  update public.quotes set status = p_decision where id = p_quote_id and client_id = v_client_id and status = 'envoye';
  return jsonb_build_object('quote_id',p_quote_id,'status',p_decision,'decided_at',now());
end;
$function$;
revoke all on function private.respond_to_client_quote(uuid,text) from public, anon;
grant execute on function private.respond_to_client_quote(uuid,text) to authenticated;
create or replace function public.respond_to_client_quote(p_quote_id uuid, p_decision text)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.respond_to_client_quote(p_quote_id,p_decision); $function$;
revoke all on function public.respond_to_client_quote(uuid,text) from public, anon;
grant execute on function public.respond_to_client_quote(uuid,text) to authenticated;
commit;