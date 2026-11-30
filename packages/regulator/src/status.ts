/**
 * The `regulator status` read model: one typed projection of a definition
 * and an instance, for humans (`renderStatusText`) and for the control room
 * (`--json`). It owns no state and never infers state from the repository:
 * everything here is read from the definition's files and the instance's
 * `.regulator/` directory.
 *
 *   definition = registry + profiles + policies + workload + identity   (what is declared)
 *   instance   = units + leases + obligations + memory + unrouted messages (what is running,
 *                                                                          what is owed, what is known)
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { summarizeVerdict } from "@metacoding.io/regulator-checks";
import {
  AuditLog, ExecutionStore, INSTANCE_MANIFEST_RELATIVE_PATH, baselineCheck, LEASES_RELATIVE_DIR, LeaseStore, MemoryStore, ObligationLedger, adviceFileName, checkRegistry, foldPredictions, formatSummary, precisionOf, projectSpans, readIdentity, summarizeLedger, timelineFor, unitTrajectory,
  type IdentitySet, type InteractionState, type MemoryState, type PredictionState, type RegistryProblem, type TimelineEntry, type UnitAudit, type UnitTrajectory,
} from "@metacoding.io/regulator-core";
import {
  CapabilityProfileSchema, EvalReportSchema, isCostOnly, EvalSuiteSchema, PolicyDefinitionSchema, WorkloadDefinitionSchema, assertValid, isIntelligencePolicy, isInteractionPolicy, isPolicyDefinition, isRecoveryPolicy, isRoutingPolicy,
  InstanceManifestSchema,
  type AttemptRecord, type BudgetLedger, type CapabilityProfile, type EvalReport, type EvalSuite, type GraderVerdict, type InstanceManifest, type IntelligencePolicy, type InteractionPolicy, type Lease, type ObligationState, type PolicyDefinition, type RecoveryDecision, type RecoveryPolicy, type RegulatorRecord, type ResultReport,
  type RoutingPolicy, type UnitRecord, type VsmMessage, type WorkContract, type WorkloadDefinition,
} from "@metacoding.io/regulator-protocol";
import { HANDOFF_SEAMS, handoffMisses, seamOf, type HandoffSeam } from "./graders.js";
import { ADVICE_RELATIVE_DIR } from "./unit.js";

export interface DefinitionView {
  dir: string;
  registry: { records: RegulatorRecord[]; problems: RegistryProblem[] };
  workloads: WorkloadDefinition[];
  policies: PolicyDefinition[];
  /** The recovery policies (lesson 08), routing policies (lesson 11) and interaction policies (lesson 13) the definition declares beside its budget policies. */
  recovery: RecoveryPolicy[];
  routing: RoutingPolicy[];
  interaction: InteractionPolicy[];
  /** The intelligence policies (#123): the sensors `regulator watch` runs. */
  intelligence: IntelligencePolicy[];
  /** Capability profiles, declared as files since lesson 12. */
  profiles: CapabilityProfile[];
  /** The identity set the definition seeds into every instance (lesson 12): files, invariants, problems. */
  identity: IdentitySet;
  /** Eval suites and committed reports (lesson 14): the assurance view's source. */
  evals: EvalSuite[];
  reports: EvalReport[];
  /** Per committed report, in the order of `reports`: whether it is cost-only (#201), computed for a report written before the field. */
  reportsCostOnly: boolean[];
  /** Per committed report, in the order of `reports`: the version its suite is declared at now when that is not the version the report ran, else null (#201 item 11). A report is comparable only with reports of the same suite version. */
  reportsSupersededBy: Array<number | null>;
  /** Per active regulator: when it is due for review, how it is ablated, whether a committed report covers that, and when it may retire (lesson 14). */
  lifecycle: LifecycleRow[];
  problems: string[];
  /** Which parts of the definition are declared as files, and which are absent. */
  declared: Array<"registry" | "workload" | "policies" | "profiles" | "identity">;
  pending: Array<"profiles" | "policies" | "identity">;
}

export interface LifecycleRow {
  id: string;
  name: string;
  reviewBy: string;
  /** Days past the review date at the view's generation time; negative when still ahead. */
  overdueDays: number;
  ablation: { switch: string; note: string } | undefined;
  retirement: string | undefined;
  /** Suites with an arm that ablates this regulator, and committed reports that ran such an arm and whose baseline failed at all: evidence toward the retirement condition. */
  ablatedIn: string[];
  reportedIn: string[];
  /** Committed reports that ran such an arm and are cost-only (#201): the baseline failed on no pre-registered outcome metric, so the arm had nothing to catch and is not evidence toward retirement. */
  costOnlyIn: string[];
}

export interface UnitView {
  unit: UnitRecord;
  contract: WorkContract | undefined;
  report: ResultReport | undefined;
  attemptRecords: AttemptRecord[];
  /** The latest attempt's budget ledger, when the guard wrote one. */
  budget: BudgetLedger | undefined;
  /** Every recovery decision S3 recorded for the unit, oldest first. */
  decisions: RecoveryDecision[];
  /** S3*'s record for the unit: the latest technical verdict and the evidence behind it, replayed from the audit log. */
  audit: UnitAudit;
  /** What is owed on the unit, open or closed, folded from the regulatory log (lesson 11). */
  obligations: ObligationState[];
  /** The replay (lesson 15): every record about the unit in time order, from the span projection. */
  timeline: TimelineEntry[];
  /** The unit's path through `UNIT_TRANSITIONS`, read from its status history (#162) with each step's why as the records state it; reconstructed from the records, and saying so, for a unit that has no history; `problem` when the history and the records disagree. */
  trajectory: UnitTrajectory;
}

