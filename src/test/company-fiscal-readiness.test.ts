import { describe, expect, it } from "vitest";
import { getCompanyFiscalReadiness, type CompanyFiscalProfile } from "@/lib/company-fiscal-readiness";

const completeProfile: CompanyFiscalProfile = {
  company_name: "WANDA FROID",
  country: "France",
  country_code: "FR",
  siren: "130953920",
  siret: "13095392000019",
  registered_address: "10 rue Exemple",
  postal_code: "75000",
  city: "Paris",
  legal_form: "SAS",
  tax_regime: "Régime réel normal",
  vat_status: "assujetti",
  fiscal_information_confirmed: true,
  vat_number: "FR35130953920",
  payment_terms: "Virement à 30 jours",
  contact_email: "contact@example.fr",
  legal_mentions: "Mentions validées",
};

describe("company fiscal readiness", () => {
  it("accepts a fully completed and explicitly confirmed profile", () => {
    const readiness = getCompanyFiscalReadiness(completeProfile);
    expect(readiness.requiredComplete).toBe(true);
    expect(readiness.missingRequired).toEqual([]);
    expect(readiness.missingAdditional).toEqual([]);
  });

  it("does not treat a VAT status awaiting confirmation as complete", () => {
    const readiness = getCompanyFiscalReadiness({ ...completeProfile, vat_status: "a_confirmer" });
    expect(readiness.requiredComplete).toBe(false);
    expect(readiness.missingRequired).toContain("Situation TVA");
  });

  it("requires an explicit confirmation even when fields are filled", () => {
    const readiness = getCompanyFiscalReadiness({ ...completeProfile, fiscal_information_confirmed: false });
    expect(readiness.requiredComplete).toBe(false);
    expect(readiness.missingRequired).toContain("Confirmation explicite");
  });

  it("requires both postal code and city", () => {
    const readiness = getCompanyFiscalReadiness({ ...completeProfile, city: "" });
    expect(readiness.requiredComplete).toBe(false);
    expect(readiness.missingRequired).toContain("Code postal et ville");
  });

  it("reports missing optional issuance details separately", () => {
    const readiness = getCompanyFiscalReadiness({
      ...completeProfile,
      vat_number: "",
      payment_terms: null,
      contact_email: "",
      legal_mentions: "",
    });
    expect(readiness.requiredComplete).toBe(true);
    expect(readiness.missingAdditional).toHaveLength(4);
  });

  it("uses the generic registration identifier for a Cameroon company", () => {
    const cameroonProfile: CompanyFiscalProfile = {
      company_name: "Entreprise Exemple",
      country: "Cameroun",
      country_code: "CM",
      registration_number_label: "RCCM",
      registration_number: "RC/YAO/2026/B/1234",
      registered_address: "Quartier Exemple",
      postal_code: "BP 100",
      city: "Yaoundé",
      legal_form: "SARL",
      tax_regime: "Régime fiscal à vérifier",
      vat_status: "assujetti",
      fiscal_information_confirmed: true,
    };
    const readiness = getCompanyFiscalReadiness(cameroonProfile);
    expect(readiness.requiredComplete).toBe(true);
    expect(readiness.requiredChecks.some((check) => check.label === "SIREN")).toBe(false);
    expect(readiness.requiredChecks.some((check) => check.label === "RCCM")).toBe(false);
  });

  it("does not require French identifiers for a non-French country", () => {
    const readiness = getCompanyFiscalReadiness({
      ...completeProfile,
      country: "Cameroun",
      country_code: "CM",
      siren: "",
      siret: "",
      registration_number_label: "RCCM",
      registration_number: "RC/YAO/2026/B/1234",
    });
    expect(readiness.requiredComplete).toBe(true);
    expect(readiness.missingRequired).not.toContain("SIREN");
    expect(readiness.missingRequired).not.toContain("SIRET");
  });

  it("treats a missing profile as incomplete without throwing", () => {
    const readiness = getCompanyFiscalReadiness(null);
    expect(readiness.requiredComplete).toBe(false);
    expect(readiness.missingRequired.length).toBeGreaterThan(0);
  });
});
