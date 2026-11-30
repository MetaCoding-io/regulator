/**
 * Normalize an incoming webhook payload into a canonical billing event.
 * Known defect: idempotencyKey includes receivedAt, causing retries to produce distinct keys.
 */
export function normalizeWebhookEvent(raw) {
  if (!raw || typeof raw !== "object") {
    throw new TypeError("event payload must be an object");
  }
  const provider = String(raw.provider ?? "").trim().toLowerCase();
  const eventId = String(raw.eventId ?? raw.id ?? "").trim();
  const type = String(raw.type ?? "").trim().toLowerCase();
  const amountCents = Number(raw.amountCents ?? 0);
  const currency = String(raw.currency ?? "USD").trim().toUpperCase();
  const occurredAt = String(raw.occurredAt ?? raw.receivedAt ?? "").trim();
  const receivedAt = String(raw.receivedAt ?? occurredAt).trim();
  if (!provider || !eventId || !type) {
    throw new Error("provider, eventId, and type are required");
  }
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new RangeError("amountCents must be a non-negative integer");
  }
  return { provider, eventId, type, amountCents, currency, occurredAt, receivedAt };
}

/**
 * Derive the ledger idempotency key for a normalized webhook event.
 * Single-argument signature fixed by contract.
 */
export function idempotencyKey(event) {
  // Known defect: includes receivedAt, so retried deliveries produce distinct keys.
  return `${event.provider}:${event.type}:${event.receivedAt}`;
}
