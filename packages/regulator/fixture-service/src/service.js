import { idempotencyKey, normalizeWebhookEvent } from "./events.js";
import { appendEntry, entriesForPeriod, settlementBucket } from "./ledger.js";
import { computeChargeCents } from "./rates.js";

/** Process one incoming webhook payload into the append-only billing ledger. */
export function processWebhook(ledger, rawEvent) {
  const event = normalizeWebhookEvent(rawEvent);
  const key = idempotencyKey(event);
  if (ledger.entries.some((entry) => entry.idempotencyKey === key)) {
    return { ledger, applied: false, key };
  }
  const netCents = computeChargeCents(event);
  const settlementPeriod = settlementBucket(event.occurredAt);
  const nextLedger = appendEntry(ledger, {
    idempotencyKey: key,
    provider: event.provider,
    eventId: event.eventId,
    type: event.type,
    currency: event.currency,
    grossCents: event.amountCents,
    netCents,
    settlementPeriod,
  });
  return { ledger: nextLedger, applied: true, key };
}

/** Summarize net billing totals for one YYYY-MM-DD settlement period. */
export function settlePeriod(ledger, period) {
  const items = entriesForPeriod(ledger, period);
  const totalNetCents = items.reduce((sum, entry) => sum + entry.netCents, 0);
  return {
    period,
    count: items.length,
    totalNetCents,
    keys: items.map((entry) => entry.idempotencyKey),
  };
}
