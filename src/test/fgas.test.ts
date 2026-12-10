import { co2Tonnes, leakCheckMonths } from "@/lib/fgas";

describe("règles F-Gas", () => {
  it("chambre froide R-449A 4,5 kg : 6,29 t éq. CO2, contrôle tous les 12 mois", () => {
    const t = co2Tonnes("R-449A", 4.5);
    expect(t).toBe(6.29);
    expect(leakCheckMonths(t)).toBe(12);
  });
  it("fluide inconnu : CO2e non calculé plutôt que zéro", () => expect(co2Tonnes("R-999", 10)).toBeNull());
  it("charge négative : CO2e non calculé", () => expect(co2Tonnes("R-410A", -1)).toBeNull());
  it("R-290 et R-744 : pas de seuil F-Gas calculé", () => {
    expect(leakCheckMonths(5, false, "R-290")).toBeNull();
    expect(leakCheckMonths(5, false, "R-744")).toBeNull();
  });
  it("moins de 5 t : pas de contrôle obligatoire", () => expect(leakCheckMonths(4.9)).toBeNull());
  it("50 t et plus : tous les 6 mois", () => expect(leakCheckMonths(50)).toBe(6));
  it("500 t et plus : tous les 3 mois", () => expect(leakCheckMonths(500)).toBe(3));
  it("détection de fuite : périodicité doublée", () => expect(leakCheckMonths(60, true)).toBe(12));
});
