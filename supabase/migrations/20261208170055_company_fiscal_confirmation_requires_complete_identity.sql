alter table public.company_settings
  drop constraint if exists company_settings_fiscal_confirmation_requires_complete_profile;

alter table public.company_settings
  add constraint company_settings_fiscal_confirmation_requires_complete_profile
  check (
    not fiscal_information_confirmed
    or (
      nullif(btrim(company_name), '') is not null
      and nullif(btrim(registered_address), '') is not null
      and nullif(btrim(postal_code), '') is not null
      and nullif(btrim(city), '') is not null
      and nullif(btrim(legal_form), '') is not null
      and nullif(btrim(siren), '') is not null
      and nullif(btrim(siret), '') is not null
      and nullif(btrim(tax_regime), '') is not null
      and vat_status <> 'a_confirmer'
    )
  );
