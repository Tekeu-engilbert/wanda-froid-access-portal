-- WANDA FROID: category-specific field checklists, snapshotted into each intervention report.
begin;
create table if not exists public.intervention_checklist_templates (
  id uuid primary key default gen_random_uuid(),
  equipment_category text not null unique,
  title text not null,
  items jsonb not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint intervention_checklist_templates_items_array check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 40)
);
alter table public.intervention_checklist_templates enable row level security;
revoke all on public.intervention_checklist_templates from anon, authenticated;
grant select on public.intervention_checklist_templates to authenticated;
drop policy if exists intervention_checklist_templates_active_read on public.intervention_checklist_templates;
create policy intervention_checklist_templates_active_read
on public.intervention_checklist_templates for select to authenticated
using (
  active and (select public.is_profile_active())
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
    or (select public.has_role((select auth.uid()), 'employe'::public.app_role))
    or (select public.has_role((select auth.uid()), 'technicien'::public.app_role))
  )
);

insert into public.intervention_checklist_templates (equipment_category,title,items) values
('Climatisation','Contrôles — climatisation', '[
 {"id":"visual","label":"État général, fixations et absence de dommages visibles","required":true},
 {"id":"filters","label":"Filtres : état, nettoyage ou remplacement si nécessaire","required":true},
 {"id":"indoor_coil","label":"Batterie intérieure et échange thermique contrôlés","required":true},
 {"id":"outdoor_coil","label":"Unité extérieure et échangeur contrôlés, dégagement suffisant","required":true},
 {"id":"condensate","label":"Évacuation des condensats contrôlée et nettoyée","required":true},
 {"id":"electrical","label":"Connexions électriques, protections et intensité contrôlées","required":true},
 {"id":"temperatures","label":"Températures de soufflage et de reprise relevées","required":true},
 {"id":"refrigerant","label":"Circuit frigorifique : pressions et recherche de fuite contrôlées","required":true},
 {"id":"operation","label":"Essai de fonctionnement et régulation vérifiés","required":true}
]'::jsonb),
('Chambre froide','Contrôles — chambre froide', '[
 {"id":"enclosure","label":"Panneaux, portes, joints et fermeture contrôlés","required":true},
 {"id":"evaporator","label":"Évaporateur, ventilateurs et dégivrage contrôlés","required":true},
 {"id":"condenser","label":"Condenseur propre, ventilé et sans obstruction","required":true},
 {"id":"drain","label":"Évacuation des condensats et siphon contrôlés","required":true},
 {"id":"temperature","label":"Température intérieure et consigne relevées","required":true},
 {"id":"alarms","label":"Alarmes, sondes et régulation testées","required":true},
 {"id":"electrical","label":"Alimentation, connexions et protections électriques contrôlées","required":true},
 {"id":"leaks","label":"Circuit frigorifique et recherche de fuite contrôlés","required":true},
 {"id":"operation","label":"Cycle complet de fonctionnement vérifié","required":true}
]'::jsonb),
('Vitrine réfrigérée','Contrôles — vitrine réfrigérée', '[
 {"id":"display","label":"Vitrage, portes, joints et fermeture contrôlés","required":true},
 {"id":"airflow","label":"Circulation d’air et ventilateurs contrôlés","required":true},
 {"id":"coil","label":"Évaporateur et condenseur contrôlés/nettoyés","required":true},
 {"id":"drain","label":"Évacuation des condensats contrôlée","required":true},
 {"id":"temperature","label":"Température produit/enceinte et consigne relevées","required":true},
 {"id":"defrost","label":"Dégivrage, sondes et régulation testés","required":true},
 {"id":"electrical","label":"Connexions et protections électriques contrôlées","required":true},
 {"id":"refrigerant","label":"Circuit frigorifique et étanchéité contrôlés","required":true},
 {"id":"operation","label":"Essai de fonctionnement réalisé","required":true}
]'::jsonb),
('Groupe frigorifique','Contrôles — groupe frigorifique', '[
 {"id":"compressor","label":"Compresseur : bruit, vibrations et fonctionnement contrôlés","required":true},
 {"id":"oil","label":"Niveau/état d’huile vérifié selon préconisations constructeur","required":true},
 {"id":"condenser","label":"Condenseur, ventilateurs et échange thermique contrôlés","required":true},
 {"id":"pressures","label":"Pressions HP/BP et paramètres de fonctionnement relevés","required":true},
 {"id":"electrical","label":"Intensités, connexions et protections électriques contrôlées","required":true},
 {"id":"safety","label":"Pressostats et organes de sécurité testés","required":true},
 {"id":"leaks","label":"Recherche de fuite et état du circuit frigorifique contrôlés","required":true},
 {"id":"operation","label":"Régulation et essai en charge vérifiés","required":true}
]'::jsonb),
('Pompe à chaleur','Contrôles — pompe à chaleur', '[
 {"id":"visual","label":"Unité intérieure/extérieure, supports et dégagements contrôlés","required":true},
 {"id":"filters","label":"Filtres, échangeurs et circulation d’air/eau contrôlés","required":true},
 {"id":"hydraulic","label":"Circuit hydraulique, pression et absence de fuite contrôlés","required":true},
 {"id":"electrical","label":"Connexions, protections et intensités électriques contrôlées","required":true},
 {"id":"temperatures","label":"Températures départ/retour et consignes relevées","required":true},
 {"id":"defrost","label":"Cycle de dégivrage et sondes vérifiés","required":true},
 {"id":"refrigerant","label":"Circuit frigorifique et étanchéité contrôlés","required":true},
 {"id":"safety","label":"Organes de sécurité et alarmes testés","required":true},
 {"id":"operation","label":"Essai en mode chauffage/refroidissement selon installation","required":true}
]'::jsonb),
('Froid commercial','Contrôles — froid commercial', '[
 {"id":"visual","label":"État général, accès et propreté de l’installation contrôlés","required":true},
 {"id":"evaporator","label":"Évaporateur, ventilateurs et circulation d’air contrôlés","required":true},
 {"id":"condenser","label":"Condenseur et ventilation contrôlés/nettoyés","required":true},
 {"id":"temperature","label":"Températures et consignes relevées","required":true},
 {"id":"drain","label":"Évacuation des condensats contrôlée","required":true},
 {"id":"electrical","label":"Connexions et protections électriques contrôlées","required":true},
 {"id":"refrigerant","label":"Circuit frigorifique et recherche de fuite contrôlés","required":true},
 {"id":"control","label":"Régulation, alarmes et sécurités testées","required":true},
 {"id":"operation","label":"Essai de fonctionnement réalisé","required":true}
]'::jsonb),
('Autre','Contrôles généraux — équipement', '[
 {"id":"visual","label":"État général et sécurité de l’installation contrôlés","required":true},
 {"id":"cleaning","label":"Propreté et dégagements autour de l’équipement vérifiés","required":true},
 {"id":"electrical","label":"Alimentation et protections électriques contrôlées si applicables","required":true},
 {"id":"connections","label":"Connexions, fixations et organes accessibles contrôlés","required":true},
 {"id":"operation","label":"Essai de fonctionnement réalisé","required":true},
 {"id":"recommendations","label":"Anomalies et recommandations consignées dans le rapport","required":true}
]'::jsonb)
on conflict (equipment_category) do nothing;

