/** Integer-cents fee schedule by event type. */
export const RATES_CENTS = {
  "invoice.paid": { sign: 1, feeBps: 250, fixedFeeCents: 30 },
  "charge.refunded": { sign: -1, feeBps: 0, fixedFeeCents: 0 },
};

/** Compute net ledger delta in integer cents for a normalized billing event. */
export function computeChargeCents(event) {
  const rule = RATES_CENTS[event.type];
  if (!rule) {
    throw new Error(`unsupported event type: ${event.type}`);
  }
  if (rule.sign < 0) {
    return -event.amountCents;
  }
  const variableFee = Math.round((event.amountCents * rule.feeBps) / 10_000);
  return event.amountCents - variableFee - rule.fixedFeeCents;
}
