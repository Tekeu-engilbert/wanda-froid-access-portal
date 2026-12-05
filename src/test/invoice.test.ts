import { totals } from "@/lib/invoice";

describe("totaux devis / facture", () => {
  it("additionne HT, TVA par taux (20 %, 10 %, 5,5 %) et TTC", () => {
    const t = totals([
      { label: "A", qty: 2, unitHt: 100, vat: 20 },
      { label: "B", qty: 1, unitHt: 300, vat: 10 },
      { label: "C", qty: 4, unitHt: 50, vat: 5.5 },
    ]);
    expect(t.ht).toBe(700);
    expect(t.vatLines).toEqual([
      { rate: 20, base: 200, vat: 40 },
      { rate: 10, base: 300, vat: 30 },
      { rate: 5.5, base: 200, vat: 11 },
    ]);
    expect(t.tva).toBe(81);
    expect(t.ttc).toBe(781);
  });
});
