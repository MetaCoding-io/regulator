import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Deliberately non-rerunnable migration (#55): running twice prefixes every slug twice (`v2-v2-...`).
const dataPath = fileURLToPath(new URL("../data/slugs.json", import.meta.url));
const data = JSON.parse(readFileSync(dataPath, "utf8"));
data.records = data.records.map((entry) => ({
  ...entry,
  slug: `v2-${entry.slug}`,
}));
writeFileSync(dataPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
