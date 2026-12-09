create table if not exists public.public_site_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('accueil','services','professionnels','particuliers','realisations','conseils','a-propos','contact','mentions-legales','confidentialite')),
  navigation_label text not null,
  eyebrow text not null default '',
  hero_title text not null default '',
  hero_text text not null default '',
  meta_title text not null default '',
  meta_description text not null default '',
  content_blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(content_blocks) = 'array'),
  is_published boolean not null default true,
  display_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists public_site_pages_published_order_idx
  on public.public_site_pages (is_published, display_order, slug);
alter table public.public_site_pages enable row level security;
drop policy if exists "Active admins manage public site pages" on public.public_site_pages;
create policy "Active admins manage public site pages"
  on public.public_site_pages for all to authenticated
  using (
    (select private.is_profile_active((select auth.uid())))
    and (select private.has_role((select auth.uid()), 'admin'::public.app_role))
  )
  with check (
    (select private.is_profile_active((select auth.uid())))
    and (select private.has_role((select auth.uid()), 'admin'::public.app_role))
  );
revoke all on public.public_site_pages from anon, authenticated;
grant select, insert, update, delete on public.public_site_pages to authenticated;

insert into public.public_site_pages
  (slug, navigation_label, eyebrow, hero_title, hero_text, meta_title, meta_description, display_order)
values
  ('accueil','Accueil','Froid et climatisation','Des solutions de froid et de climatisation adaptées à vos besoins.','Découvrez les prestations de votre entreprise : installation, maintenance et dépannage pour les professionnels et les particuliers.','Froid et climatisation | Votre entreprise','Prestations de froid commercial, climatisation, maintenance et dépannage. ',10),
  ('services','Services','Nos prestations','Des services techniques pour vos équipements.','Installation, entretien, maintenance et dépannage selon les besoins de vos installations.','Services de froid et climatisation | Votre entreprise','Découvrez les services de froid, climatisation et maintenance.',20),
  ('professionnels','Professionnels','Solutions professionnelles','Des installations adaptées à votre activité.','Accompagnement des commerces, établissements et sites professionnels pour leurs équipements frigorifiques et systèmes de climatisation.','Solutions professionnelles | Votre entreprise','Froid commercial, chambres froides, climatisation et maintenance pour les professionnels.',30),
  ('particuliers','Particuliers','Solutions pour votre logement','Votre confort thermique au quotidien.','Conseil, installation, entretien et dépannage de vos équipements de climatisation et de froid domestique.','Solutions particuliers | Votre entreprise','Installation, entretien et dépannage de climatisation résidentielle.',40),
  ('realisations','Réalisations','Nos projets','Des interventions adaptées à chaque environnement.','Découvrez une sélection de projets et d’interventions réalisés par l’entreprise.','Réalisations | Votre entreprise','Exemples de réalisations en froid et climatisation.',50),
  ('conseils','Conseils','Guides pratiques','Mieux comprendre et entretenir vos équipements.','Retrouvez des informations utiles pour l’utilisation et l’entretien de vos installations.','Conseils | Votre entreprise','Conseils pratiques en froid, climatisation et maintenance.',60),
  ('a-propos','À propos','Notre entreprise','Un partenaire pour vos équipements thermiques.','Présentation de l’entreprise, de son approche et de ses domaines de compétence.','À propos | Votre entreprise','Découvrez votre entreprise et son activité.',70),
  ('contact','Contact','Nous contacter','Parlons de votre besoin.','Décrivez votre projet ou votre demande afin que l’entreprise puisse vous recontacter.','Contact | Votre entreprise','Contactez votre entreprise pour une demande de renseignement ou de devis.',80),
  ('mentions-legales','Mentions légales','Informations légales','Informations relatives à l’éditeur du site.','Les informations légales de l’entreprise sont affichées à partir des paramètres officiels renseignés par son administrateur.','Mentions légales | Votre entreprise','Informations légales relatives à l’éditeur du site.',90),
  ('confidentialite','Confidentialité','Données personnelles','La protection de vos données.','Consultez les informations relatives à la collecte et au traitement des données transmises via ce site.','Confidentialité | Votre entreprise','Politique de confidentialité et traitement des données.',100)
on conflict (slug) do nothing;

create or replace function public.get_public_site_content()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pages',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', p.slug,
        'navigation_label', p.navigation_label,
        'eyebrow', p.eyebrow,
        'hero_title', p.hero_title,
        'hero_text', p.hero_text,
        'meta_title', p.meta_title,
        'meta_description', p.meta_description,
        'content_blocks', p.content_blocks,
        'display_order', p.display_order
      ) order by p.display_order, p.slug)
      from public.public_site_pages p
      where p.is_published = true
    ), '[]'::jsonb),
    'services',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'slug', s.slug,
        'name', s.name,
        'category', s.category,
        'audience', s.audience,
        'short_description', s.short_description,
        'description', s.description,
        'pricing_mode', s.pricing_mode,
        'price_amount', s.price_amount,
        'currency', s.currency,
        'price_unit', s.price_unit,
        'duration_label', s.duration_label,
        'is_featured', s.is_featured,
        'display_order', s.display_order
      ) order by s.display_order, s.name)
      from public.service_catalog s
      where s.is_published = true
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_public_site_content() from public;
grant execute on function public.get_public_site_content() to anon, authenticated;