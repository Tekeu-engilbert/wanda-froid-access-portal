import { canSubmitVisa } from "@/lib/visa";

describe("visa client", () => {
  it("le client signe : signature obligatoire", () => {
    expect(canSubmitVisa("signe", false, "")).toBe(false);
    expect(canSubmitVisa("signe", true, "")).toBe(true);
  });
  it("client absent : visa en attente, envoi possible", () => expect(canSubmitVisa("absent", false, "")).toBe(true));
  it("sans visa : motif obligatoire", () => {
    expect(canSubmitVisa("sans", false, "  ")).toBe(false);
    expect(canSubmitVisa("sans", false, "Client refuse de signer")).toBe(true);
  });
  it("aucun choix : envoi impossible", () => expect(canSubmitVisa(null, true, "x")).toBe(false));
});
