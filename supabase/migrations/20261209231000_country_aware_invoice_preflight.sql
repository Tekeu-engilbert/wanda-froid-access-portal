-- Replace France-specific pre-issuance assumptions with country-aware checks.
-- This remains a read-only preview: no invoice is issued and no fiscal number is allocated.
create or replace function public.preview_customer_invoice_issue(p_invoice_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_invoice public.invoices%rowtype;
  v_quote public.quotes%rowtype;
  v_client public.clients%rowtype;
  v_company record;
  v_country_code text;
  v_item_count integer := 0;
  v_items_without_vat integer := 0;
  v_blockers text[] := array[]::text[];
  v_warnings text[] := array[]::text[];
begin
  if auth.uid() is null
     or not coalesce(public.is_profile_active((select auth.uid())), false)
     or not (
       coalesce(public.has_role((select auth.uid()), 'admin'::public.app_role), false)
       or coalesce(public.has_role((select auth.uid()), 'secretaire'::public.app_role), false)
     ) then
    raise exception 'Accès réservé à l’administration et au secrétariat.'
      using errcode = '42501';
  end if;

  select i.* into v_invoice
  from public.invoices i
  where i.id = p_invoice_id;

  if not found then
    raise exception 'Projet de facture introuvable ou inaccessible.'
      using errcode = 'P0002';
  end if;

  if v_invoice.status <> 'brouillon' then
    v_blockers := array_append(v_blockers, 'Le document doit rester au statut brouillon.');
  end if;
  if v_invoice.archived_at is not null then
    v_blockers := array_append(v_blockers, 'Le projet est archivé.');
  end if;

  select q.* into v_quote
  from public.quotes q
  where q.id = v_invoice.source_quote_id;

  if not found then
    v_blockers := array_append(v_blockers, 'Le devis source est introuvable.');
  else
    if v_quote.status <> 'accepte' then
      v_blockers := array_append(v_blockers, 'Le devis source doit être accepté.');
    end if;
    if v_quote.archived_at is not null then
      v_blockers := array_append(v_blockers, 'Le devis source est archivé.');
    end if;
    if v_quote.currency <> v_invoice.currency then
      v_blockers := array_append(v_blockers, 'La devise du projet diffère de celle du devis source.');
    end if;
  end if;

  select c.* into v_client
  from public.clients c
  where c.id = v_invoice.client_id;

  if not found then
    v_blockers := array_append(v_blockers, 'Le client est introuvable.');
  else
    if v_client.status <> 'actif' then
      v_blockers := array_append(v_blockers, 'Le client doit être actif.');
    end if;
    if nullif(btrim(v_client.billing_address), '') is null
       or nullif(btrim(v_client.billing_postal_code), '') is null
       or nullif(btrim(v_client.billing_city), '') is null then
      v_blockers := array_append(v_blockers, 'Adresse de facturation du client incomplète.');
    end if;
  end if;

  select count(*)::integer,
         count(*) filter (where ii.tax_rate is null)::integer
    into v_item_count, v_items_without_vat
  from public.invoice_items ii
  where ii.invoice_id = p_invoice_id;

  if v_item_count = 0 then
    v_blockers := array_append(v_blockers, 'Le projet ne contient aucune ligne.');
  elsif v_items_without_vat > 0 then
    v_blockers := array_append(v_blockers, 'Un taux de taxe manque sur au moins une ligne. Aucun taux ne sera supposé.');
  end if;

  select * into v_company
  from public.company_document_profile
  limit 1;

  if not found then
    v_blockers := array_append(v_blockers, 'Le profil documentaire sécurisé de l’entreprise est indisponible.');
  else
    v_country_code := upper(coalesce(
      nullif(btrim(v_company.country_code), ''),
      case when lower(btrim(coalesce(v_company.country, ''))) = 'france' then 'FR' else '' end
    ));

    if nullif(btrim(v_company.company_name), '') is null then
      v_blockers := array_append(v_blockers, 'Dénomination sociale de l’entreprise manquante.');
    end if;
    if nullif(btrim(v_company.country), '') is null then
      v_blockers := array_append(v_blockers, 'Pays d’immatriculation de l’entreprise manquant.');
    end if;
    if v_country_code = 'FR' then
      if nullif(btrim(v_company.siren), '') is null then
        v_blockers := array_append(v_blockers, 'SIREN de l’entreprise manquant.');
      end if;
      if nullif(btrim(v_company.siret), '') is null then
        v_blockers := array_append(v_blockers, 'SIRET de l’entreprise manquant.');
      end if;
    elsif nullif(btrim(v_company.registration_number_label), '') is null
       or nullif(btrim(v_company.registration_number), '') is null then
      v_blockers := array_append(v_blockers, 'Identifiant et numéro d’immatriculation de l’entreprise manquants.');
    end if;
    if nullif(btrim(v_company.registered_address), '') is null
       or nullif(btrim(v_company.postal_code), '') is null
       or nullif(btrim(v_company.city), '') is null then
      v_blockers := array_append(v_blockers, 'Adresse officielle de l’entreprise incomplète.');
    end if;
    if nullif(btrim(v_company.legal_form), '') is null then
      v_blockers := array_append(v_blockers, 'Forme juridique de l’entreprise manquante.');
    end if;
    if nullif(btrim(v_company.tax_regime), '') is null then
      v_blockers := array_append(v_blockers, 'Régime fiscal de l’entreprise non confirmé.');
    end if;
    if v_company.vat_status is null or v_company.vat_status = 'a_confirmer' then
      v_blockers := array_append(v_blockers, 'Situation TVA / taxe de l’entreprise non confirmée.');
    end if;
    if v_company.fiscal_information_confirmed is distinct from true then
      v_blockers := array_append(v_blockers, 'La confirmation explicite des informations fiscales est absente.');
    end if;
    if nullif(btrim(v_company.vat_number), '') is null then
      v_warnings := array_append(v_warnings, 'Identifiant TVA ou fiscal complémentaire non renseigné.');
    end if;
    if nullif(btrim(v_company.payment_terms), '') is null then
      v_warnings := array_append(v_warnings, 'Conditions de paiement non renseignées.');
    end if;
    if nullif(btrim(v_company.contact_phone), '') is null
       and nullif(btrim(v_company.contact_email), '') is null then
      v_warnings := array_append(v_warnings, 'Aucune coordonnée téléphonique ou e-mail renseignée.');
    end if;
  end if;

  return jsonb_build_object(
    'invoice_id', p_invoice_id,
    'preparation_checks_passed', cardinality(v_blockers) = 0,
    'issuance_enabled', false,
    'blockers', to_jsonb(v_blockers),
    'warnings', to_jsonb(v_warnings),
    'issuance_blockers', jsonb_build_array(
      'Le cycle officiel de facturation client n’est pas encore activé.',
      'La numérotation fiscale et le gel irréversible du document ne sont pas encore implémentés.',
      'Aucun journal d’émission et de transmission fiscale n’est encore disponible.'
    ),
    'line_count', v_item_count,
    'lines_without_vat_rate', v_items_without_vat,
    'message', 'Contrôle en lecture seule : aucune émission, numérotation ou écriture financière n’a été créée.'
  );
end;
$function$;

revoke all on function public.preview_customer_invoice_issue(uuid) from public;
revoke all on function public.preview_customer_invoice_issue(uuid) from anon;
grant execute on function public.preview_customer_invoice_issue(uuid) to authenticated;
