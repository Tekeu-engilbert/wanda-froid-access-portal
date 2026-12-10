alter table public.public_intake_requests
  add column if not exists installation_address text,
  add column if not exists equipment_brand text,
  add column if not exists equipment_model text,
  add column if not exists symptoms text,
  add column if not exists preferred_timing text;

comment on column public.public_intake_requests.installation_address is 'Adresse ou quartier du site indiqué par le demandeur ; à vérifier avant création du site ERP.';
comment on column public.public_intake_requests.equipment_brand is 'Marque déclarée du matériel ; information indicative non vérifiée.';
comment on column public.public_intake_requests.equipment_model is 'Modèle ou référence déclarée du matériel ; information indicative non vérifiée.';
comment on column public.public_intake_requests.symptoms is 'Symptômes déclarés par le demandeur, sans diagnostic technique.';
comment on column public.public_intake_requests.preferred_timing is 'Période ou fréquence souhaitée ; ne constitue pas un créneau confirmé.';
