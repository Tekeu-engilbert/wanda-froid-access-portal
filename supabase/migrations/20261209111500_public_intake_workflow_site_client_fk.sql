alter table public.public_intake_workflows
  add constraint public_intake_workflow_site_client_fk
  foreign key (matched_site_id, matched_client_id)
  references public.client_sites(id, client_id)
  on delete restrict;
