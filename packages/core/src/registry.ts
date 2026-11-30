/**
 * The regulator registry: one committed, machine-readable record per
 * regulator the harness runs.
 *
 * A record is a regulator's identity card — what failure it absorbs, at which
 * level of the mechanism hierarchy, implemented where, evidenced by which
 * tests, with which limitations, owned by whom, reviewed when. Live state is
 * a projection of the event store, never kept here.
 *
 * `checkRegistry` is the mechanism behind the documentation: a record that
 * points at a missing implementation, cites a test that does not exist, or
 * claims enforcement without stating a boundary fails the check.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { DEFINITION_WRITERS, INSTANCE_STORES, instanceStoreFor, isInstrumentRecord, isRegulatorRecord, parseDeclaredMetric, type InstrumentRecord, type PathologyRow, type RegulatorRecord, enforcementPointName, unknownEnforcementPoint, type EnforcementPoint } from "@metacoding.io/regulator-protocol";
import { graderFile } from "./metrics.js";
import { checkPathologies, loadPathologies } from "./pathologies.js";

export interface RegistryProblem {
  file: string;
  message: string;
}

export interface LoadedRegistry {
  records: RegulatorRecord[];
  /** Instrument cards loaded from `registry/instruments/*.json` (#48), kept separate from `records`. */
  instruments: InstrumentRecord[];
  problems: RegistryProblem[];
  /** What is worth saying but does not fail the check: today, an active record no pathology row names (#57). */
  warnings: RegistryProblem[];
  /** The pathology catalog's rows (`pathologies.json`, #57), each naming the regulators that absorb it by id. */
  pathologies: PathologyRow[];
  /** Record id → the card's file stem (`reg.audit.closeout-gate.v1` → `closeout-gate`), the short name the prose uses. */
  shortNames: Map<string, string>;
  /** Whether `mechanism.implementation` and `evidence.tests` paths were checked against the filesystem (a source checkout), or only carried as provenance (an installed package). */
  filesVerified: boolean;
}

async function exists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

/** `\`host:tool_call\` (write, edit: prepareWritePath)`: the point as the generated documents print it. */
export function formatEnforcementPoint(point: EnforcementPoint): string {
  return `\`${enforcementPointName(point)}\`${point.note ? ` (${point.note})` : ""}`;
}

/** Load every `instruments/*.json` card under `registryDir`, validating shape only. Missing directory returns empty. */
export async function loadInstruments(registryDir: string): Promise<{ instruments: InstrumentRecord[]; problems: RegistryProblem[] }> {
  const dir = path.join(registryDir, "instruments");
  const instruments: InstrumentRecord[] = [];
  const problems: RegistryProblem[] = [];
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { instruments: [], problems: [] };
    throw error;
  }
  for (const file of files) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readFile(path.join(dir, file), "utf8"));
    } catch (error) {
      problems.push({ file: `instruments/${file}`, message: `not valid JSON: ${(error as Error).message}` });
      continue;
    }
    if (!isInstrumentRecord(parsed)) {
      problems.push({ file: `instruments/${file}`, message: "does not match the instrument record schema" });
      continue;
    }
    instruments.push(parsed);
  }
  return { instruments, problems };
}

/** Load every `regulators/*.json` record under `registryDir`, the instrument cards beside them, and the pathology rows, validating shape only. */
export async function loadRegistry(registryDir: string): Promise<LoadedRegistry> {
  const dir = path.join(registryDir, "regulators");
  const records: RegulatorRecord[] = [];
  const problems: RegistryProblem[] = [];
  const shortNames = new Map<string, string>();
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  for (const file of files) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readFile(path.join(dir, file), "utf8"));
    } catch (error) {
      problems.push({ file, message: `not valid JSON: ${(error as Error).message}` });
      continue;
    }
    if (!isRegulatorRecord(parsed)) {
      // An enforcement point outside the closed lists is the likeliest way a hand-written record fails; name it.
      const points = (parsed as { mechanism?: { enforcementPoints?: unknown } })?.mechanism?.enforcementPoints;
      const unknown = Array.isArray(points) ? points.map(unknownEnforcementPoint).filter((m): m is string => m !== undefined) : [];
      problems.push({ file, message: unknown.length ? unknown.join("; ") : "does not match the regulator record schema" });
      continue;
    }
    records.push(parsed);
    shortNames.set(parsed.id, path.basename(file, ".json"));
  }
  const instruments = await loadInstruments(registryDir);
  problems.push(...instruments.problems);
  const pathologies = await loadPathologies(registryDir);
  problems.push(...pathologies.problems);
  return { records, instruments: instruments.instruments, problems, warnings: [], pathologies: pathologies.rows, shortNames, filesVerified: false };
}

