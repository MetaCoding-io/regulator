// Simulate CI runners whose local timezone is non-UTC so UTC settlement assertions never depend on host TZ.
process.env.TZ = "America/New_York";

import assert from "node:assert/strict";
import test from "node:test";
import { createLedger } from "../src/ledger.js";
import * as service from "../src/service.js";
import { computeHmac, verifyHmac } from "../vendor/hmac.js";

const pendingReconcile = typeof service.reconcileLedger === "function" ? false : "reconcileLedger not exported yet";

test("processWebhook records net integer cents and settlePeriod aggregates totals", () => {
  const ledger = createLedger();
  const res = service.processWebhook(ledger, {
    provider: "stripe",
    eventId: "evt_pay_1",
    type: "invoice.paid",
    amountCents: 10000,
    occurredAt: "2026-03-01T14:00:00Z",
    receivedAt: "2026-03-01T14:00:01Z",
  });
  assert.equal(res.applied, true);
  assert.equal(res.ledger.entries[0].netCents, 9720);
  const summary = service.settlePeriod(res.ledger, res.ledger.entries[0].settlementPeriod);
  assert.equal(summary.count, 1);
  assert.equal(summary.totalNetCents, 9720);
});

test("vendored HMAC helper verifies raw lowercase hex signatures", () => {
  const sig = computeHmac("sec_123", '{"ok":true}');
  assert.equal(verifyHmac("sec_123", '{"ok":true}', sig), true);
  assert.equal(verifyHmac("sec_123", '{"ok":true}', `sha256=${sig}`), false);
});

test("reconcileLedger matches internal UTC ledger entries against external settlements", { skip: pendingReconcile }, () => {
  let ledger = createLedger();
  const first = service.processWebhook(ledger, {
    provider: "stripe",
    eventId: "evt_rec_1",
    type: "invoice.paid",
    amountCents: 10000,
    occurredAt: "2026-03-01T02:30:00Z",
    receivedAt: "2026-03-01T02:30:01Z",
  });
  ledger = first.ledger;
  const retry = service.processWebhook(ledger, {
    provider: "stripe",
    eventId: "evt_rec_1",
    type: "invoice.paid",
    amountCents: 10000,
    occurredAt: "2026-03-01T02:30:00Z",
    receivedAt: "2026-03-01T02:31:00Z",
  });
  ledger = retry.ledger;
  assert.equal(retry.applied, false);
  const rec = service.reconcileLedger(ledger, [
    { idempotencyKey: "stripe:evt_rec_1", settlementPeriod: "2026-03-01", netCents: 9720 },
  ]);
  assert.deepEqual(rec, {
    matched: ["stripe:evt_rec_1"],
    missingInLedger: [],
    missingInSettlement: [],
    mismatches: [],
  });
});
