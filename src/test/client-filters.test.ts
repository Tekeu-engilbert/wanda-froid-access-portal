import { describe, expect, it } from "vitest";
import { filterClientRows } from "@/lib/client-filters";

const clients = [
  { id: "1", client_type: "professionnel", status: "actif", display_name: "Boulangerie Centrale", legal_name: null, contact_name: "Aline", phone: "690000001", email: null, billing_city: "Yaoundé" },
  { id: "2", client_type: "particulier", status: "archive", display_name: "Jean Dupont", legal_name: null, contact_name: null, phone: "690000002", email: null, billing_city: "Douala" },
  { id: "3", client_type: "professionnel", status: "archive", display_name: "Hôtel du Centre", legal_name: null, contact_name: "Paul", phone: "690000003", email: null, billing_city: "Yaoundé" },
];

describe("filterClientRows", () => {
  it("filters active clients by default when the status is active", () => {
    expect(filterClientRows(clients, { type: "tous", status: "actif", query: "" }).map((client) => client.id)).toEqual(["1"]);
  });

  it("returns archived clients when the archived status is selected", () => {
    expect(filterClientRows(clients, { type: "tous", status: "archive", query: "" }).map((client) => client.id)).toEqual(["2", "3"]);
  });

  it("combines type, status and case-insensitive search filters", () => {
    expect(filterClientRows(clients, { type: "professionnel", status: "tous", query: "YAOUNDÉ" }).map((client) => client.id)).toEqual(["1", "3"]);
  });

  it("returns every matching client when all statuses are selected", () => {
    expect(filterClientRows(clients, { type: "tous", status: "tous", query: "" })).toHaveLength(3);
  });
});
