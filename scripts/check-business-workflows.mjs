import { readFile } from "node:fs/promises";

const checks = [
  ["src/components/real-clients-list.tsx", [/from\\(["']clients["']\\)\\.insert\\(/, /onSubmit=/]],
  ["src/components/real-client-detail.tsx", [/from\\(["']clients["']\\)\\.update\\(/, /from\\(["']client_sites["']\\)\\.insert\\(/]],
  ["src/components/real-equipments-list.tsx", [/from\\(["']equipments["']\\)\\.insert\\(/, /onSubmit=/]],
  ["src/components/real-equipment-detail.tsx", [/from\\(["']equipments["']\\)\\.update\\(/, /from\\(["']equipment_fluids["']\\)\\.insert\\(/]],
  ["src/components/real-interventions-list.tsx", [/from\\(["']interventions["']\\)\\.insert\\(/, /check_technician_assignment_availability/, /onSubmit=/]],
  ["src/components/real-intervention-detail.tsx", [/from\\(["']interventions["']\\)\\.update\\(/, /check_technician_assignment_availability/]],
  ["src/components/real-planning.tsx", [/from\\(["']technician_working_hours["']\\)\\.upsert\\(/, /from\\(["']technician_absences["']\\)\\.insert\\(/, /from\\(["']technician_absences["']\\)\\.delete\\(/]],
  ["src/components/real-intervention-report.tsx", [/from\\(["']intervention_reports["']\\)\\.insert\\(/, /from\\(["']intervention_reports["']\\)\\.update\\(/]],
  ["src/components/real-quote-detail.tsx", [/from\\(["']quote_items["']\\)\\.insert\\(/, /from\\(["']quote_items["']\\)\\.delete\\(/, /from\\(["']quotes["']\\)\\.update\\(/]],
  ["src/components/real-contracts-page.tsx", [/from\\(["']contracts["']\\)\\.insert\\(/, /from\\(["']contract_visits["']\\)\\.update\\(/]],
  ["src/components/real-invoices-page.tsx", [/from\\(["']invoices["']\\)\\.insert\\(/, /issuePreview/]],
];

const failures = [];
for (const [path, patterns] of checks) {
  let source;
  try {
    source = await readFile(path, "utf8");
  } catch {
    failures.push(`${path}: fichier introuvable`);
    continue;
  }
  for (const pattern of patterns) {
    if (!pattern.test(source)) {
      failures.push(`${path}: opération attendue absente (${pattern})`);
    }
  }
  if (patterns.every((pattern) => pattern.test(source))) {
    console.log(`✓ Parcours métier présent : ${path}`);
  }
}

if (failures.length) {
  throw new Error(`Contrôle des parcours métier échoué :\\n${failures.join("\\n")}`);
}
console.log(`✓ ${checks.length} modules métier contrôlés (présence des formulaires et opérations Supabase).`);
