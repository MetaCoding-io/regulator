#!/usr/bin/env node
import { emitReflection, reflectInstance } from "./reflector.js";

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const hasFlag = (name: string): boolean => args.includes(`--${name}`);

function usage(): never {
  console.error("usage: regulator-reflector --instance <dir> [--definition <dir>] [--unit <id>] [--emit] [--json]");
  process.exit(1);
}

async function main(): Promise<void> {
  const instanceDir = flag("instance");
  if (!instanceDir) usage();
  const definitionDir = flag("definition");
  const unitId = flag("unit");
  const emit = hasFlag("emit");
  const json = hasFlag("json");

  const result = await reflectInstance({
    instanceDir,
    ...(definitionDir === undefined ? {} : { definitionDir }),
    ...(unitId === undefined ? {} : { unitId }),
  });

  const emitted = emit
    ? await emitReflection(instanceDir, result)
    : { emitted: false };

  if (json) {
    console.log(JSON.stringify({
      decision: result.decision,
      reason: result.reason,
      refusals: result.refusals,
      ...(result.decision === "PROPOSE" ? { signal: result.signal, proposal: result.proposal, edit: result.edit } : {}),
      emitted,
    }, null, 2));
    return;
  }

  if (result.decision === "KEEP_BASE") {
    console.log(`KEEP_BASE: ${result.reason}`);
    return;
  }

  console.log(`PROPOSE: ${result.proposal.subject} (profile ${result.edit.change.profile}, metric ${result.signal.prediction?.metric})`);
  console.log(`  signal:   ${result.signal.id}`);
  console.log(`  proposal: ${result.proposal.id}`);
  if (emitted.emitted) {
    console.log("  emitted:  appended to .regulator/signals.ndjson");
  } else {
    console.log("  dry-run:  nothing written (pass --emit to append to .regulator/signals.ndjson)");
  }
}

main().catch((error) => {
  console.error((error as Error).message);
  process.exit(1);
});
