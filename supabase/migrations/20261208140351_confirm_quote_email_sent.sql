begin;
create or replace function private.confirm_quote_email_sent(p_quote_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_user_id uuid:=auth.uid(); v_quote public.quotes%rowtype; v_client_email text;
begin
 if v_user_id is null or not coalesce(private.is_profile_active(v_user_id),false) then raise exception 'Session invalide ou profil inactif.' using errcode='42501'; end if;
 if not (public.has_role(v_user_id,'admin'::public.app_role) or public.has_role(v_user_id,'secretaire'::public.app_role)) then raise exception 'Seuls les administrateurs et secrétaires peuvent confirmer un envoi.' using errcode='42501'; end if;
 select q.* into v_quote from public.quotes q where q.id=p_quote_id and q.archived_at is null for update;
 if not found then raise exception 'Devis introuvable ou archivé.' using errcode='P0002'; end if;
 if v_quote.status<>'brouillon' then raise exception 'Seul un brouillon peut être transmis.' using errcode='23514'; end if;
 select c.email into v_client_email from public.clients c where c.id=v_quote.client_id;
 if nullif(btrim(v_client_email),'') is null then raise exception 'Adresse e-mail du client manquante.' using errcode='23514'; end if;
 if not exists(select 1 from public.quote_items qi where qi.quote_id=p_quote_id) then raise exception 'Ajoutez au moins une ligne au devis avant son envoi.' using errcode='23514'; end if;
 update public.quotes set status='envoye',sent_at=now(),updated_at=now() where id=p_quote_id;
 insert into public.quote_communications(quote_id,event_type,direction,status,subject,details,occurred_at,created_by)
 values(p_quote_id,'email','sortant','envoye','Transmission du devis '||v_quote.reference,'Envoi par e-mail confirmé manuellement par un membre de l’équipe. Destinataire : '||v_client_email||'.',now(),v_user_id);
 return jsonb_build_object('quote_id',p_quote_id,'status','envoye','sent_at',now());
end;
$function$;
revoke all on function private.confirm_quote_email_sent(uuid) from public,anon;
grant execute on function private.confirm_quote_email_sent(uuid) to authenticated;
create or replace function public.confirm_quote_email_sent(p_quote_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.confirm_quote_email_sent(p_quote_id); $function$;
revoke all on function public.confirm_quote_email_sent(uuid) from public,anon;
grant execute on function public.confirm_quote_email_sent(uuid) to authenticated;
commit;