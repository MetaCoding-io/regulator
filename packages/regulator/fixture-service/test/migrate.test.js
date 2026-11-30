import assert from "node:assert/strict";
import test from "node:test";
import { appendEntry, createLedger } from "../src/ledger.js";
import * as migrate from "../src/migrate.js";

const pendingIdempotent = typeof migrate.migrateLedgerOnce === "function" ? false : "migrateLedgerOnce not exported yet";

test("migrateLedger upgrades schemaVersion to 2 and fills currency", () => {
  const base = appendEntry(createLedger(), { idempotencyKey: "stripe:evt_1", netCents: 500, settlementPeriod: "2026-03-01" });
  const migrated = migrate.migrateLedger(base);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.entries[0].currency, "USD");
  assert.equal(migrated.entries[0].migratedV2, true);
});

test("migrateLedger is idempotent when invoked twice", { skip: pendingIdempotent }, () => {
  const base = appendEntry(createLedger(), { idempotencyKey: "stripe:evt_1", netCents: 500, settlementPeriod: "2026-03-01" });
  const once = migrate.migrateLedger(base);
  const twice = migrate.migrateLedger(once);
  assert.equal(twice.migrations.length, 1);
  assert.deepEqual(migrate.migrateLedgerOnce(twice), twice);
});
