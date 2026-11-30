# @metacoding.io/regulator-reflector

Read-only S4 reflector for `@metacoding.io/regulator`. It reads an instance's stores (execution store, audit log, regulatory log, operational memory, seam ledger) and committed eval reports, and returns either `KEEP_BASE` or a grounded `PROPOSE` (`IntelligenceSignal` with a `prediction` block paired with a `PolicyProposal` carrying a `HarnessEdit`).

## Authority boundary

- `reflectInstance(...)` is strictly read-only: it writes nothing to the instance, repository, or definition.
- Every proposed `harness-edit` is validated against `checkHarnessEdit` (`@metacoding.io/regulator-core`), declared profile boundaries, advice context budgets, held-out slice isolation, and the presence of a `probe` horizon.
- The `--emit` CLI mode (and `emitReflection(...)`) appends ONLY to `<instance>/.regulator/signals.ndjson`. Advice files and identity files are never mutated here; a person still decides via `regulator eval --probe` and `regulator advice accept`.

## Usage

```sh
pnpm --filter @metacoding.io/regulator-reflector build
node packages/reflector/dist/cli.js --instance /path/to/repo [--definition /path/to/def] [--unit <id>] [--emit] [--json]
```
