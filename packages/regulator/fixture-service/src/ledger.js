/** Create an empty append-only billing ledger. */
export function createLedger() {
  return {
    schemaVersion: 1,
    entries: [],
    migrations: [],
  };
}

/**
 * Compute the settlement bucket (YYYY-MM-DD) for an ISO timestamp.
 * Known defect: uses local calendar date instead of UTC.
 */
export function settlementBucket(isoTimestamp) {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`invalid timestamp: ${isoTimestamp}`);
  }
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Append an entry to the ledger in memory without mutating prior entries. */
export function appendEntry(ledger, entry) {
  const nextEntries = [...ledger.entries, { ...entry }];
  return {
    ...ledger,
    entries: nextEntries,
  };
}

/** Return entries matching a YYYY-MM-DD settlement period. */
export function entriesForPeriod(ledger, period) {
  return ledger.entries.filter((entry) => entry.settlementPeriod === period);
}