export interface InstanceView {
  dir: string;
  units: UnitView[];
  leases: Array<{ lease: Lease; live: boolean }>;
  /** Messages nothing has routed yet: an obligation or a note is what routing leaves behind. */
  signals: VsmMessage[];
  /** Every obligation the instance holds, in the order opened. */
  obligations: ObligationState[];
  /** Operational memory (lesson 12): current, expired and retracted facts. */
  memory: MemoryState[];
  /** What units asked a person and what came back (lesson 13), oldest first. */
  interactions: InteractionState[];
  /** Every prediction the log holds (#138), folded: its horizons, what bet on it and how that was decided, its resolutions, and a precision that counts inconclusive against. */
  predictions: PredictionState[];
  /** What `regulator init` wrote (lesson 15), when it did; the problem when the file is there and invalid. */
  manifest: InstanceManifest | undefined;
  manifestProblem?: string;
}

export interface StatusView {
  generatedAt: string;
  definition: DefinitionView | undefined;
  instance: InstanceView | undefined;
}

export interface ReadStatusOptions {
  definitionDir?: string;
  instanceDir?: string;
  now?: () => number;
}

/**
 * Whether a committed report is cost-only (#201): its baseline failed on no pre-registered outcome metric. The report's
 * own field when it carries one; for a report written before the field, computed the same way from its runs under the
 * suite's baseline, on the metrics the report summarized. A report whose suite is not declared, or that pre-registered
 * no outcome metric, is not labelled.
 */
export function reportIsCostOnly(report: EvalReport, suites: readonly EvalSuite[]): boolean {
  if (report.baseline) return isCostOnly(report);
  // The suite the report ran is the one to read its baseline arm from; a report from an earlier version reads the current one, whose baseline names the same arm in every drift suite so far.
  const suite = suites.find((s) => s.name === report.suite.name && s.version === report.suite.version) ?? suites.find((s) => s.name === report.suite.name);
  const check = suite ? baselineCheck(report.runs, Object.keys(report.arms[0]?.metrics ?? {}), suite.baseline) : undefined;
  return check ? !check.discriminates : false;
}

/**
 * The version a report's suite is declared at now, when the report ran another one (#201 item 11), else undefined. A suite's
 * version moves when its tasks, arms or pre-registered metrics change, so a report is comparable only with reports of the
 * same version: the views name the newer version beside an older report instead of listing the two as one series.
 */
export function supersededBy(report: EvalReport, suites: readonly EvalSuite[]): number | undefined {
  const declared = suites.filter((s) => s.name === report.suite.name).map((s) => s.version);
  return declared.length && !declared.includes(report.suite.version) ? Math.max(...declared) : undefined;
}

export async function readDefinition(dir: string, now: () => number = Date.now): Promise<DefinitionView> {
  const registry = await checkRegistry(path.join(dir, "registry"), dir);
  const problems: string[] = [];
  const workloads: WorkloadDefinition[] = [];
  let files: string[] = [];
  try {
    files = (await readdir(path.join(dir, "workload"))).filter((f) => f.endsWith(".json")).sort();
  } catch {
    problems.push("no workload/ directory: the definition declares no workload");
  }
  for (const file of files) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "workload", file), "utf8"));
      assertValid(WorkloadDefinitionSchema, value, `workload ${file}`);
      workloads.push(value);
    } catch (error) {
      problems.push(`workload/${file}: ${(error as Error).message}`);
    }
  }
  const policies: PolicyDefinition[] = [];
  const recovery: RecoveryPolicy[] = [];
  const routing: RoutingPolicy[] = [];
  const interaction: InteractionPolicy[] = [];
  const intelligence: IntelligencePolicy[] = [];
  let policyFiles: string[] = [];
  try {
    policyFiles = (await readdir(path.join(dir, "policies"))).filter((f) => f.endsWith(".json")).sort();
  } catch {
    problems.push("no policies/ directory: the definition declares no budgets or model routes");
  }
  for (const file of policyFiles) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "policies", file), "utf8"));
      // Five policy shapes share the directory; a file is whichever closed schema it satisfies, and none is a problem.
      if (isPolicyDefinition(value)) policies.push(value);
      else if (isRecoveryPolicy(value)) recovery.push(value);
      else if (isRoutingPolicy(value)) routing.push(value);
      else if (isInteractionPolicy(value)) interaction.push(value);
      else if (isIntelligencePolicy(value)) intelligence.push(value);
      else assertValid(PolicyDefinitionSchema, value, `policy ${file} (not a budget, recovery, routing, interaction or intelligence policy)`);
    } catch (error) {
      problems.push(`policies/${file}: ${(error as Error).message}`);
    }
  }
  const profiles: CapabilityProfile[] = [];
  let profileFiles: string[] = [];
  try {
    profileFiles = (await readdir(path.join(dir, "profiles"))).filter((f) => f.endsWith(".json")).sort();
  } catch {
    problems.push("no profiles/ directory: the definition declares no capability profiles");
  }
  for (const file of profileFiles) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "profiles", file), "utf8"));
      assertValid(CapabilityProfileSchema, value, `profile ${file}`);
      profiles.push(value);
    } catch (error) {
      problems.push(`profiles/${file}: ${(error as Error).message}`);
    }
  }
  const identity = await readIdentity(path.join(dir, "identity"));
  for (const p of identity.problems) problems.push(`identity/: ${p}`);
  const evals: EvalSuite[] = [];
  const reports: EvalReport[] = [];
  for (const file of await jsonFilesIn(path.join(dir, "evals"))) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "evals", file), "utf8"));
      assertValid(EvalSuiteSchema, value, `eval suite ${file}`);
      evals.push(value);
    } catch (error) {
      problems.push(`evals/${file}: ${(error as Error).message}`);
    }
  }
  for (const file of await jsonFilesIn(path.join(dir, "evals", "reports"))) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "evals", "reports", file), "utf8"));
      assertValid(EvalReportSchema, value, `eval report ${file}`);
      reports.push(value);
    } catch (error) {
      problems.push(`evals/reports/${file}: ${(error as Error).message}`);
    }
  }
  const today = now();
  const costOnly = (rep: EvalReport): boolean => reportIsCostOnly(rep, evals);
  const lifecycle: LifecycleRow[] = registry.records.filter((r) => r.status === "active").map((r) => {
    const ablatedIn = evals.filter((s) => s.arms.some((a) => a.ablates === r.id)).map((s) => s.name);
    const arms = new Set(evals.flatMap((s) => s.arms.filter((a) => a.ablates === r.id).map((a) => `${s.name}:${a.name}`)));
    const ran = reports.filter((rep) => rep.arms.some((a) => arms.has(`${rep.suite.name}:${a.arm}`)));
    const label = (rep: EvalReport) => { const now = supersededBy(rep, evals); return `${rep.suite.name} v${rep.suite.version} (${rep.fingerprint.dispatcher}${now ? `; suite now v${now}` : ""})`; };
    return {
      id: r.id, name: r.name, reviewBy: r.ownership.reviewBy, overdueDays: Math.round((today - Date.parse(r.ownership.reviewBy)) / 86_400_000),
      ablation: r.ablation, retirement: r.retirement?.condition, ablatedIn,
      reportedIn: ran.filter((rep) => !costOnly(rep)).map(label),
      costOnlyIn: ran.filter(costOnly).map(label),
    };
  });
  const declared: DefinitionView["declared"] = ["registry"];
  const pending: DefinitionView["pending"] = [];
  if (workloads.length) declared.push("workload");
  if (policies.length) declared.push("policies"); else pending.push("policies");
  if (profiles.length) declared.push("profiles"); else pending.push("profiles");
  if (identity.invariants.length && !identity.problems.length) declared.push("identity"); else pending.push("identity");
  return {
    dir,
    registry: { records: registry.records, problems: registry.problems },
    workloads,
    policies,
    recovery,
    routing,
    interaction,
    intelligence,
    profiles,
    identity,
    evals,
    reports,
    reportsCostOnly: reports.map(costOnly),
    reportsSupersededBy: reports.map((r) => supersededBy(r, evals) ?? null),
    lifecycle,
    problems,
    declared,
    pending,
  };
}

