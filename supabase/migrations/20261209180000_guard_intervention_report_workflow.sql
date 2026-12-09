-- Server-side guardrails for field reports: technician ownership, review integrity
-- and duration arithmetic. Runs before prepare_intervention_report().
create or replace function private.guard_intervention_report_workflow()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_actor uuid := auth.uid();
  v_is_admin boolean;
  v_is_secretary boolean;
  v_is_technician boolean;
  v_intervention public.interventions%rowtype;
  v_gross_minutes integer;
  v_net_minutes integer;
begin
  if v_actor is null or not public.is_profile_active() then
    raise exception 'Un profil actif est requis pour gérer un rapport terrain.'
      using errcode = '42501';
  end if;

  v_is_admin := public.has_role(v_actor, 'admin'::public.app_role);
  v_is_secretary := public.has_role(v_actor, 'secretaire'::public.app_role);
  v_is_technician := public.has_role(v_actor, 'technicien'::public.app_role);

  if tg_op = 'INSERT' then
    if not v_is_technician then
      raise exception 'Seul le technicien affecté peut créer le rapport terrain.'
        using errcode = '42501';
    end if;

    select * into v_intervention
    from public.interventions
    where id = new.intervention_id
    for share;

    if not found
      or v_intervention.assigned_technician_id is distinct from v_actor
      or v_intervention.status not in ('en_route','en_cours','en_attente','terminee') then
      raise exception 'Le rapport doit appartenir à une intervention active affectée à ce technicien.'
        using errcode = '42501';
    end if;

    if new.reviewed_by is not null or new.reviewed_at is not null
      or new.submitted_at is not null or new.review_note is not null then
      raise exception 'Les informations de validation sont réservées au secrétariat.'
        using errcode = '42501';
    end if;
  else
    if old.status = 'valide' then
      raise exception 'Un rapport validé est définitif.'
        using errcode = '23514';
    end if;

    if v_is_admin or v_is_secretary then
      if old.status <> 'soumis' or new.status not in ('valide','a_corriger') then
        raise exception 'Le secrétariat ne peut traiter que les rapports soumis.'
          using errcode = '42501';
      end if;

      if (to_jsonb(new) - array['status','updated_at','reviewed_by','reviewed_at','review_note'])
         is distinct from
         (to_jsonb(old) - array['status','updated_at','reviewed_by','reviewed_at','review_note']) then
        raise exception 'La validation ne peut pas modifier le contenu du rapport.'
          using errcode = '42501';
      end if;
    elsif v_is_technician then
      if old.created_by is distinct from v_actor
        or old.status not in ('brouillon','a_corriger') then
        raise exception 'Seul le créateur technicien peut modifier son brouillon ou corriger son rapport.'
          using errcode = '42501';
      end if;

      select * into v_intervention
      from public.interventions
      where id = old.intervention_id
      for share;

      if not found or v_intervention.assigned_technician_id is distinct from v_actor then
        raise exception 'Le technicien n’est plus affecté à cette intervention.'
          using errcode = '42501';
      end if;

      if new.reviewed_by is distinct from old.reviewed_by
        or new.reviewed_at is distinct from old.reviewed_at
        or new.review_note is distinct from old.review_note
        or new.submitted_at is distinct from old.submitted_at then
        raise exception 'Le technicien ne peut pas modifier les métadonnées de validation.'
          using errcode = '42501';
      end if;

      if not (
        (old.status = 'brouillon' and new.status in ('brouillon','soumis'))
        or (old.status = 'a_corriger' and new.status in ('a_corriger','soumis'))
      ) then
        raise exception 'Transition de rapport non autorisée pour le technicien.'
          using errcode = '42501';
      end if;
    else
      raise exception 'Rôle non autorisé à modifier un rapport terrain.'
        using errcode = '42501';
    end if;
  end if;

  if new.arrival_time is not null and new.departure_time is not null then
    v_gross_minutes := extract(epoch from (new.departure_time - new.arrival_time))::integer / 60;
    v_net_minutes := v_gross_minutes - new.break_minutes;

    if v_gross_minutes <= 0
      or new.break_minutes < 0
      or new.break_minutes > v_gross_minutes
      or new.overtime_minutes < 0
      or new.overtime_minutes > v_net_minutes
      or (new.billable_minutes is not null and (
        new.billable_minutes < 0 or new.billable_minutes > v_net_minutes
      )) then
      raise exception 'Les pauses, heures supplémentaires et heures facturables doivent être cohérentes avec les heures de présence.'
        using errcode = '23514';
    end if;
  elsif new.status = 'soumis' then
    raise exception 'Les heures réelles d’arrivée et de départ sont obligatoires à la soumission.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

drop trigger if exists a_intervention_reports_workflow_guard on public.intervention_reports;
create trigger a_intervention_reports_workflow_guard
before insert or update on public.intervention_reports
for each row execute function private.guard_intervention_report_workflow();

revoke all on function private.guard_intervention_report_workflow() from public, anon, authenticated;
