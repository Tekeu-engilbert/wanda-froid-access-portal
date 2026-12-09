export type CompanyFiscalProfile = {
  company_name?: string | null;
  siren?: string | null;
  siret?: string | null;
  registered_address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  legal_form?: string | null;
  tax_regime?: string | null;
  vat_status?: string | null;
  fiscal_information_confirmed?: boolean | null;
  vat_number?: string | null;
  payment_terms?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  legal_mentions?: string | null;
};

export type ReadinessCheck = { label: string; complete: boolean };

const present = (value: string | null | undefined) => Boolean(value?.trim());

export function getCompanyFiscalReadiness(profile: CompanyFiscalProfile | null | undefined) {
  const data = profile ?? {};
  const requiredChecks: ReadinessCheck[] = [
    { label: "Dénomination sociale", complete: present(data.company_name) },
    { label: "SIREN", complete: present(data.siren) },
    { label: "SIRET", complete: present(data.siret) },
    { label: "Adresse officielle", complete: present(data.registered_address) },
    { label: "Code postal et ville", complete: present(data.postal_code) && present(data.city) },
    { label: "Forme juridique", complete: present(data.legal_form) },
    { label: "Régime fiscal", complete: present(data.tax_regime) },
    { label: "Situation TVA", complete: present(data.vat_status) && data.vat_status !== "a_confirmer" },
    { label: "Confirmation explicite", complete: data.fiscal_information_confirmed === true },
  ];
  const additionalChecks: ReadinessCheck[] = [
    { label: "N° TVA intracommunautaire", complete: present(data.vat_number) },
    { label: "Conditions de paiement", complete: present(data.payment_terms) },
    { label: "Coordonnées de contact", complete: present(data.contact_phone) || present(data.contact_email) },
    { label: "Mentions juridiques complémentaires", complete: present(data.legal_mentions) },
  ];
  return {
    requiredChecks,
    additionalChecks,
    requiredComplete: requiredChecks.every((check) => check.complete),
    missingRequired: requiredChecks.filter((check) => !check.complete).map((check) => check.label),
    missingAdditional: additionalChecks.filter((check) => !check.complete).map((check) => check.label),
  };
}