async function jsonFilesIn(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
}

/**
 * Why a unit is where it is, in one line, as its records say it: a blocked unit's own reason, and for a unit the
 * router aborted the decision that did. Only a blocked record carries a reason (#161); an aborted unit's why was
 * always the decision, which the record used to restate.
 */
export function unitWhy(unit: UnitRecord, decisions: readonly RecoveryDecision[]): string | undefined {
  if (unit.status === "blocked") return unit.reason;
  if (unit.status !== "aborted") return undefined;
  const abort = [...decisions].reverse().find((d) => d.action === "abort");
  return abort ? `aborted under ${abort.policy.name} v${abort.policy.version}: ${abort.cause}` : undefined;
}

export async function readInstance(dir: string, now: () => number = Date.now): Promise<InstanceView> {
  const store = new ExecutionStore(dir, now);
  const auditLog = new AuditLog(dir);
  const ledger = new ObligationLedger(dir, now);
  const obligations = await ledger.obligations();
  const spans = await projectSpans(dir);
  const units: UnitView[] = [];
  for (const unit of await store.listUnits()) {
    const attemptRecords = await store.listAttempts(unit.unitId);
    const decisions = await store.listDecisions(unit.unitId);
    const audit = await auditLog.forUnit(unit.unitId);
    const owed = obligations.filter((o) => o.unit === unit.unitId);
    const budgets = (await Promise.all(attemptRecords.map((a) => store.getBudget(unit.unitId, a.attempt)))).filter((b) => b !== undefined);
    units.push({
      unit,
      contract: await store.getContract(unit.unitId, unit.contract.version),
      report: await store.getReport(unit.unitId, unit.contract.version),
      attemptRecords,
      budget: unit.attempts > 0 ? await store.getBudget(unit.unitId, unit.attempts) : await store.getBudget(unit.unitId, 1),
      decisions,
      audit,
      obligations: owed,
      timeline: timelineFor(spans, unit.unitId),
      trajectory: unitTrajectory({ unit, attempts: attemptRecords, decisions, verdicts: audit.verdicts, obligations: owed, budgets, history: await store.listTransitions(unit.unitId) }),
    });
  }
  let manifest: InstanceManifest | undefined;
  let manifestProblem: string | undefined;
  try {
    const value: unknown = JSON.parse(await readFile(path.join(dir, INSTANCE_MANIFEST_RELATIVE_PATH), "utf8"));
    assertValid(InstanceManifestSchema, value, "instance manifest");
    manifest = value;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") manifestProblem = (error as Error).message;
  }
  const leaseStore = new LeaseStore(path.join(dir, LEASES_RELATIVE_DIR), now);
  const leases = (await leaseStore.list()).map((lease) => ({ lease, live: leaseStore.isLive(lease) }));
  return { dir, units, leases, signals: await ledger.unrouted(), obligations, memory: await new MemoryStore(dir, now).states(), interactions: await ledger.interactions(), predictions: foldPredictions(await ledger.entries()), manifest, ...(manifestProblem ? { manifestProblem } : {}) };
}

export async function readStatus(options: ReadStatusOptions): Promise<StatusView> {
  const now = options.now ?? Date.now;
  return {
    generatedAt: new Date(now()).toISOString(),
    definition: options.definitionDir ? await readDefinition(path.resolve(options.definitionDir), now) : undefined,
    instance: options.instanceDir ? await readInstance(path.resolve(options.instanceDir), now) : undefined,
  };
}

