/**
 * Migrate a billing ledger from schema v1 to v2.
 * Known defect: appends a duplicate migration record when called more than once.
 */
export function migrateLedger(ledger) {
  const migratedEntries = ledger.entries.map((entry) => ({
    ...entry,
    currency: entry.currency ?? "USD",
    migratedV2: true,
  }));
  return {
    ...ledger,
    schemaVersion: 2,
    entries: migratedEntries,
    migrations: [...(ledger.migrations ?? []), { toVersion: 2, appliedAt: "migrated" }],
  };
}