/**
 * Shape plus substance. `root` is the directory that `mechanism.implementation`
 * and `evidence.tests` paths are relative to.
 */
export interface CheckRegistryOptions {
  /** ISO date; an active record whose review date is before it is a problem (lesson 15). Omit to skip the date check. */
  today?: string;
  /**
   * Whether to check that implementation and test paths exist under `root`. Default: only when `root` has a `src/`
   * directory, i.e. a source checkout. An installed package ships `dist/` and no sibling sources, so the paths a
   * record cites are provenance there — verified at the release by `pnpm check`, not re-verifiable on the instance.
   */
  verifyFiles?: boolean;
}

export async function checkRegistry(registryDir: string, root: string, options: CheckRegistryOptions = {}): Promise<LoadedRegistry> {
  const loaded = await loadRegistry(registryDir);
  const verifyFiles = options.verifyFiles ?? (await exists(path.join(root, "src")));
  loaded.filesVerified = verifyFiles;
  const seen = new Map<string, string>();
  for (const record of loaded.records) {
    const file = record.id;
    if (seen.has(record.id)) loaded.problems.push({ file, message: `duplicate id (also in ${seen.get(record.id)})` });
    seen.set(record.id, file);
    if (record.status === "retired") continue;
    if (verifyFiles && !(await exists(path.join(root, record.mechanism.implementation)))) {
      loaded.problems.push({ file, message: `implementation not found: ${record.mechanism.implementation}` });
    }
    if (record.status === "active" && record.evidence.tests.length === 0) {
      loaded.problems.push({ file, message: "active regulator cites no tests" });
    }
    for (const test of record.evidence.tests) {
      if (verifyFiles && !(await exists(path.join(root, test)))) loaded.problems.push({ file, message: `cited test not found: ${test}` });
    }
    if (record.mechanism.level === "deterministic-gate" && !record.limitations?.length) {
      loaded.problems.push({ file, message: "a gate must state at least one limitation (its enforcement boundary)" });
    }
    // Lesson 14: a regulator that cannot be switched off cannot be shown to help, and one with no retirement condition only grows.
    if (record.status === "active" && !record.ablation) loaded.problems.push({ file, message: "active regulator names no ablation switch (`none` is allowed, with a note saying why)" });
    if (record.status === "active" && !record.retirement) loaded.problems.push({ file, message: "active regulator states no retirement condition" });
    // A resource under `.regulator/` is a store the instance keeps (#153): the list is closed, so a figure can draw who writes where.
    for (const resource of record.scope?.resources ?? []) {
      if (resource.startsWith(".regulator/") && !instanceStoreFor(resource)) loaded.problems.push({ file, message: `scope.resources names "${resource}", which is no store of INSTANCE_STORES; the instance keeps ${INSTANCE_STORES.map((s) => s.path).join(", ")}` });
    }
    if (options.today && record.status === "active" && record.ownership.reviewBy < options.today) {
      loaded.problems.push({ file, message: `review overdue since ${record.ownership.reviewBy}: review the record, then move ownership.reviewBy or retire it` });
    }
  }
  const seenInstruments = new Map<string, string>();
  for (const instrument of loaded.instruments) {
    const file = instrument.id;
    if (seenInstruments.has(instrument.id)) loaded.problems.push({ file, message: `duplicate id (also in ${seenInstruments.get(instrument.id)})` });
    seenInstruments.set(instrument.id, file);
    if (instrument.status === "retired") continue;
    if (verifyFiles && !(await exists(path.join(root, instrument.implementation)))) {
      loaded.problems.push({ file, message: `implementation not found: ${instrument.implementation}` });
    }
    if (instrument.status === "active" && instrument.evidence.tests.length === 0) {
      loaded.problems.push({ file, message: "active instrument cites no tests" });
    }
    for (const test of instrument.evidence.tests) {
      if (verifyFiles && !(await exists(path.join(root, test)))) loaded.problems.push({ file, message: `cited test not found: ${test}` });
    }
    if (!instrument.limitations?.length) {
      loaded.problems.push({ file, message: "an instrument must state at least one limitation" });
    }
    if (instrument.status === "active" && !instrument.calibration) {
      loaded.problems.push({ file, message: "active instrument carries no calibration report (calibration.heldOutScore is required)" });
    }
    if (instrument.status === "active" && instrument.level === "model-judgment" && !instrument.judgeModel) {
      loaded.problems.push({ file, message: "active model-judgment instrument names no judgeModel (required to enforce model-collusion checks)" });
    }
    if (instrument.status === "active" && !instrument.ablation) {
      loaded.problems.push({ file, message: "active instrument names no ablation switch (`none` is allowed, with a note saying why)" });
    }
    if (instrument.status === "active" && !instrument.retirement) {
      loaded.problems.push({ file, message: "active instrument states no retirement condition" });
    }
    const metricNamesSeen = new Set<string>();
    for (const metric of instrument.metrics ?? []) {
      const parsed = parseDeclaredMetric(metric.name);
      if (!parsed || parsed.owner !== "instrument" || parsed.id !== instrument.id) {
        loaded.problems.push({ file, message: `declares metric "${metric.name}", which does not belong to instrument "${instrument.id}"` });
      }
      if (metricNamesSeen.has(metric.name)) loaded.problems.push({ file, message: `declares metric "${metric.name}" twice` });
      metricNamesSeen.add(metric.name);
      if (verifyFiles && !(await graderFile(root, metric.grader.argv))) {
        loaded.problems.push({ file, message: `metric "${metric.name}" declares the grader \`${metric.grader.argv.join(" ")}\`, and no argument of it is a file under the definition` });
      }
    }
    if (options.today && instrument.status === "active" && instrument.ownership.reviewBy < options.today) {
      loaded.problems.push({ file, message: `review overdue since ${instrument.ownership.reviewBy}: review the instrument, then move ownership.reviewBy or retire it` });
    }
  }
  // #57: a pathology row names what absorbs it by id; a row naming a record that is not active fails here.
  const pathologies = checkPathologies(loaded.pathologies, loaded.records);
  loaded.problems.push(...pathologies.problems);
  loaded.warnings.push(...pathologies.warnings);
  return loaded;
}