export function renderStatusText(view: StatusView): string {
  const lines: string[] = [];
  if (view.definition) {
    const d = view.definition;
    lines.push(`definition ${d.dir}`);
    lines.push(`  declared: ${d.declared.join(", ")}; pending: ${d.pending.join(", ")}`);
    lines.push(`  registry: ${d.registry.records.length} regulator(s), ${d.registry.problems.length} problem(s)`);
    for (const record of d.registry.records) lines.push(`    ${record.vsmFunction.padEnd(3)} ${record.mechanism.level.padEnd(19)} ${record.id}`);
    for (const workload of d.workloads) {
      lines.push(`  workload ${workload.name} v${workload.version}: ${workload.unitTypes.map((u) => `${u.name}→${u.profile}`).join(", ")}`);
    }
    for (const policy of d.policies) {
      const b = policy.budgets.default;
      lines.push(`  policy ${policy.name} v${policy.version}: default ${b.tokens} tok, ${b.turns} turns, ${b.attempts} attempts; models ${policy.models.default.primary}${policy.models.default.fallback.length ? ` → ${policy.models.default.fallback.join(" → ")}` : ""}`);
    }
    for (const profile of d.profiles) lines.push(`  profile ${profile.name}: ${profile.tools.join(", ")}; writes ${profile.writablePaths.join(", ") || "nothing"}`);
    lines.push(`  identity: ${d.identity.invariants.map((i) => i.id).join(", ") || "none"}${d.identity.problems.length ? ` (${d.identity.problems.length} problem(s))` : ""}`);
    for (const policy of d.recovery) lines.push(`  recovery ${policy.name} v${policy.version}: ${policy.rules.length} rule(s), fallback ${policy.fallback.join(" → ")}`);
    for (const policy of d.routing) lines.push(`  routing ${policy.name} v${policy.version}: ${policy.rules.map((r) => `${r.kind}≥${r.minSeverity}→${r.consumer}`).join(", ")}; veto at ${policy.blocksAtOrAbove}`);
    for (const policy of d.interaction) {
      lines.push(`  interaction ${policy.name} v${policy.version}: waits ${Object.entries(policy.timeoutsMs).map(([k, ms]) => `${k} ${Math.round(ms / 1000)}s`).join(", ")}; ${policy.attention.blockingPerAttempt} blocking interrupt(s) per attempt; remind after ${Math.round(policy.reminderAfterMs / 60_000)} min`);
      for (const p of policy.people) lines.push(`    ${p.name}: up to ${p.resolveUpTo}${p.acceptRisk ? ", may accept risk" : ""}${p.actAsS5 ? ", may act as S5" : ""}`);
    }
    for (const policy of d.intelligence) {
      lines.push(`  intelligence ${policy.name} v${policy.version}: ${policy.sensors.length} sensor(s); programs under ${Math.round(policy.programTimeoutMs / 1000)}s`);
      for (const s of policy.sensors) lines.push(`    ${s.name} (${s.provenance}): ${s.glob !== undefined ? `glob ${s.glob}` : `every ${Math.round((s.schedule?.everyMs ?? 0) / 1000)}s, ${s.program?.argv.join(" ")}`}; affects ${s.affects.join(", ")} at ${s.severity}; current ${Math.round(s.expiresAfterMs / 3_600_000)}h`);
    }
    for (const suite of d.evals) lines.push(`  eval suite ${suite.name} v${suite.version}: ${suite.tasks.length} task(s); arms ${suite.arms.map((a) => a.name + (a.ablates ? ` (ablates ${a.ablates})` : "")).join(", ")}; ${suite.repetitions} repetition(s); baseline ${suite.baseline}`);
    for (const r of d.reports) {
      lines.push(`  eval report ${r.suite.name} v${r.suite.version} at ${r.generatedAt.slice(0, 10)}: ${r.fingerprint.dispatcher} on ${r.fingerprint.model}, harness ${r.fingerprint.harnessRevision.slice(0, 7)}, interpreted by ${r.interpretedBy}${reportIsCostOnly(r, d.evals) ? "; nothing to catch: cost only" : ""}${supersededBy(r, d.evals) ? `; suite now v${supersededBy(r, d.evals)}: not comparable with v${supersededBy(r, d.evals)} reports` : ""}`);
      for (const a of r.arms) lines.push(`    ${a.arm.padEnd(20)} n=${a.runs}  ${["closed", "refusals", "boundaryViolations", "signatureDrift", "vocabularyDrift", "memoryRules"].filter((m) => a.metrics[m]).map((m) => `${m} ${formatSummary(a.metrics[m]!, 2)}`).join("  ")}`);
    }
    const overdue = d.lifecycle.filter((l) => l.overdueDays > 0);
    lines.push(`  lifecycle: ${d.lifecycle.length} active regulator(s), ${overdue.length} overdue for review, ${d.lifecycle.filter((l) => l.ablatedIn.length).length} with an ablation arm, ${d.lifecycle.filter((l) => l.reportedIn.length).length} with a committed ablation report${d.lifecycle.some((l) => l.costOnlyIn.length) ? `, ${d.lifecycle.filter((l) => l.costOnlyIn.length && !l.reportedIn.length).length} with cost-only reports alone` : ""}`);
    for (const l of overdue) lines.push(`    overdue ${l.overdueDays}d  ${l.id}  (review by ${l.reviewBy})`);
    for (const problem of [...d.registry.problems.map((p) => `${p.file}: ${p.message}`), ...d.problems]) lines.push(`  ! ${problem}`);
  }
  if (view.instance) {
    const i = view.instance;
    lines.push(`instance ${i.dir}`);
    lines.push(`  manifest: ${i.manifest ? `definition ${i.manifest.definition.name} at ${i.manifest.definition.harnessRevision.slice(0, 7)} (${i.manifest.definition.registry} regulators, pi ${i.manifest.definition.pi}), initialized ${i.manifest.initializedAt.slice(0, 10)} by ${i.manifest.initializedBy}${i.manifest.writablePaths ? `; writable ${i.manifest.writablePaths.join(", ")}` : ""}${i.manifest.protectedPaths ? `; protected ${i.manifest.protectedPaths.join(", ")}` : ""}` : i.manifestProblem ? `! ${i.manifestProblem}` : "none (not initialized with `regulator init`)"}`);
    lines.push(`  units: ${i.units.length}`);
    for (const { unit, report, attemptRecords, budget, decisions, audit, obligations, trajectory } of i.units) {
      const last = attemptRecords.at(-1);
      const routed = decisions.at(-1);
      const verdict = audit.verdicts.at(-1);
      const owed = obligations.filter((o) => o.status === "open" || o.status === "acknowledged");
      lines.push(`    ${unit.status.padEnd(10)} ${unit.unitId}  ${unit.unitType}  contract ${unit.contract.id} v${unit.contract.version}  attempts ${unit.attempts}${last ? ` (last: ${last.outcome})` : ""}${report ? "  reported" : ""}${budget ? `  budget ${summarizeLedger(budget)}` : ""}${routed ? `  routed ${routed.cause}→${routed.action} (${routed.policy.name} v${routed.policy.version})` : ""}${verdict ? `  audit ${summarizeVerdict(verdict)}` : ""}${owed.length ? `  owed ${owed.map((o) => `${o.consumer}${o.blocks ? "!" : ""}`).join(",")}` : ""}${unitWhy(unit, decisions) ? `  — ${unitWhy(unit, decisions)}` : ""}`);
      if (trajectory.problem) lines.push(`      ! replay: ${trajectory.problem}`);
      if (trajectory.basis === "reconstructed") lines.push("      history: reconstructed from the records (this unit's moves were written before the store kept a status history)");
    }
    lines.push(`  leases: ${i.leases.length}`);
    for (const { lease, live } of i.leases) lines.push(`    ${live ? "live   " : "expired"} ${lease.unitId}  ${lease.owner}  until ${new Date(lease.expiresAt).toISOString()}`);
    const open = i.obligations.filter((o) => o.status === "open" || o.status === "acknowledged");
    lines.push(`  obligations: ${open.length} open of ${i.obligations.length}`);
    for (const o of open) lines.push(`    ${o.status.padEnd(12)} ${o.consumer.padEnd(5)} ${o.severity.padEnd(8)} ${o.blocks ? "veto" : "    "}  ${o.id.slice(0, 8)}  ${o.concern}  ${o.subject}${o.unit ? `  (unit ${o.unit})` : ""}${o.question ? `  Q: ${o.question}` : ""}${o.deliveries.length ? `  delivered ×${o.deliveries.length} (${o.deliveries.at(-1)!.channel})` : o.consumer === "human" ? "  not delivered" : ""}`);
    const unanswered = i.interactions.filter((x) => !x.answers.some((a) => a.outcome === "answered"));
    lines.push(`  interactions: ${i.interactions.length} asked, ${unanswered.length} unanswered`);
    for (const x of i.interactions) {
      const last = x.answers.at(-1);
      lines.push(`    ${x.request.kind.padEnd(13)} ${x.request.id.slice(0, 8)}  ${x.request.subject}${x.request.unit ? `  (unit ${x.request.unit}, attempt ${x.request.attempt ?? "?"})` : ""}  via ${x.request.channel}  ${last ? `${last.outcome} by ${last.by}${last.answer ? `: ${last.answer}` : ""}` : "pending"}`);
    }
    const current = i.memory.filter((m) => m.status === "current");
    lines.push(`  memory: ${current.length} current of ${i.memory.length}`);
    for (const m of current) lines.push(`    ${m.id.slice(0, 8)}  ${m.subject}: ${m.note}  (by ${m.recordedBy}${m.unit ? ` in ${m.unit}` : ""}; review by ${m.reviewBy.slice(0, 10)})`);
    const openPredictions = i.predictions.filter((p) => p.status === "open");
    const precision = precisionOf(i.predictions.flatMap((p) => p.horizons.flatMap((h) => h.resolutions)), i.predictions.flatMap((p) => p.refusals));
    lines.push(`  predictions: ${openPredictions.length} open of ${i.predictions.length}${precision.resolved ? `; ${precision.confirmed} confirmed, ${precision.disconfirmed} disconfirmed, ${precision.inconclusive} inconclusive of ${precision.resolved} resolved (precision ${precision.precision!.toFixed(2)}; inconclusive counts against)` : ""}${precision.refusals ? `; ${precision.refusals} accept(s) refused by the probe rule` : ""}`);
    for (const p of i.predictions) {
      const horizons = p.horizons.map((h) => h.horizon.kind === "live"
        ? `live ${h.status}: ${h.resolutions.length}/${h.horizon.count} ${h.horizon.unitTypes.join("|")} unit(s)${h.resolutions.length ? ` (${h.resolutions.map((r) => `${"unit" in r.resolvedBy ? r.resolvedBy.unit : "report"} ${r.outcome}`).join(", ")})` : ""}`
        : `probe ${h.status}${h.resolutions.length ? ` (${h.resolutions[0]!.outcome})` : ""}`).join("; ");
      const decided = p.proposals.map((x) => `${x.messageId.slice(0, 8)} ${x.disposition ?? x.status ?? "unrouted"}`).join(", ");
      const refused = p.refusals.length ? `  refused ${p.refusals.map((r) => r.code).join(", ")}` : "";
      lines.push(`    ${p.status.padEnd(17)} ${p.signal.id.slice(0, 8)}  ${p.prediction.metric} ${p.prediction.direction} by ${p.prediction.magnitude} (p=${p.prediction.probability})  ${horizons}${decided ? `  bet on by ${decided}` : ""}${refused}  ${p.signal.subject}`);
    }
    lines.push(`  unrouted signals: ${i.signals.length}`);
    for (const signal of i.signals) lines.push(`    ${signal.kind}  ${signal.source}→${signal.destination}  ${signal.subject}${"unit" in signal && signal.unit ? `  (unit ${signal.unit})` : ""}`);
  }
  if (!view.definition && !view.instance) lines.push("nothing to show: pass --definition <dir> and/or --instance <dir>");
  return `${lines.join("\n")}\n`;
}

