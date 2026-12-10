import { readFile } from "node:fs/promises";

const checks = [
  ["src/components/real-clients-list.tsx", ['from("clients").insert', "onSubmit="]],
  ["src/components/real-client-detail.tsx", ['from("clients").update', 'from("client_sites").insert']],
  ["src/components/real-equipments-list.tsx", ['from("equipments").insert', "onSubmit="]],
  ["src/components/real-equipment-detail.tsx", ['from("equipments").update', 'from("equipment_fluids").insert']],
  ["src/components/real-interventions-list.tsx", ['from("interventions").insert', "check_technician_assignment_availability", "onSubmit="]],
  ["src/components/real-intervention-detail.tsx", ['from("interventions")', ".update(", "assignmentAvailability", "assignmentAbsencesQuery", "assignmentInterventionsQuery"]],
  ["src/components/real-planning.tsx", ['from("technician_working_hours")', ".upsert(", 'from("technician_absences")', ".insert(", ".delete("]],
  ["src/components/real-intervention-report.tsx", ['from("intervention_reports")', ".insert(", ".update("]],
  ["src/components/real-quote-detail.tsx", ['from("quote_items")', ".insert(", ".delete(", 'from("quotes")', ".update("]],
  ["src/components/real-contracts-page.tsx", ['rpc("create_contract"', 'from("contract_visits")', ".update("]],
  ["src/components/real-invoices-page.tsx", ['rpc("create_invoice_draft_from_quote"', "preview_customer_invoice_issue"]],
  ["src/components/admin-users-page.tsx", ['action: "set-active"', "user_id: profile.id", "active: nextActive"]],
  ["supabase/functions/admin-user-management/index.ts", ['if (action === "set-active")', "userId === caller.id", '.from("profiles").update({ actif: nextActive })']],
  ["supabase/migrations/20261210160000_profiles_status_server_only.sql", ["revoke update (actif)", "from authenticated"]],
];

const failures = [];
for (const [path, expected] of checks) {
  let source;
  try {
    source = await readFile(path, "utf8");
  } catch {
    failures.push(`${path}: fichier introuvable`);
    continue;
  }
  const missing = expected.filter((token) => !source.includes(token));
  if (missing.length) {
    failures.push(`${path}: opérations attendues absentes : ${missing.join(", ")}`);
  } else {
    console.log(`✓ Parcours métier présent : ${path}`);
  }
}

if (failures.length) {
  throw new Error(`Contrôle des parcours métier échoué :\\n${failures.join("\\n")}`);
}
const reportExportSource = await readFile("supabase/functions/export-intervention-report/index.ts", "utf8");
if (
  !reportExportSource.includes('["admin", "secretaire"].includes(role)') ||
  reportExportSource.includes('"employe"')
) {
  throw new Error("Export des rapports : les droits doivent être limités à l’administration, au secrétariat et au technicien affecté.");
}
console.log("✓ Export des rapports : contrôle des rôles autorisés.");

console.log(`✓ ${checks.length} modules métier contrôlés (présence des formulaires et opérations Supabase).`);
