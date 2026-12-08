create table if not exists public.service_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  audience text[] not null default array['particuliers','professionnels']::text[],
  short_description text not null,
  description text not null,
  pricing_mode text not null default 'sur_devis' check (pricing_mode in ('prix_fixe','a_partir_de','sur_devis')),
  price_amount numeric(12,2),
  currency text not null default 'EUR' check (currency = 'EUR'),
  price_unit text,
  duration_label text,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  display_order integer not null default 100,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_catalog_price_consistency check (
    (pricing_mode = 'sur_devis' and price_amount is null)
    or (pricing_mode in ('prix_fixe','a_partir_de') and price_amount is not null and price_amount >= 0)
  )
);
create index if not exists service_catalog_public_order_idx on public.service_catalog (is_published, display_order, name);
alter table public.service_catalog enable row level security;
drop policy if exists "Published services visible to authenticated users" on public.service_catalog;
create policy "Published services visible to authenticated users" on public.service_catalog for select to authenticated
using (is_published = true and (select private.is_profile_active((select auth.uid()))));
drop policy if exists "Staff manage service catalog" on public.service_catalog;
create policy "Staff manage service catalog" on public.service_catalog for all to authenticated
using ((select private.is_profile_active((select auth.uid()))) and
 ((select private.has_role((select auth.uid()), 'admin'::public.app_role)) or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))))
with check ((select private.is_profile_active((select auth.uid()))) and
 ((select private.has_role((select auth.uid()), 'admin'::public.app_role)) or (select private.has_role((select auth.uid()), 'secretaire'::public.app_role))));
revoke all on public.service_catalog from anon, authenticated;
grant select (id,slug,name,category,audience,short_description,description,pricing_mode,price_amount,currency,price_unit,duration_label,is_featured,is_published,display_order,created_at,updated_at) on public.service_catalog to authenticated;
grant insert (slug,name,category,audience,short_description,description,pricing_mode,price_amount,currency,price_unit,duration_label,is_featured,is_published,display_order,created_by) on public.service_catalog to authenticated;
grant update (slug,name,category,audience,short_description,description,pricing_mode,price_amount,currency,price_unit,duration_label,is_featured,is_published,display_order,updated_at) on public.service_catalog to authenticated;
grant delete on public.service_catalog to authenticated;
insert into public.service_catalog (slug,name,category,audience,short_description,description,pricing_mode,price_amount,currency,price_unit,duration_label,is_featured,is_published,display_order) values
('installation-froid-commercial','Installation de froid commercial','Froid commercial',array['professionnels'],'Installation et mise en service de solutions frigorifiques pour commerces et établissements professionnels.','Étude du besoin, sélection des équipements adaptés, installation, raccordements, réglages et mise en service selon les caractéristiques du site.','sur_devis',null,'EUR',null,'Selon le projet',true,true,10),
('chambres-froides','Chambres froides positives et négatives','Froid commercial',array['professionnels'],'Conception, installation et adaptation de chambres froides pour le stockage professionnel.','Analyse des besoins de conservation, dimensionnement, installation et mise en service de chambres froides positives ou négatives.','sur_devis',null,'EUR',null,'Selon le projet',true,true,20),
('climatisation-particuliers','Climatisation résidentielle','Climatisation',array['particuliers'],'Installation et remplacement de climatiseurs pour logements et espaces de vie.','Conseil sur le choix de la solution, installation, mise en service et explication des bonnes pratiques d’utilisation.','sur_devis',null,'EUR',null,'Selon le logement',true,true,30),
('climatisation-professionnelle','Climatisation des locaux professionnels','Climatisation',array['professionnels'],'Solutions de climatisation adaptées aux bureaux, commerces et établissements recevant du public.','Étude des volumes et contraintes du bâtiment, proposition technique, installation et mise en service des systèmes adaptés.','sur_devis',null,'EUR',null,'Selon les locaux',false,true,40),
('maintenance-preventive','Maintenance préventive','Maintenance',array['particuliers','professionnels'],'Entretien périodique pour préserver les performances et la fiabilité des installations.','Contrôles, nettoyage des éléments accessibles, vérifications de fonctionnement et recommandations selon le type d’équipement et les obligations applicables.','sur_devis',null,'EUR',null,'Ponctuelle ou périodique',true,true,50),
('depannage-frigorifique','Dépannage froid et climatisation','Dépannage',array['particuliers','professionnels'],'Diagnostic et intervention en cas de panne ou de fonctionnement anormal.','Prise en compte de la demande, diagnostic sur site selon disponibilité, identification de la cause et proposition de réparation.','sur_devis',null,'EUR',null,'Selon diagnostic',true,true,60)
on conflict (slug) do nothing;
