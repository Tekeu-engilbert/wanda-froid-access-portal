export type CompanyFiscalProfile = {
  company_name?: string | null;
  country?: string | null;
  country_code?: string | null;
  siren?: string | null;
  siret?: string | null;
  registration_number_label?: string | null;
  registration_number?: string | null;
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
  const countryCode = (data.country_code?.trim() || (data.country?.trim().toLowerCase() === "france" ? "FR" : "")).toUpperCase();
  const isFrance = countryCode === "FR";
  const identityChecks: ReadinessCheck[] = isFrance
    ? [
        { label: "SIREN", complete: present(data.siren) },
        { label: "SIRET", complete: present(data.siret) },
      ]
    : [
        { label: "Type d’immatriculation", complete: present(data.registration_number_label) },
        { label: "Numéro d’immatriculation", complete: present(data.registration_number) },
      ];
  const requiredChecks: ReadinessCheck[] = [
    { label: "Dénomination sociale", complete: present(data.company_name) },
    { label: "Pays d’immatriculation", complete: present(data.country) },
    ...identityChecks,
    { label: "Adresse officielle", complete: present(data.registered_address) },
    { label: "Code postal et ville", complete: present(data.postal_code) && present(data.city) },
    { label: "Forme juridique", complete: present(data.legal_form) },
    { label: "Régime fiscal", complete: present(data.tax_regime) },
    { label: "Situation TVA", complete: present(data.vat_status) && data.vat_status !== "a_confirmer" },
    { label: "Confirmation explicite", complete: data.fiscal_information_confirmed === true },
  ];
  const additionalChecks: ReadinessCheck[] = [
    { label: "Identifiant TVA / fiscal", complete: present(data.vat_number) },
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
