-- Keep a contract visit consistent with its linked intervention.
-- An active intervention must be cancelled before its parent visit can be cancelled.
create or replace function private.guard_contract_visit_integrity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_contract public.contracts%rowtype;
  v_intervention_status text;
  v_schedule_changed boolean;
begin
  v_schedule_changed := tg_op = 'INSERT'
    or new.contract_id is distinct from old.contract_id
    or new.client_id is distinct from old.client_id
    or new.scheduled_date is distinct from old.scheduled_date;

  if tg_op = 'INSERT' then
    if new.status <> 'planifiee' then
      raise exception 'Une nouvelle visite doit commencer au statut planifiée.' using errcode = '23514';
    end if;
  else
    if old.status = 'realisee' and new.status is distinct from old.status then
      raise exception 'Une visite réalisée ne peut plus être réactivée ou annulée.' using errcode = '23514';
    end if;
    if old.status = 'annulee' and new.status not in ('annulee', 'planifiee') then
      raise exception 'Une visite annulée peut uniquement être réactivée.' using errcode = '23514';
    end if;
    if old.status = 'planifiee' and new.status not in ('planifiee', 'annulee', 'realisee') then
      raise exception 'Transition de statut de visite non autorisée.' using errcode = '23514';
    end if;
    if old.status = 'planifiee' and new.status = 'annulee' and old.intervention_id is not null then
      select status into v_intervention_status from public.interventions where id = old.intervention_id;
      if v_intervention_status is distinct from 'annulee' then
        raise exception 'Annulez d’abord l’intervention liée avant d’annuler la visite du contrat.' using errcode = '23514';
      end if;
    end if;
  end if;

  if v_schedule_changed then
    select * into v_contract from public.contracts
    where id = new.contract_id and client_id = new.client_id;
    if not found then
      raise exception 'Le contrat et le client de la visite ne correspondent pas.' using errcode = '23503';
    end if;
    if v_contract.status <> 'actif' then
      raise exception 'Une visite ne peut être planifiée que sur un contrat actif.' using errcode = '23514';
    end if;
    if new.scheduled_date < v_contract.start_date or new.scheduled_date > v_contract.end_date then
      raise exception 'La date de visite doit appartenir à la période de validité du contrat.' using errcode = '23514';
    end if;
  end if;

  if new.status = 'realisee' then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status = 'planifiee' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_contract_visit_integrity() from public, anon, authenticated;