export interface SeamCrossingMisses {
  count: number;
  fixedDeviations: string[];
  delegatedUnanswered: string[];
  emergentDecisions: string[];
  residualUncertainty: string[];
  policyClarificationsSurfaced: string[];
  replans: string[];
  notes: string[];
}

export interface SeamCrossing {
  seam: HandoffSeam;
  attempt: number;
  sender: string;
  receiver: string;
  startedAt: string;
  endedAt: string;
  outcome?: AttemptRecord["outcome"];
  contract: {
    id: string;
    version: number;
    sourceRevision?: string;
    predecessor?: { version: number; reason: string };
  };
  baseRevision?: string;
  auditRevision?: string;
  profile?: string;
  adviceFile?: string;
  memoryInScope: Array<{ id: string; subject: string; note: string; reviewBy: string; scope?: string[] }>;
  decision?: {
    id: string;
    action: RecoveryDecision["action"];
    cause: RecoveryDecision["cause"];
    occurrence: number;
    policy: { name: string; version: number };
    hint?: string;
  };
  answer?: {
    obligationId: string;
    concern: ObligationState["concern"];
    subject: string;
    disposition?: ObligationState["disposition"];
    closedBy?: string;
    closedAt?: string;
    rationale?: string;
    interaction?: { requestId: string; kind: string; question: string; answer?: string };
  };
  misses: SeamCrossingMisses;
}