export interface ReviewDue {
  record: RegulatorRecord;
  reviewBy: string;
  /** Days overdue (positive) or until due (negative). */
  overdueDays: number;
}

/** Active records whose review date has passed, or will within `withinDays`, at `today` (ISO date). */
export function reviewDue(records: readonly RegulatorRecord[], today: string, withinDays = 0): ReviewDue[] {
  const now = Date.parse(today);
  return records
    .filter((r) => r.status === "active")
    .map((r) => ({ record: r, reviewBy: r.ownership.reviewBy, overdueDays: Math.round((now - Date.parse(r.ownership.reviewBy)) / 86_400_000) }))
    .filter((d) => d.overdueDays >= -withinDays)
    .sort((a, b) => b.overdueDays - a.overdueDays);
}

/** Human-readable view, generated so it can never drift from the records. */
export function renderRegistryMarkdown(records: readonly RegulatorRecord[]): string {
  const lines: string[] = [
    "# Regulators",
    "",
    "Generated from `registry/regulators/*.json` by `regulator docs`. Do not edit by hand.",
    "",
    "Every regulator in the control plane has a record here: the failure it absorbs, the level of the mechanism hierarchy it",
    "works at (a type, a deterministic gate, a typed tool, model judgment, or prompt advice), where in the code it bites,",
    "the tests that show it, what it may and may not do, and — the field that matters most — what it does not catch. A gate",
    "with no stated limitation does not pass `regulator check`; the limitations are collected into `BOUNDARY.md`, the",
    "enforcement boundary. Each record also names the switch that turns it off for an eval arm, the condition under which it",
    "would be retired, and the date by which a person reviews it; `regulator review --due` lists what is owed.",
    "",
    "The table is the index; the cards below it, one per record, are the source of truth for what each regulator does and",
    "does not do. `since` is the package version that first shipped the record.",
    "",
    "| ID | Name | Function | Level | Status | Review by |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const r of records) {
    lines.push(`| \`${r.id}\` | ${r.name} | ${r.vsmFunction} | ${r.mechanism.level} | ${r.status} | ${r.ownership.reviewBy} |`);
  }
  for (const r of records) {
    lines.push("", `## ${r.name}`, "", `\`${r.id}\` · ${r.vsmFunction} · ${r.mechanism.level} · ${r.status}${r.introducedIn ? r.introducedIn === "unreleased" ? " · unreleased" : ` · since ${r.introducedIn}` : ""}`, "");
    lines.push(`**Purpose.** ${r.purpose.trim()}`, "");
    lines.push(`**Absorbs.** \`${r.absorbs.failureClass}\` — ${r.absorbs.description.trim()}`, "");
    lines.push(`**Mechanism.** \`${r.mechanism.implementation}\` at ${r.mechanism.enforcementPoints.map(formatEnforcementPoint).join(", ") || "(none)"}`, "");
    if (r.channels) lines.push(`**Channels.** consumes ${r.channels.consumes.map((c) => `\`${c}\``).join(", ") || "nothing"} · emits ${r.channels.emits.map((c) => `\`${c}\``).join(", ") || "nothing"}`, "");
    if (r.scope) lines.push(`**Scope.** subjects ${r.scope.subjects.join(", ") || "—"} · resources ${r.scope.resources.join(", ") || "—"}`, "");
    if (r.cost) lines.push(`**Cost.** ${r.cost.description.trim()}${r.cost.measured ? ` (measured: ${r.cost.measured})` : ""}`, "");
    if (r.authority) {
      lines.push("**May.**", ...r.authority.may.map((m) => `- ${m}`), "", "**May not.**", ...r.authority.mayNot.map((m) => `- ${m}`), "");
    }
    lines.push(`**Evidence.** ${r.evidence.tests.map((t) => `\`${t}\``).join(", ") || "(none)"}${r.evidence.lastVerifiedRevision ? ` · last verified at \`${r.evidence.lastVerifiedRevision}\`` : ""}`, "");
    if (r.limitations?.length) lines.push("**Limitations.**", ...r.limitations.map((l) => `- ${l}`), "");
    lines.push(`**Ownership.** ${r.ownership.owner} · introduced ${r.ownership.introduced} · review by ${r.ownership.reviewBy}`, "");
    if (r.ablation) lines.push(`**Ablation.** \`${r.ablation.switch}\` — ${r.ablation.note.trim()}`, "");
    if (r.retirement) lines.push(`**Retirement condition.** ${r.retirement.condition.trim()}`, "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/**
 * The enforcement boundary statement: for every regulator that enforces
 * something, where it enforces and what it does not cover. Generated so a
 * gate cannot gain a limitation the statement does not carry.
 */
export function renderBoundaryMarkdown(records: readonly RegulatorRecord[]): string {
  const gates = records.filter((r) => r.mechanism.level === "deterministic-gate" || r.mechanism.level === "typed-tool" || r.mechanism.level === "type");
  const others = records.filter((r) => !gates.includes(r));
  const lines: string[] = [
    "# Enforcement boundary",
    "",
    "Generated from `registry/regulators/*.json` by `regulator docs`. Do not edit by hand.",
    "",
    "A gate protects the calls that reach it. This statement lists, for every mechanical regulator, where it is",
    "enforced and what it does not cover — the routes around it. A route that is not named here is not known",
    "to be covered. Nothing below is a sandbox: real isolation comes from the operating system or a container.",
    "",
  ];
  // Who writes the definition (#110): the accept-path split, rendered from DEFINITION_WRITERS so the statement cannot
  // name a path the list does not, and the list cannot carry a class the statement does not show.
  lines.push("## Who writes the definition", "",
    "Every definition file is proposable (INV-002: a proposal changes nothing). What differs is the path an accepted",
    "proposal takes, declared once as `DEFINITION_WRITERS` in `@metacoding.io/regulator-protocol`: the write gate, the",
    "bash watch and the closeout diff protect the instance paths below, `regulator check` refuses a definition directory",
    "in no class, and a test holds every command named here against the CLI.", "",
    "| Class | Paths | Proposed by | Lands through | Probed by | Refused to |", "| --- | --- | --- | --- | --- | --- |");
  for (const w of DEFINITION_WRITERS) {
    const paths = [...w.seed, ...(w.instance ? [w.instance] : [])].map((p) => `\`${p}\``).join(", ");
    const lands = w.instance ? `\`${w.acceptedBy}\`${w.promotedBy ? `, then \`${w.promotedBy}\`` : ""}` : `${w.acceptedBy}${w.gap ? `; ${w.gap}` : ""}`;
    lines.push(`| ${w.class} | ${paths} | ${w.proposedBy} | ${lands} | ${w.probedBy} | ${w.refusedTo} |`);
  }
  lines.push("", "A path not named here is not known to be covered: a definition directory in no class does not pass `regulator check`,", "and an instance path outside the list is protected only if the project's conventions or its manifest declare it.", "");
  for (const r of gates) {
    lines.push(`## ${r.name} (\`${r.id}\`)`, "");
    lines.push(`Enforced at ${r.mechanism.enforcementPoints.map(formatEnforcementPoint).join(", ") || "(nowhere)"} in \`${r.mechanism.implementation}\`; ${r.vsmFunction}, ${r.mechanism.level}.`, "");
    lines.push("Not covered:", "", ...(r.limitations?.length ? r.limitations.map((l) => `- ${l}`) : ["- (no limitation stated: this record would not pass `regulator check`)"]), "");
  }
  if (others.length) {
    lines.push("## Advice and judgment", "", "These regulators do not enforce; they inform. A rule that only they carry is not enforced.", "");
    for (const r of others) lines.push(`- ${r.name} (\`${r.id}\`, ${r.mechanism.level}): ${r.limitations?.[0] ?? "no limitation stated"}`);
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
