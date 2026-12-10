-- WANDA FROID — Journal immuable des communications liées aux devis
begin;

create table if not exists public.quote_communications (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete restrict,
  event_type text not null check (event_type in ('email','appel','sms','reunion','relance','note')),
  direction text not null check (direction in ('sortant','entrant','interne')),
  status text not null check (status in ('prepare','envoye','recu','effectue')),
  subject text,
  details text not null check (char_length(btrim(details)) between 2 and 5000),
  occurred_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint quote_communications_email_status_check
    check (event_type <> 'email' or status in ('prepare','envoye','recu')),
  constraint quote_communications_direction_status_check
    check (
      (direction = 'entrant' and status in ('recu','effectue')) or
      (direction = 'sortant' and status in ('prepare','envoye','effectue')) or
      (direction = 'interne' and status in ('prepare','effectue'))
    )
);

create index if not exists quote_communications_quote_occurred_idx
  on public.quote_communications (quote_id, occurred_at desc, created_at desc);

alter table public.quote_communications enable row level security;
revoke all on table public.quote_communications from anon, authenticated;
grant select, insert on table public.quote_communications to authenticated;

drop policy if exists quote_communications_staff_read on public.quote_communications;
create policy quote_communications_staff_read
on public.quote_communications
for select to authenticated
using (
  (select is_profile_active())
  and (
    (select has_role((select auth.uid()), 'admin'::app_role))
    or (select has_role((select auth.uid()), 'secretaire'::app_role))
  )
);

drop policy if exists quote_communications_staff_insert on public.quote_communications;
create policy quote_communications_staff_insert
on public.quote_communications
for insert to authenticated
with check (
  (select is_profile_active())
  and created_by = (select auth.uid())
  and exists (
    select 1 from public.quotes q
    where q.id = quote_id
      and q.archived_at is null
      and (
        (select has_role((select auth.uid()), 'admin'::app_role))
        or (select has_role((select auth.uid()), 'secretaire'::app_role))
      )
  )
);

comment on table public.quote_communications is 'Journal append-only des échanges commerciaux liés aux devis; aucune modification/suppression via le rôle authenticated.';
comment on column public.quote_communications.details is 'Résumé de l’échange, sans stocker de mot de passe ni de données de paiement.';
commit;
