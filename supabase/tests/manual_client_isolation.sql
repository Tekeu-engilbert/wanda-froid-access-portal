-- Manual regression test for cross-client RLS isolation.
-- Run only against a disposable/test database with a privileged SQL connection.
-- The transaction is always rolled back; no test users or business records remain.

begin;

insert into auth.users (
  id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  is_sso_user, is_anonymous
) values
(
  '00000000-0000-4000-8000-0000000000a1',
  'authenticated', 'authenticated', 'e2e-client-a@example.test', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"prenom":"Client","nom":"A"}'::jsonb, now(), now(), false, false
),
(
  '00000000-0000-4000-8000-0000000000b2',
  'authenticated', 'authenticated', 'e2e-client-b@example.test', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"prenom":"Client","nom":"B"}'::jsonb, now(), now(), false, false
);

insert into public.clients (id, client_type, display_name, phone, created_by) values
('10000000-0000-4000-8000-0000000000a1','professionnel','E2E Client A','0100000001','00000000-0000-4000-8000-0000000000a1'),
('10000000-0000-4000-8000-0000000000b2','professionnel','E2E Client B','0100000002','00000000-0000-4000-8000-0000000000b2');

update public.profiles
set client_id = '10000000-0000-4000-8000-0000000000a1'
where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles
set client_id = '10000000-0000-4000-8000-0000000000b2'
where id = '00000000-0000-4000-8000-0000000000b2';

insert into public.user_roles (user_id, role) values
('00000000-0000-4000-8000-0000000000a1','client'::public.app_role),
('00000000-0000-4000-8000-0000000000b2','client'::public.app_role);

insert into public.client_sites (id, client_id, name, address, city) values
('20000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-0000000000a1','Site E2E A','1 rue Test','Paris'),
('20000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-0000000000b2','Site E2E B','2 rue Test','Lyon');

insert into public.equipments (id, client_id, site_id, category, designation) values
('30000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-0000000000a1','20000000-0000-4000-8000-0000000000a1','climatiseur','Equipement E2E A'),
('30000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-0000000000b2','20000000-0000-4000-8000-0000000000b2','climatiseur','Equipement E2E B');

insert into public.contracts (
  id, reference, client_id, start_date, end_date, frequency, annual_amount, created_by
) values
('40000000-0000-4000-8000-0000000000a1','E2E-CTR-A','10000000-0000-4000-8000-0000000000a1',current_date,current_date+365,'mensuelle',1200,'00000000-0000-4000-8000-0000000000a1'),
('40000000-0000-4000-8000-0000000000b2','E2E-CTR-B','10000000-0000-4000-8000-0000000000b2',current_date,current_date+365,'mensuelle',1200,'00000000-0000-4000-8000-0000000000b2');

insert into public.contract_equipment (contract_id, client_id, equipment_id) values
('40000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-0000000000a1','30000000-0000-4000-8000-0000000000a1'),
('40000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-0000000000b2','30000000-0000-4000-8000-0000000000b2');

insert into public.contract_visits (id, contract_id, client_id, scheduled_date, created_by) values
('50000000-0000-4000-8000-0000000000a1','40000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-0000000000a1',current_date+30,'00000000-0000-4000-8000-0000000000a1'),
('50000000-0000-4000-8000-0000000000b2','40000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-0000000000b2',current_date+31,'00000000-0000-4000-8000-0000000000b2');

set local role authenticated;

do $test$
declare
  v_count integer;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000a1',true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}',true);

  select count(*) into v_count from public.clients;
  if v_count <> 1 then raise exception 'Client A sees % client rows, expected 1', v_count; end if;
  select count(*) into v_count from public.client_sites;
  if v_count <> 1 then raise exception 'Client A sees % site rows, expected 1', v_count; end if;
  select count(*) into v_count from public.equipments;
  if v_count <> 1 then raise exception 'Client A sees % equipment rows, expected 1', v_count; end if;
  select count(*) into v_count from public.contracts;
  if v_count <> 1 then raise exception 'Client A sees % contract rows, expected 1', v_count; end if;
  select count(*) into v_count from public.contract_equipment;
  if v_count <> 1 then raise exception 'Client A sees % contract-equipment rows, expected 1', v_count; end if;
  select count(*) into v_count from public.contract_visits;
  if v_count <> 1 then raise exception 'Client A sees % contract-visit rows, expected 1', v_count; end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b2',true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}',true);

  select count(*) into v_count from public.clients;
  if v_count <> 1 then raise exception 'Client B sees % client rows, expected 1', v_count; end if;
  select count(*) into v_count from public.client_sites;
  if v_count <> 1 then raise exception 'Client B sees % site rows, expected 1', v_count; end if;
  select count(*) into v_count from public.equipments;
  if v_count <> 1 then raise exception 'Client B sees % equipment rows, expected 1', v_count; end if;
  select count(*) into v_count from public.contracts;
  if v_count <> 1 then raise exception 'Client B sees % contract rows, expected 1', v_count; end if;
  select count(*) into v_count from public.contract_equipment;
  if v_count <> 1 then raise exception 'Client B sees % contract-equipment rows, expected 1', v_count; end if;
  select count(*) into v_count from public.contract_visits;
  if v_count <> 1 then raise exception 'Client B sees % contract-visit rows, expected 1', v_count; end if;
end
$test$;

reset role;
rollback;
select 'PASS: client A/B isolation verified; all test records rolled back' as result;