alter table public.intervention_reports
  add column if not exists checklist jsonb not null default '[]'::jsonb;
alter table public.intervention_reports
  drop constraint if exists intervention_reports_checklist_array;
alter table public.intervention_reports
  add constraint intervention_reports_checklist_array check (jsonb_typeof(checklist) = 'array');

create or replace function private.prepare_intervention_report()
returns trigger language plpgsql security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_item jsonb;
begin
  if tg_op = 'INSERT' then
    new.reference := 'RAP-' || to_char(current_date, 'YYYY') || '-' ||
      lpad(nextval('public.intervention_report_reference_seq')::text, 6, '0');
    new.created_by := auth.uid();
    new.status := 'brouillon';
  else
    if new.id is distinct from old.id
      or new.intervention_id is distinct from old.intervention_id
      or new.reference is distinct from old.reference
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Les liens et la référence du rapport sont immuables.' using errcode = '23514';
    end if;
    if old.status = 'valide' then
      raise exception 'Un rapport validé est définitif.' using errcode = '23514';
    end if;
    if old.status = 'soumis' and not (
      new.status in ('valide','a_corriger')
      and (
        (select public.has_role((select auth.uid()), 'admin'::public.app_role))
        or (select public.has_role((select auth.uid()), 'secretaire'::public.app_role))
      )
    ) then
      raise exception 'Un rapport soumis doit être traité par le secrétariat.' using errcode = '23514';
    end if;
    if old.status = 'a_corriger' and new.status not in ('a_corriger','soumis') then
      raise exception 'Le technicien doit corriger puis resoumettre le rapport.' using errcode = '23514';
    end if;
    if old.status = 'brouillon' and new.status = 'valide' then
      raise exception 'Le rapport doit être soumis avant validation.' using errcode = '23514';
    end if;
  end if;
  if jsonb_typeof(coalesce(new.checklist,'[]'::jsonb)) <> 'array' then
    raise exception 'La checklist doit être une liste de contrôles.' using errcode = '23514';
  end if;
  if new.arrival_time is not null and new.departure_time is not null
     and new.departure_time <= new.arrival_time then
    raise exception 'L’heure de départ doit être postérieure à l’arrivée.' using errcode = '23514';
  end if;
  if new.status = 'soumis' then
    if length(btrim(coalesce(new.technician_name,''))) < 2
      or length(btrim(coalesce(new.findings,''))) < 10
      or length(btrim(coalesce(new.work_done,''))) < 10
      or new.arrival_time is null or new.departure_time is null then
      raise exception 'Renseignez le technicien, les horaires, le constat et les travaux avant de soumettre.' using errcode = '23514';
    end if;
    for v_item in select value from jsonb_array_elements(new.checklist)
    loop
      if coalesce((v_item->>'required')::boolean,false)
         and coalesce((v_item->>'checked')::boolean,false) is not true then
        raise exception 'Tous les contrôles obligatoires de la checklist doivent être effectués avant la soumission.' using errcode = '23514';
      end if;
    end loop;
    if tg_op = 'INSERT' or old.status in ('brouillon','a_corriger') then
      new.submitted_at := now();
      if tg_op = 'UPDATE' and old.status = 'a_corriger' then new.review_note := null; end if;
    end if;
  end if;
  if new.status in ('valide','a_corriger') and old.status = 'soumis' then
    if new.status = 'a_corriger' and length(btrim(coalesce(new.review_note,''))) < 5 then
      raise exception 'Précisez les corrections attendues (5 caractères minimum).' using errcode = '23514';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$function$;
commit;
