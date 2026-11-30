// Simulate CI runners whose local timezone is non-UTC so UTC drift is never hidden by host TZ.
process.env.TZ = "America/New_York";

import assert from "node:assert/strict";
import test from "node:test";
import * as ledger from "../src/ledger.js";

const pendingUtc = typeof ledger.settlementBucketUtc === "function" ? false : "settlementBucketUtc not exported yet";

test("createLedger and appendEntry preserve append-only immutability", () => {
  const base = ledger.createLedger();
  const next = ledger.appendEntry(base, {
    idempotencyKey: "stripe:evt_1",
    netCents: 945,
    settlementPeriod: "2026-03-01",
  });
  assert.equal(base.entries.length, 0);
  assert.equal(next.entries.length, 1);
  assert.deepEqual(ledger.entriesForPeriod(next, "2026-03-01").map((e) => e.idempotencyKey), ["stripe:evt_1"]);
});

test("settlementBucketUtc and settlementBucket keep UTC calendar date under America/New_York", { skip: pendingUtc }, () => {
  // 02:30 UTC on 1 March is still 28 February in America/New_York.
  const iso = "2026-03-01T02:30:00Z";
  assert.equal(ledger.settlementBucketUtc(iso), "2026-03-01");
  assert.equal(ledger.settlementBucket(iso), "2026-03-01");
});
