begin;

create or replace function private.get_client_intervention_tracking()
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_client_id uuid;
  v_interventions jsonb;
begin
  if v_user_id is null or not coalesce(private.is_profile_active(v_user_id), false) then
    return jsonb_build_object('interventions', '[]'::jsonb);
  end if;
  select p.client_id into v_client_id from public.profiles p
  where p.id = v_user_id and p.actif is true;
  if v_client_id is null then return jsonb_build_object('interventions', '[]'::jsonb); end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', i.id, 'reference', i.reference, 'title', i.title,
      'intervention_type', i.intervention_type, 'status', i.status,
      'planned_start', i.planned_start, 'planned_end', i.planned_end,
      'started_at', i.started_at, 'completed_at', i.completed_at,
      'site_name', s.name, 'site_city', s.city, 'equipment_name', e.designation,
      'reports', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', r.id, 'reference', r.reference, 'visit_date', r.visit_date,
          'arrival_time', r.arrival_time, 'departure_time', r.departure_time,
          'findings', r.findings, 'work_done', r.work_done,
          'follow_up', r.follow_up, 'recommendations', r.recommendations,
          'client_comment', r.client_comment
        ) order by r.visit_date desc, r.created_at desc)
        from public.intervention_reports r
        where r.intervention_id = i.id and r.status = 'valide'
      ), '[]'::jsonb)
    ) order by i.planned_start desc
  ), '[]'::jsonb) into v_interventions
  from public.interventions i
  left join public.client_sites s on s.id = i.site_id
  left join public.equipments e on e.id = i.equipment_id
  where i.client_id = v_client_id;

  return jsonb_build_object('interventions', v_interventions);
end;
$function$;

revoke all on function private.get_client_intervention_tracking() from public, anon;
grant execute on function private.get_client_intervention_tracking() to authenticated;

create or replace function public.get_client_intervention_tracking()
returns jsonb language sql stable security invoker set search_path = ''
as $function$ select private.get_client_intervention_tracking(); $function$;
revoke all on function public.get_client_intervention_tracking() from public, anon;
grant execute on function public.get_client_intervention_tracking() to authenticated;

create or replace function private.get_client_quote_tracking()
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_client_id uuid;
  v_quotes jsonb;
begin
  if v_user_id is null or not coalesce(private.is_profile_active(v_user_id), false) then
    return jsonb_build_object('quotes', '[]'::jsonb);
  end if;
  select p.client_id into v_client_id from public.profiles p
  where p.id = v_user_id and p.actif is true;
  if v_client_id is null then return jsonb_build_object('quotes', '[]'::jsonb); end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id, 'reference', q.reference, 'subject', q.subject,
    'description', q.description, 'status', q.status, 'issue_date', q.issue_date,
    'valid_until', q.valid_until, 'currency', q.currency,
    'payment_terms', q.payment_terms, 'delivery_terms', q.delivery_terms,
    'sent_at', q.sent_at, 'decided_at', q.decided_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', qi.id, 'position', qi.position, 'description', qi.description,
        'quantity', qi.quantity, 'unit', qi.unit, 'unit_price', qi.unit_price,
        'discount_percent', qi.discount_percent, 'tax_rate', qi.tax_rate,
        'line_total_ht', coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2)),
        'line_tax_amount', coalesce(qi.line_tax_amount, round(
          coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))
          * coalesce(qi.tax_rate, 0) / 100, 2)),
        'line_total_ttc', coalesce(qi.line_total_ttc,
          coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))
          + coalesce(qi.line_tax_amount, round(
            coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))
            * coalesce(qi.tax_rate, 0) / 100, 2)))
      ) order by qi.position) from public.quote_items qi where qi.quote_id = q.id
    ), '[]'::jsonb),
    'total_ht', coalesce((select sum(coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))) from public.quote_items qi where qi.quote_id = q.id), 0),
    'total_tax', coalesce((select sum(coalesce(qi.line_tax_amount, round(
      coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))
      * coalesce(qi.tax_rate, 0) / 100, 2))) from public.quote_items qi where qi.quote_id = q.id), 0),
    'total_ttc', coalesce((select sum(coalesce(qi.line_total_ttc,
      coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))
      + coalesce(qi.line_tax_amount, round(
        coalesce(qi.line_total_ht, round(qi.quantity * qi.unit_price * (1 - qi.discount_percent / 100), 2))
        * coalesce(qi.tax_rate, 0) / 100, 2)))) from public.quote_items qi where qi.quote_id = q.id), 0)
  ) order by q.issue_date desc, q.created_at desc), '[]'::jsonb)
  into v_quotes
  from public.quotes q
  where q.client_id = v_client_id and q.archived_at is null and q.status <> 'brouillon';

  return jsonb_build_object('quotes', v_quotes);
end;
$function$;

revoke all on function private.get_client_quote_tracking() from public, anon;
grant execute on function private.get_client_quote_tracking() to authenticated;

create or replace function public.get_client_quote_tracking()
returns jsonb language sql stable security invoker set search_path = ''
as $function$ select private.get_client_quote_tracking(); $function$;
revoke all on function public.get_client_quote_tracking() from public, anon;
grant execute on function public.get_client_quote_tracking() to authenticated;

comment on function public.get_client_quote_tracking() is
  'Returns only non-draft, non-archived quotes belonging to the active authenticated client, with customer-facing line items and totals.';

commit;