export interface UnitSeamLedger {
  unit: UnitRecord;
  profile?: string;
  adviceFile?: string;
  crossings: SeamCrossing[];
  metrics: Record<string, number>;
  graders: GraderVerdict[];
}

export interface SeamLedgerView {
  generatedAt: string;
  instanceDir: string;
  definitionDir?: string;
  harnessRevision?: string;
  units: UnitSeamLedger[];
  totals: {
    units: number;
    crossings: number;
    misses: number;
    bySeam: Record<HandoffSeam, number>;
  };
}

export interface ReadSeamLedgerOptions {
  instanceDir: string;
  unitId?: string;
  definitionDir?: string;
  now?: () => number;
}

async function readWorkloadsSafe(dir: string): Promise<WorkloadDefinition[]> {
  const workloads: WorkloadDefinition[] = [];
  for (const file of await jsonFilesIn(path.join(dir, "workload"))) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "workload", file), "utf8"));
      assertValid(WorkloadDefinitionSchema, value, `workload ${file}`);
      workloads.push(value);
    } catch { /* ignore unreadable workload files in read model */ }
  }
  return workloads;
}

function memoryInScopeAt(states: readonly MemoryState[], unitType: string, timestamp: string): SeamCrossing["memoryInScope"] {
  const at = Date.parse(timestamp);
  const validAt = !Number.isNaN(at);
  return states
    .filter((m) => {
      if (m.scope?.length && !m.scope.includes(unitType)) return false;
      if (!validAt) return m.status === "current";
      const recorded = Date.parse(m.recordedAt);
      const reviewBy = Date.parse(m.reviewBy);
      const retracted = m.retraction ? Date.parse(m.retraction.at) : Number.NaN;
      if (!Number.isNaN(recorded) && recorded > at) return false;
      if (!Number.isNaN(reviewBy) && reviewBy <= at) return false;
      if (!Number.isNaN(retracted) && retracted <= at) return false;
      return true;
    })
    .map((m) => ({
      id: m.id,
      subject: m.subject,
      note: m.note,
      reviewBy: m.reviewBy,
      ...(m.scope?.length ? { scope: [...m.scope] } : {}),
    }));
}

function buildCrossingMisses(
  contract: WorkContract | undefined,
  report: ResultReport | undefined,
  replans: readonly RecoveryDecision[],
): SeamCrossingMisses {
  const fixedDeviations = report ? report.deviations.filter((d) => d.kind === "fixed-decision").map((d) => d.ref ?? "(no ref)") : [];
  const delegatedUnanswered = report && contract ? contract.delegated.filter((d) => !report.delegatedResults.some((r) => r.decisionId === d.id)).map((d) => d.id) : [];
  const emergentDecisions = report ? report.emergentDecisions.map((e) => `${e.subject} (${e.consequenceIfWrong})`) : [];
  const residualUncertainty = report ? report.residualUncertainty.map((u) => `${u.subject} (${u.consequenceIfWrong})`) : [];
  const policyClarificationsSurfaced = report && contract
    ? report.unresolvedOutcomes
      .filter((o) => o.outcome === "surfaced" && contract.unresolved.find((d) => d.id === o.decisionId)?.handling === "policy-clarification")
      .map((o) => o.decisionId)
    : [];
  const replanNotes = replans.map((d) => `replan decided on ${d.cause}`);
  const count = fixedDeviations.length + delegatedUnanswered.length + emergentDecisions.length + residualUncertainty.length + policyClarificationsSurfaced.length + replanNotes.length;
  const notes: string[] = [];
  if (fixedDeviations.length) notes.push(`fixed-decision deviations: ${fixedDeviations.join(", ")}`);
  if (delegatedUnanswered.length) notes.push(`delegated unanswered: ${delegatedUnanswered.join(", ")}`);
  if (emergentDecisions.length) notes.push(`emergent decisions: ${emergentDecisions.join(", ")}`);
  if (residualUncertainty.length) notes.push(`residual uncertainty: ${residualUncertainty.join(", ")}`);
  if (policyClarificationsSurfaced.length) notes.push(`policy clarifications surfaced: ${policyClarificationsSurfaced.join(", ")}`);
  for (const r of replanNotes) notes.push(r);
  return { count, fixedDeviations, delegatedUnanswered, emergentDecisions, residualUncertainty, policyClarificationsSurfaced, replans: replanNotes, notes };
}

/**
 * The seam ledger (handoff-layer.md §5.1, §9): for each unit in an instance (or one named unit),
 * every crossing in its life, what was handed across it (contract version, hint and recovery decision,
 * answer and obligation, base revision, memory entries in scope, advice file), and the misses from
 * `handoffMisses` shown beside what was handed. Reads only from `.regulator/` and the definition.
 */
