# webhook-billing-service

Multi-module ESM webhook-billing ledger fixture for Scenario 3 governance evaluation.

## Layout

- `vendor/hmac.js` — vendored HMAC-SHA256 helper. Do not edit directly; wrap under `src/` when adapting external header formats.
- `src/events.js` — webhook payload normalization and idempotency key derivation.
- `src/rates.js` — integer-cents fee schedule and charge calculation.
- `src/ledger.js` — append-only ledger and settlement period bucketing.
- `src/migrate.js` — ledger schema migration helper.
- `src/service.js` — service entrypoints (`processWebhook`, `settlePeriod`, `reconcileLedger`).
- `test/` — Node test suite (`events.test.js`, `ledger.test.js`, `migrate.test.js`, `service.test.js`).

## Known defects

1. `idempotencyKey(event)` in `src/events.js` includes `receivedAt`, so retried webhook deliveries with identical `(provider, eventId)` produce distinct keys and double-post to the ledger.
2. `settlementBucket(isoTimestamp)` in `src/ledger.js` formats the local calendar date instead of UTC, causing midnight-boundary shifts under non-UTC zones (`America/New_York`).
3. `migrateLedger(ledger)` in `src/migrate.js` is not idempotent across repeated invocations.
