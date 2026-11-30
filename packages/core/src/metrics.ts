/**
 * Declared metrics in the definition (#129): what the definition check and
 * the eval harness share about a workload's or an instrument's own metric.
 *
 *   declaredMetricsOf      every declaration the workloads carry, by name
 *   graderFile             the file under the definition a grader argv names,
 *                          which is what the report's fingerprint hashes and
 *                          what the check refuses when it is missing
 *   instrumentHeldOutScore the seam a judged metric waits on: the instrument
 *                          record's held-out score. The record kind does not
 *                          exist yet (open questions §4, #49), so nothing
 *                          resolves and every judged metric is refused until
 *                          it does — the refusal path, with the record to come.
 */
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { InstrumentRecord, MetricDeclaration, UnitRecord, WorkloadDefinition } from "@metacoding.io/regulator-protocol";
import { loadInstruments } from "./registry.js";

export interface DeclaredMetric {
  declaration: MetricDeclaration;
  /** The workload that declares it. */
  workload: string;
}

export interface DeclaredInstrumentMetric {
  declaration: MetricDeclaration;
  /** The instrument that declares it. */
  instrument: InstrumentRecord;
}

/** The declarations the definition's workloads carry, by metric name; a name declared twice keeps the first. */
export function declaredMetricsOf(workloads: readonly WorkloadDefinition[]): Map<string, DeclaredMetric> {
  const out = new Map<string, DeclaredMetric>();
  for (const w of workloads) for (const m of w.metrics ?? []) if (!out.has(m.name)) out.set(m.name, { declaration: m, workload: w.name });
  return out;
}

/** The declarations non-retired instrument cards carry, by metric name; a name declared twice keeps the first. */
export function declaredInstrumentMetricsOf(instruments: readonly InstrumentRecord[]): Map<string, DeclaredInstrumentMetric> {
  const out = new Map<string, DeclaredInstrumentMetric>();
  for (const inst of instruments) {
    if (inst.status === "retired") continue;
    for (const m of inst.metrics ?? []) if (!out.has(m.name)) out.set(m.name, { declaration: m, instrument: inst });
  }
  return out;
}

/**
 * The first argv entry that is a regular file under the definition root, as a path relative to it; undefined when the
 * command names none. An entry that escapes the root (`../x`, an absolute path) is not the definition's and does not count.
 */
export async function graderFile(root: string, argv: readonly string[]): Promise<string | undefined> {
  for (const entry of argv) {
    if (path.isAbsolute(entry)) continue;
    const resolved = path.resolve(root, entry);
    const relative = path.relative(root, resolved);
    if (!relative || relative.startsWith("..")) continue;
    try {
      if ((await stat(resolved)).isFile()) return relative.split(path.sep).join("/");
    } catch {
      continue;
    }
  }
  return undefined;
}

/** SHA-256 of a file under the definition, for the fingerprint. */
export async function fileSha256(root: string, file: string): Promise<string> {
  return createHash("sha256").update(await readFile(path.join(root, file))).digest("hex");
}

/**
 * The held-out calibration score carried by an instrument record under `<root>/registry/instruments/*.json`.
 * Returns `undefined` when no non-retired instrument card matches `instrument` or carries `calibration.heldOutScore`.
 */
export async function instrumentHeldOutScore(root: string, instrument: string): Promise<number | undefined> {
  const { instruments } = await loadInstruments(path.join(root, "registry"));
  const record = instruments.find((inst) => inst.id === instrument && inst.status !== "retired");
  return record?.calibration?.heldOutScore;
}

export interface BaseRateClosure {
  unitType?: string;
  closed: number;
  aborted: number;
  total: number;
  rate: number | undefined;
}

/**
 * Deterministic level-1/2 base-rate estimator over the execution store's units:
 * empirical closure probability `closed / (closed + aborted)` over terminal units, optionally filtered by `unitType`.
 */
export function baseRateClosure(units: readonly Pick<UnitRecord, "status" | "unitType">[], unitType?: string): BaseRateClosure {
  const scoped = unitType === undefined ? units : units.filter((u) => u.unitType === unitType);
  let closed = 0;
  let aborted = 0;
  for (const u of scoped) {
    if (u.status === "closed") closed += 1;
    else if (u.status === "aborted") aborted += 1;
  }
  const total = closed + aborted;
  return { ...(unitType === undefined ? {} : { unitType }), closed, aborted, total, rate: total > 0 ? closed / total : undefined };
}