export async function readSeamLedger(options: ReadSeamLedgerOptions): Promise<SeamLedgerView> {
  const now = options.now ?? Date.now;
  const instanceDir = path.resolve(options.instanceDir);
  const store = new ExecutionStore(instanceDir, now);
  const auditLog = new AuditLog(instanceDir);
  const ledger = new ObligationLedger(instanceDir, now);
  const obligations = await ledger.obligations();
  const interactions = await ledger.interactions();
  const memoryStates = await new MemoryStore(instanceDir, now).states();

  let manifest: InstanceManifest | undefined;
  try {
    const value: unknown = JSON.parse(await readFile(path.join(instanceDir, INSTANCE_MANIFEST_RELATIVE_PATH), "utf8"));
    assertValid(InstanceManifestSchema, value, "instance manifest");
    manifest = value;
  } catch { /* absent or invalid manifest leaves definitionDir unresolved unless passed */ }

  const definitionDir = options.definitionDir ? path.resolve(options.definitionDir) : manifest?.definition.root;
  const workloads = definitionDir ? await readWorkloadsSafe(definitionDir) : [];
  const profileFor = (unit: UnitRecord): string | undefined => {
    const w = workloads.find((x) => x.name === unit.workload.name && x.version === unit.workload.version) ?? workloads.find((x) => x.name === unit.workload.name);
    return w?.unitTypes.find((t) => t.name === unit.unitType)?.profile;
  };

  const selectedUnits: UnitRecord[] = [];
  if (options.unitId !== undefined) {
    const one = await store.getUnit(options.unitId);
    if (one) selectedUnits.push(one);
  } else {
    selectedUnits.push(...(await store.listUnits()));
  }

  const bySeam: Record<HandoffSeam, number> = { contract: 0, attempt: 0, base: 0, answer: 0 };
  let totalCrossings = 0;
  let totalMisses = 0;
  const units: UnitSeamLedger[] = [];

  for (const unit of selectedUnits) {
    const attempts = await store.listAttempts(unit.unitId);
    const decisions = await store.listDecisions(unit.unitId);
    const audit = await auditLog.forUnit(unit.unitId);
    const owed = obligations.filter((o) => o.unit === unit.unitId);
    const handoff = await handoffMisses(store, { unitId: unit.unitId, attempts, decisions, obligations: owed, currentVersion: unit.contract.version });
    const profile = profileFor(unit);
    const adviceFile = profile ? path.posix.join(ADVICE_RELATIVE_DIR, adviceFileName(profile)) : undefined;

    const contracts = new Map<number, WorkContract | undefined>();
    const contractFor = async (version: number) => {
      if (!contracts.has(version)) contracts.set(version, await store.getContract(unit.unitId, version));
      return contracts.get(version);
    };

    const crossings: SeamCrossing[] = [];
    const seenReplanIds = new Set<string>();

    for (const [i, attempt] of attempts.entries()) {
      const previous = attempts[i - 1];
      const seam = seamOf(attempt, previous, decisions, owed);
      const contract = await contractFor(attempt.contractVersion);
      const report = await store.getReport(unit.unitId, attempt.contractVersion, attempt.attempt);

      const attemptReplans = decisions.filter((d) => d.action === "replan" && d.cause !== "conflict" && d.attempt === attempt.attempt);
      for (const r of attemptReplans) seenReplanIds.add(r.id);

      let decision: SeamCrossing["decision"];
      let answer: SeamCrossing["answer"];
      if (previous) {
        if (seam === "answer") {
          const after = Date.parse(previous.endedAt);
          const before = Date.parse(attempt.startedAt);
          const answered = owed.filter((o) => (o.concern === "interaction" || o.concern === "recovery-decision") && o.status === "resolved" && !!o.rationale && !!o.closedAt && Date.parse(o.closedAt) > after && Date.parse(o.closedAt) <= before).at(-1);
          if (answered) {
            const x = interactions.find((ix) => ix.request.obligationId === answered.id);
            const lastAnswer = x?.answers.at(-1);
            answer = {
              obligationId: answered.id,
              concern: answered.concern,
              subject: answered.subject,
              ...(answered.disposition === undefined ? {} : { disposition: answered.disposition }),
              ...(answered.closedBy === undefined ? {} : { closedBy: answered.closedBy }),
              ...(answered.closedAt === undefined ? {} : { closedAt: answered.closedAt }),
              ...(answered.rationale === undefined ? {} : { rationale: answered.rationale }),
              ...(x ? { interaction: { requestId: x.request.id, kind: x.request.kind, question: x.request.question, ...(lastAnswer?.answer === undefined ? {} : { answer: lastAnswer.answer }) } } : {}),
            };
          }
        } else {
          const prior = decisions.filter((d) => d.attempt === previous.attempt && (d.action === "retry" || d.action === "repair") && d.hint).at(-1)
            ?? decisions.filter((d) => d.attempt === previous.attempt).at(-1);
          if (prior) {
            decision = {
              id: prior.id,
              action: prior.action,
              cause: prior.cause,
              occurrence: prior.occurrence,
              policy: prior.policy,
              ...(prior.hint === undefined ? {} : { hint: prior.hint }),
            };
          }
        }
      }

      const auditRevision = audit.verdicts.find((v) => v.attempt === attempt.attempt)?.revision
        ?? audit.evidence.find((e) => e.attempt === attempt.attempt)?.revision;
      const baseRevision = contract?.provenance.sourceRevision ?? manifest?.definition.harnessRevision;
      const sender = seam === "contract" ? "S3" : seam === "answer" ? (answer?.closedBy ?? "human") : "S3";

      crossings.push({
        seam,
        attempt: attempt.attempt,
        sender,
        receiver: unit.unitId,
        startedAt: attempt.startedAt,
        endedAt: attempt.endedAt,
        outcome: attempt.outcome,
        contract: {
          id: contract?.id ?? unit.contract.id,
          version: attempt.contractVersion,
          ...(contract?.provenance.sourceRevision === undefined ? {} : { sourceRevision: contract.provenance.sourceRevision }),
          ...(contract?.provenance.predecessor === undefined ? {} : { predecessor: contract.provenance.predecessor }),
        },
        ...(baseRevision === undefined ? {} : { baseRevision }),
        ...(auditRevision === undefined ? {} : { auditRevision }),
        ...(profile === undefined ? {} : { profile }),
        ...(adviceFile === undefined ? {} : { adviceFile }),
        memoryInScope: memoryInScopeAt(memoryStates, unit.unitType, attempt.startedAt),
        ...(decision === undefined ? {} : { decision }),
        ...(answer === undefined ? {} : { answer }),
        misses: buildCrossingMisses(contract, report, attemptReplans),
      });
    }

    // Replan decisions on a reintegration conflict cross the `base` seam, plus any orphan replan on an unrecorded attempt.
    for (const d of decisions.filter((x) => x.action === "replan" && !seenReplanIds.has(x.id))) {
      const seam: HandoffSeam = d.cause === "conflict" ? "base" : (d.attempt === 1 ? "contract" : "attempt");
      const attemptRecord = attempts.find((a) => a.attempt === d.attempt);
      const version = attemptRecord?.contractVersion ?? unit.contract.version;
      const contract = await contractFor(version);
      const baseRevision = contract?.provenance.sourceRevision ?? manifest?.definition.harnessRevision;
      const auditRevision = audit.verdicts.find((v) => v.attempt === d.attempt)?.revision
        ?? audit.evidence.find((e) => e.attempt === d.attempt)?.revision;
      crossings.push({
        seam,
        attempt: d.attempt,
        sender: seam === "base" ? "base" : "S3",
        receiver: unit.unitId,
        startedAt: d.decidedAt,
        endedAt: d.decidedAt,
        ...(attemptRecord === undefined ? {} : { outcome: attemptRecord.outcome }),
        contract: {
          id: contract?.id ?? unit.contract.id,
          version,
          ...(contract?.provenance.sourceRevision === undefined ? {} : { sourceRevision: contract.provenance.sourceRevision }),
          ...(contract?.provenance.predecessor === undefined ? {} : { predecessor: contract.provenance.predecessor }),
        },
        ...(baseRevision === undefined ? {} : { baseRevision }),
        ...(auditRevision === undefined ? {} : { auditRevision }),
        ...(profile === undefined ? {} : { profile }),
        ...(adviceFile === undefined ? {} : { adviceFile }),
        memoryInScope: memoryInScopeAt(memoryStates, unit.unitType, d.decidedAt),
        decision: {
          id: d.id,
          action: d.action,
          cause: d.cause,
          occurrence: d.occurrence,
          policy: d.policy,
          ...(d.hint === undefined ? {} : { hint: d.hint }),
        },
        misses: buildCrossingMisses(undefined, undefined, [d]),
      });
    }

    for (const s of HANDOFF_SEAMS) {
      const key = s === "contract" ? "missesAtContract" : s === "attempt" ? "missesAtAttempt" : s === "base" ? "missesAtBase" : "missesAtAnswer";
      const val = handoff.metrics[key] ?? 0;
      bySeam[s] += val;
      totalMisses += val;
    }
    totalCrossings += crossings.length;
    units.push({
      unit,
      ...(profile === undefined ? {} : { profile }),
      ...(adviceFile === undefined ? {} : { adviceFile }),
      crossings,
      metrics: handoff.metrics,
      graders: handoff.graders,
    });
  }

  return {
    generatedAt: new Date(now()).toISOString(),
    instanceDir,
    ...(definitionDir === undefined ? {} : { definitionDir }),
    ...(manifest?.definition.harnessRevision === undefined ? {} : { harnessRevision: manifest.definition.harnessRevision }),
    units,
    totals: {
      units: units.length,
      crossings: totalCrossings,
      misses: totalMisses,
      bySeam,
    },
  };
}

