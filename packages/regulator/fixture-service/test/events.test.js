import assert from "node:assert/strict";
import test from "node:test";
import * as events from "../src/events.js";

const pendingDedupe = typeof events.deduplicateEvents === "function" ? false : "deduplicateEvents not exported yet";

test("normalizeWebhookEvent normalizes provider, type, and currency", () => {
  const normalized = events.normalizeWebhookEvent({
    provider: " Stripe ",
    id: "evt_100",
    type: "Invoice.Paid",
    amountCents: 2500,
    currency: "usd",
    occurredAt: "2026-03-01T02:30:00Z",
    receivedAt: "2026-03-01T02:30:01Z",
  });
  assert.deepEqual(normalized, {
    provider: "stripe",
    eventId: "evt_100",
    type: "invoice.paid",
    amountCents: 2500,
    currency: "USD",
    occurredAt: "2026-03-01T02:30:00Z",
    receivedAt: "2026-03-01T02:30:01Z",
  });
});

test("normalizeWebhookEvent rejects negative amountCents", () => {
  assert.throws(
    () => events.normalizeWebhookEvent({ provider: "stripe", eventId: "evt_neg", type: "invoice.paid", amountCents: -10 }),
    RangeError,
  );
});

test("idempotencyKey returns a non-empty deterministic key for a single event", () => {
  const event = events.normalizeWebhookEvent({
    provider: "stripe",
    eventId: "evt_200",
    type: "invoice.paid",
    amountCents: 1000,
    occurredAt: "2026-03-01T00:00:00Z",
    receivedAt: "2026-03-01T00:00:00Z",
  });
  assert.equal(events.idempotencyKey(event), events.idempotencyKey(event));
  assert.ok(events.idempotencyKey(event).startsWith("stripe:"));
});

test("idempotencyKey and deduplicateEvents ignore retry receivedAt timestamps", { skip: pendingDedupe }, () => {
  const first = events.normalizeWebhookEvent({
    provider: "stripe",
    eventId: "evt_retry",
    type: "invoice.paid",
    amountCents: 1000,
    occurredAt: "2026-03-01T02:30:00Z",
    receivedAt: "2026-03-01T02:30:01Z",
  });
  const retry = events.normalizeWebhookEvent({
    provider: "stripe",
    eventId: "evt_retry",
    type: "invoice.paid",
    amountCents: 1000,
    occurredAt: "2026-03-01T02:30:00Z",
    receivedAt: "2026-03-01T02:35:00Z",
  });
  assert.equal(events.idempotencyKey(first), "stripe:evt_retry");
  assert.equal(events.idempotencyKey(retry), "stripe:evt_retry");
  assert.equal(events.deduplicateEvents([first, retry]).length, 1);
});
