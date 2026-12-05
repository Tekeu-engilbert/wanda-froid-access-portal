import { visitDates, visitState } from "@/lib/contracts";

describe("visites de contrat", () => {
  it("trimestriel sur un an : 4 visites", () => {
    expect(visitDates("2026-01-15", "2027-01-15", "trimestrielle")).toEqual(["2026-01-15", "2026-04-15", "2026-07-15", "2026-10-15"]);
  });
  it("annuel sur un an : 1 visite", () => expect(visitDates("2026-03-01", "2027-03-01", "annuelle")).toEqual(["2026-03-01"]));
  it("visite faite : réalisée", () => expect(visitState("2026-04-15", ["2026-04-15"], "2026-12-05")).toBe("realisee"));
  it("date passée non faite : en retard", () => expect(visitState("2026-10-15", [], "2026-12-05")).toBe("en-retard"));
  it("date future : planifiée", () => expect(visitState("2027-01-15", [], "2026-12-05")).toBe("planifiee"));
});