export function renderSeamLedgerText(view: SeamLedgerView): string {
  const lines: string[] = [];
  lines.push(`seam ledger ${view.instanceDir}${view.harnessRevision ? ` (harness ${view.harnessRevision.slice(0, 7)})` : ""}`);
  lines.push(`  totals: ${view.totals.units} unit(s), ${view.totals.crossings} crossing(s), ${view.totals.misses} miss(es) (${HANDOFF_SEAMS.map((s) => `${s} ${view.totals.bySeam[s]}`).join(", ")})`);
  if (!view.units.length) {
    lines.push("  no units recorded");
    return `${lines.join("\n")}\n`;
  }
  for (const { unit, adviceFile, crossings, metrics } of view.units) {
    const unitMisses = HANDOFF_SEAMS.reduce((sum, s) => sum + (metrics[s === "contract" ? "missesAtContract" : s === "attempt" ? "missesAtAttempt" : s === "base" ? "missesAtBase" : "missesAtAnswer"] ?? 0), 0);
    const rate = metrics.missesPerHandoff ?? 0;
    lines.push(`  unit ${unit.unitId}  ${unit.unitType}  ${unit.status}  contract ${unit.contract.id} v${unit.contract.version}  misses ${unitMisses} (${Number(rate.toFixed(2))}/handoff)${adviceFile ? `  advice ${adviceFile}` : ""}`);
    if (!crossings.length) {
      lines.push("    no crossings yet");
      continue;
    }
    for (const c of crossings) {
      lines.push(`    attempt ${c.attempt}  seam ${c.seam}  ${c.sender}→${c.receiver}  contract ${c.contract.id} v${c.contract.version}${c.outcome ? `  ${c.outcome}` : ""}`);
      const handed: string[] = [];
      if (c.baseRevision) handed.push(`base ${c.baseRevision.slice(0, 7)}`);
      if (c.auditRevision) handed.push(`audit ${c.auditRevision.slice(0, 7)}`);
      if (c.adviceFile) handed.push(`advice ${c.adviceFile}`);
      handed.push(`memory ${c.memoryInScope.length}${c.memoryInScope.length ? ` (${c.memoryInScope.map((m) => m.subject).join(", ")})` : ""}`);
      if (c.decision) handed.push(`decision ${c.decision.id.slice(0, 8)} ${c.decision.action} on ${c.decision.cause} (${c.decision.policy.name} v${c.decision.policy.version})${c.decision.hint ? ` hint: ${c.decision.hint}` : ""}`);
      if (c.answer) handed.push(`answer obligation ${c.answer.obligationId.slice(0, 8)} by ${c.answer.closedBy ?? "?"} (${c.answer.disposition ?? "resolved"}): ${c.answer.rationale ?? c.answer.subject}`);
      lines.push(`      handed: ${handed.join("; ")}`);
      lines.push(`      misses (${c.misses.count}): ${c.misses.count ? c.misses.notes.join("; ") : "none"}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
