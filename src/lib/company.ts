// Valeurs neutres de compatibilité uniquement.
// L'identité réelle de l'entreprise doit être chargée depuis company_settings.
// Ne jamais ajouter ici les coordonnées d'une entreprise cliente.
export const company = {
  name: "",
  currency: "",
  currencyLabel: "",
  country: "",
  activityCode: "",
  siren: "",
  siret: "",
  vatNumber: "",
  taxRegime: "",
  taxConfigured: false,
  address: "",
  city: "",
  phone: "",
  email: "",
  legal: "",
  registrationNumber: "",
  taxNumber: "",
  bank: "",
  iban: "",
  bic: "",
} as const;
