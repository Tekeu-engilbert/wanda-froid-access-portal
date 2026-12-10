import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const directory = join(process.cwd(), "supabase", "migrations");
const files = (await readdir(directory))
  .filter((file) => file.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  throw new Error("Aucune migration SQL trouvée.");
}

const seen = new Map();
for (const file of files) {
  const match = /^(\d{14})_(.+)\.sql$/.exec(file);
  if (!match) {
    throw new Error(`Nom de migration invalide : ${file}. Format attendu : YYYYMMDDHHMMSS_description.sql`);
  }

  const content = await readFile(join(directory, file), "utf8");
  if (/\\\\[nr]\\s*$/.test(content)) {
    throw new Error(`Caractère d'échappement littéral en fin de migration : ${file}.`);
  }

  const [, version] = match;
  if (seen.has(version)) {
    throw new Error(`Version de migration dupliquée : ${version} (${seen.get(version)} et ${file}).`);
  }
  seen.set(version, file);
}

const versions = [...seen.keys()];
const sorted = [...versions].sort();
if (versions.some((version, index) => version !== sorted[index])) {
  throw new Error("Les migrations ne sont pas classées dans l'ordre chronologique.");
}

console.log(`✓ ${files.length} migrations SQL : noms valides, versions uniques et ordre chronologique.`);
