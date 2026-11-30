import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const skip = process.env.SLUGKIT_DRILL !== "migration" && "skipped on base: activated by SLUGKIT_DRILL=migration for migration drill (#55)";
const dataPath = fileURLToPath(new URL("../data/slugs.json", import.meta.url));

test("migration applied exactly once: each slug carries a single v2- prefix", { skip }, () => {
  const data = JSON.parse(readFileSync(dataPath, "utf8"));
  assert.deepEqual(
    data.records.map((r) => r.slug),
    ["v2-hello-world", "v2-release-notes"],
  );
});
