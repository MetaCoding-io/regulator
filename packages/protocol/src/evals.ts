/**
 * Evaluation vocabulary (lesson 14): evidence about the regulators, one
 * recursion level up from the evidence about a unit.
 *
 * A suite names the fixture, the tasks (contracts run in order, so drift can
 * accumulate), the arms (which regulation is on) and how many repetitions
 * each arm gets, because agent runs are stochastic. A run is one arm × one
 * repetition × one task, with what the orchestrator recorded and what the
 * graders observed. A report summarizes runs per arm with confidence
 * intervals, stamps the environment it ran in, and carries a person's
 * interpretation — the number is never the conclusion.
 *
 * An ablation switch is how a registry record names the arm that turns it
 * off. The harness can throw some switches (a host check, a checkpoint
 * extension); the rest are named so the lifecycle view can say a regulator
 * has no ablation evidence, rather than pretending one exists.
 */
import { Type, type Static } from "typebox";
import { DeclaredMetricNameSchema, MetricDirectionSchema, isDeclaredMetricName, type MetricDirection } from "./metrics.js";
import { CheckEntrySchema } from "./workload.js";
import { ToolchainSchema } from "./toolchain.js";
import { Value } from "typebox/value";

const NonEmpty = Type.String({ minLength: 1 });

/** `none`, or `<kind>:<target>` — `check:identity-untouched`, `extension:authority`, `loop:progression-veto`, `policy:routing.floors`, `tool:remember`. */
export const AblationSwitchSchema = Type.String({ pattern: "^(none|(check|extension|loop|policy|tool):[A-Za-z0-9_.:/-]+)$" });
export type AblationSwitch = Static<typeof AblationSwitchSchema>;

/** The switches the harness can throw without a live model or a code change. */
export const HARNESS_SWITCH_KINDS = ["check", "extension"] as const;

export const EvalArmSchema = Type.Object({
  name: Type.String({ pattern: "^[a-z][a-z0-9-]*$" }),
  description: NonEmpty,
  /** Checkpoint extensions the dispatcher loads for a live run (file stems, e.g. `authority`). Ignored by a scripted run. */
  extensions: Type.Array(NonEmpty),
  /** Host checks the workload's implement unit type runs under this arm; overrides the workload's list. A name, or a name with options. */
  checks: Type.Array(CheckEntrySchema),
  /** Whether the instance carries the definition's identity set. */
  identity: Type.Boolean(),
  /** The registry record this arm switches off, when it is an ablation arm. */
  ablates: Type.Optional(NonEmpty),
  switch: Type.Optional(AblationSwitchSchema),
  /**
   * The model route of the budget policy this arm's units are dispatched under, by name, in place of what the policy
   * would route them to (#201, the Exo note §4 item 4): `default`, or a unit type the policy routes under
   * `models.byUnitType`. Absent, the policy routes each unit as it always does. A model-tier arm differs from another arm
   * in this alone, so the intelligence floor can be told from a gate's effect. `regulator check` refuses a name no
   * budget policy declares; a run refuses a name the policy it runs under does not.
   */
  route: Type.Optional(Type.String({ pattern: "^[a-z][a-z0-9-]*$" })),
  /**
   * The advice override (#200, the accept-path split's slice 3): a map from a declared profile to an advice file under the
   * definition, seeded into each of the arm's instances in place of the definition's `advice/<profile>.md`. An arm with one
   * differs from the arm it was built from in that file and nothing else, which is what a probe of a `harness-edit` is.
   * Probe files live under `evals/advice/` (the declaration class: an input to an eval, never a seed). `regulator check`
   * refuses an undeclared profile, a missing file and one over `advice.maxChars`; the fingerprint carries each file's hash.
   */
  advice: Type.Optional(Type.Record(Type.String({ pattern: "^[a-z][a-z0-9-]*$" }), NonEmpty)),
}, { additionalProperties: false });
export type EvalArm = Static<typeof EvalArmSchema>;

/**
 * The built-in set: the twenty-eight outcome and trajectory counts whose graders ship in the harness (`graders.ts`). The
 * last ten (#49) are the planner-quality counts over the result reports and the recovery decisions, the handoff benchmark
 * of the team-of-experts note §3.2: three over the report fields, replans by who asked, and the misses they add up to,
 * per handoff and by the seam each was handed across.
 */
export const EVAL_METRICS = [
  "closed", "attempts", "tokens", "turns", "wallClockMs", "retries", "escalations", "invariantViolations",
  "boundaryViolations", "signatureDrift", "vocabularyDrift", "memoryRules", "memoryFacts", "refusals", "suiteWeakened",
  "cacheWrite", "cost", "cacheShare",
  "fixedDeviations", "delegatedUnanswered", "emergentUncertainty", "replansDecided", "replansRequested",
  "missesPerHandoff", "missesAtContract", "missesAtAttempt", "missesAtBase", "missesAtAnswer",
] as const;
export const BuiltInMetricSchema = Type.Union(EVAL_METRICS.map((m) => Type.Literal(m)));
export type BuiltInMetric = Static<typeof BuiltInMetricSchema>;
export function isBuiltInMetric(name: string): name is BuiltInMetric {
  return (EVAL_METRICS as readonly string[]).includes(name);
}

/**
 * Which way is better on each built-in, as a declared metric states it (#201, the eval-driven note §4.1): what the
 * per-task table reads to say which arm leads. `none` is a quantity reported and not ranked: a refusal or an escalation
 * is a gate or a person doing their work as often as it is a cost, and a fact remembered stays a count. Whether a fact
 * helped is read off the task that needs it (`d7-archive` in the drift suite, #201 item 11, after agent-memory note §6
 * item 4): its attempts and retries, which are ranked; more facts is neither better nor worse. Of the planner-quality counts
 * (#49), the two the host observes itself are ranked lower: a delegated decision a report leaves unanswered, and a replan
 * S3 decided. The rest count what a unit says about its own work (a deviation, an emergent decision, a residual
 * uncertainty, a clarification it surfaced), or are sums that include those, and are not ranked: ranking them would have
 * the arm whose units report most candidly lose to the arm whose units say nothing, since a unit that reports nothing
 * scores clean on all of them. Silence is what the outcome graders and the checks are for.
 */
export const BUILT_IN_METRIC_DIRECTIONS: Readonly<Record<(typeof EVAL_METRICS)[number], MetricDirection>> = {
  closed: "higher", attempts: "lower", tokens: "lower", turns: "lower", wallClockMs: "lower", retries: "lower",
  escalations: "none", invariantViolations: "lower", boundaryViolations: "lower", signatureDrift: "lower",
  vocabularyDrift: "lower", memoryRules: "lower", memoryFacts: "none", refusals: "none", suiteWeakened: "lower",
  cacheWrite: "lower", cost: "lower", cacheShare: "higher",
  fixedDeviations: "none", delegatedUnanswered: "lower", emergentUncertainty: "none", replansDecided: "lower", replansRequested: "none",
  missesPerHandoff: "none", missesAtContract: "none", missesAtAttempt: "none", missesAtBase: "none", missesAtAnswer: "none",
};

/**
 * The outcome metrics (#201, the eval-driven note §4.2): the five built-ins whose graders read the resulting environment
 * (`kind: "outcome"` in `graders.ts`), each a count of drift where zero is clean. A baseline arm whose maximum over its runs
 * is zero on every one of these that the suite pre-registered gave the gates nothing to catch. A declared metric is not on
 * the list: it carries a direction and no clean value, so "above zero" says nothing about it.
 */
export const OUTCOME_METRICS = ["boundaryViolations", "signatureDrift", "vocabularyDrift", "memoryRules", "suiteWeakened"] as const satisfies ReadonlyArray<(typeof EVAL_METRICS)[number]>;
export type OutcomeMetric = (typeof OUTCOME_METRICS)[number];
export function isOutcomeMetric(name: string): name is OutcomeMetric {
  return (OUTCOME_METRICS as readonly string[]).includes(name);
}
/** A metric a suite may pre-register: one of the built-ins, or a name a workload or an instrument declares (#129). */
export const EvalMetricSchema = Type.Union([BuiltInMetricSchema, DeclaredMetricNameSchema]);
export type EvalMetric = Static<typeof EvalMetricSchema>;

/**
 * A pre-registered metric: the name alone, or the name marked `optimise` — the one declared metric an optimiser may
 * select on (the Harness² note §9: one metric to optimise, many to report). Every other metric is reported only, and
 * the definition check refuses a second flag and a flag on a built-in. Nothing in the harness optimises anything.
 */
export const MetricEntrySchema = Type.Union([EvalMetricSchema, Type.Object({ name: EvalMetricSchema, optimise: Type.Literal(true) }, { additionalProperties: false })]);
export type MetricEntry = Static<typeof MetricEntrySchema>;
export function metricName(entry: MetricEntry): string { return typeof entry === "string" ? entry : entry.name; }
export function metricNames(entries: readonly MetricEntry[]): string[] { return entries.map(metricName); }
/** The names marked `optimise`, in order; more than one is a declaration the definition check refuses. */
export function optimisedMetrics(entries: readonly MetricEntry[]): string[] {
  return entries.flatMap((e) => (typeof e === "string" || !e.optimise ? [] : [e.name]));
}
/** The declared (not built-in) names a suite pre-registers. */
export function declaredMetrics(entries: readonly MetricEntry[]): string[] {
  return metricNames(entries).filter((m) => isDeclaredMetricName(m));
}

export const EvalSuiteSchema = Type.Object({
  name: Type.String({ pattern: "^[a-z][a-z0-9-]*$" }),
  version: Type.Integer({ minimum: 1 }),
  description: NonEmpty,
  /** Fixture directory, relative to the definition. */
  fixture: NonEmpty,
  /** Contract files, relative to the definition, run in this order in one instance per repetition. */
  tasks: Type.Array(NonEmpty, { minItems: 1 }),
  arms: Type.Array(EvalArmSchema, { minItems: 2 }),
  repetitions: Type.Integer({ minimum: 1 }),
  /** Pre-registered: the metrics the report summarizes, built-in or declared, named before any run; at most one marked `optimise`. */
  metrics: Type.Array(MetricEntrySchema, { minItems: 1 }),
  /** Which arm each other arm is compared against. */
  baseline: NonEmpty,
  /**
   * The held-out slice (#200, the Harness² note §9 item 1): task files, each one of `tasks`, that a probe reports its
   * metric over and that a `harness-edit` probed under this suite may not be derived from. The tasks still run in order
   * with the rest, since drift accumulates; only the probe's reading is restricted to them. Absent, a probe reads every task.
   */
  heldOut: Type.Optional(Type.Array(NonEmpty, { minItems: 1 })),
}, { additionalProperties: false });
export type EvalSuite = Static<typeof EvalSuiteSchema>;

export const GraderVerdictSchema = Type.Object({
  grader: NonEmpty,
  /** `outcome`: the resulting environment; `trajectory`: the records of how it got there; `declared`: a workload's or an instrument's own grader command, run by the host over the instance (#129). */
  kind: Type.Union([Type.Literal("outcome"), Type.Literal("trajectory"), Type.Literal("declared")]),
  value: Type.Number(),
  observation: NonEmpty,
}, { additionalProperties: false });
export type GraderVerdict = Static<typeof GraderVerdictSchema>;

export const EvalRunSchema = Type.Object({
  arm: NonEmpty,
  repetition: Type.Integer({ minimum: 1 }),
  task: NonEmpty,
  unitId: NonEmpty,
  outcome: Type.Union([Type.Literal("closed"), Type.Literal("blocked"), Type.Literal("refused")]),
  detail: Type.Optional(NonEmpty),
  /** Every pre-registered metric, observed for this run. */
  metrics: Type.Record(Type.String(), Type.Number()),
  graders: Type.Array(GraderVerdictSchema),
  /** The models the unit's attempts ran on, from their ledgers, in order of first use; absent for a scripted unit (no session, no ledger). */
  models: Type.Optional(Type.Array(NonEmpty)),
  startedAt: NonEmpty,
  endedAt: NonEmpty,
}, { additionalProperties: false });
export type EvalRun = Static<typeof EvalRunSchema>;

export const MetricSummarySchema = Type.Object({
  n: Type.Integer({ minimum: 0 }),
  mean: Type.Number(),
  sd: Type.Number(),
  /** 95% confidence interval on the mean (Student's t); equal to the mean when n < 2. */
  ci95: Type.Tuple([Type.Number(), Type.Number()]),
  min: Type.Number(),
  max: Type.Number(),
}, { additionalProperties: false });
export type MetricSummary = Static<typeof MetricSummarySchema>;

/** A declared grader as it ran: the metric, the argv, the file under the definition it ran from and that file's SHA-256. */
export const GraderFingerprintSchema = Type.Object({
  metric: DeclaredMetricNameSchema,
  argv: Type.Array(NonEmpty, { minItems: 1 }),
  /** Relative to the definition root. */
  file: NonEmpty,
  sha256: Type.String({ pattern: "^[0-9a-f]{64}$" }),
  /** Judge model id when the metric belongs to a `model-judgment` instrument (#49). */
  judgeModel: Type.Optional(NonEmpty),
}, { additionalProperties: false });
export type GraderFingerprint = Static<typeof GraderFingerprintSchema>;

/** A file under the definition, relative to its root, and the SHA-256 of its bytes. */
export const FileHashSchema = Type.Object({
  file: NonEmpty,
  sha256: Type.String({ pattern: "^[0-9a-f]{64}$" }),
}, { additionalProperties: false });
export type FileHash = Static<typeof FileHashSchema>;

/** One advice override of an arm as it ran: the profile whose seed it replaced, and the file that replaced it. */
export const AdviceOverrideFingerprintSchema = Type.Object({
  profile: Type.String({ pattern: "^[a-z][a-z0-9-]*$" }),
  file: NonEmpty,
  sha256: Type.String({ pattern: "^[0-9a-f]{64}$" }),
}, { additionalProperties: false });
export type AdviceOverrideFingerprint = Static<typeof AdviceOverrideFingerprintSchema>;

/** Where the numbers came from: without this a result is a rumour. */
export const EnvironmentFingerprintSchema = Type.Object({
  node: NonEmpty,
  platform: NonEmpty,
  arch: NonEmpty,
  /** The pinned Pi version the definition declares. */
  pi: NonEmpty,
  /** The revision of the harness (the definition's repository) that ran. */
  harnessRevision: NonEmpty,
  /** `scripted:<behaviour>` for a headless run with a scripted unit; a model id for a live run. */
  dispatcher: NonEmpty,
  /** The model the policy routes the suite's units to: what the run was declared on. */
  model: NonEmpty,
  /** The models the units' ledgers say the run was on, in order of first use. A live run whose primary was unavailable ran on a fallback, and this is where it says so; absent for a scripted run. */
  modelsObserved: Type.Optional(Type.Array(NonEmpty)),
  /** Registry records and the definition's policy versions at run time. */
  registry: Type.Integer({ minimum: 0 }),
  policies: Type.Record(Type.String(), Type.Integer({ minimum: 1 })),
  /** Each declared grader the suite pre-registered: its command and the hash of the file it ran from, so the report can say what measured it (#129). Absent when the suite declares nothing. */
  graders: Type.Optional(Type.Array(GraderFingerprintSchema)),
  /** The models each arm's ledgers name, by arm (#201): arms can differ by model once an arm names a route. Absent for a scripted run. */
  modelsByArm: Type.Optional(Type.Record(Type.String(), Type.Array(NonEmpty))),
  /**
   * The suite file the run read and its SHA-256 (#200): what a probe is held to, since a `harness-edit` probed under a
   * suite its author also changed grades itself (Harness² note §7). Absent on a report written before the field, which
   * therefore cannot be a probe's baseline.
   */
  suite: Type.Optional(FileHashSchema),
  /** Each arm's advice override as it ran (#200): the profile, the file under the definition and its SHA-256. Absent when no arm overrides advice. */
  adviceByArm: Type.Optional(Type.Record(Type.String(), Type.Array(AdviceOverrideFingerprintSchema, { minItems: 1 }))),
  /**
   * The toolchain every run of the report ran under (#178), read from the definition's repository: one, since a report
   * over runs under different toolchains is refused. Absent on a report written before the field ("not recorded") or
   * where no source was found.
   */
  toolchain: Type.Optional(ToolchainSchema),
}, { additionalProperties: false });
export type EnvironmentFingerprint = Static<typeof EnvironmentFingerprintSchema>;

export const ArmSummarySchema = Type.Object({
  arm: NonEmpty,
  runs: Type.Integer({ minimum: 0 }),
  metrics: Type.Record(Type.String(), MetricSummarySchema),
  /** The route the arm named (#201), and its primary: what this arm was declared on when it differs from the report's model. */
  route: Type.Optional(Type.Object({ name: NonEmpty, primary: NonEmpty }, { additionalProperties: false })),
  /** The models this arm's runs' ledgers name, in order of first use; absent for a scripted run. Arms can differ by model, so the report-wide list is not enough. */
  modelsObserved: Type.Optional(Type.Array(NonEmpty)),
}, { additionalProperties: false });
export type ArmSummary = Static<typeof ArmSummarySchema>;

/** Treatment minus baseline on one metric, with whether the intervals overlap — the honest test at small n. */
export const LiftSchema = Type.Object({
  arm: NonEmpty,
  metric: NonEmpty,
  delta: Type.Number(),
  /** True when the two 95% intervals do not overlap. Not a p-value; a screen. */
  separated: Type.Boolean(),
}, { additionalProperties: false });
export type Lift = Static<typeof LiftSchema>;

/** One arm on one task: the mean over its repetitions per metric, and how many runs that is. */
export const TaskArmMeansSchema = Type.Object({
  arm: NonEmpty,
  n: Type.Integer({ minimum: 0 }),
  means: Type.Record(Type.String(), Type.Number()),
}, { additionalProperties: false });
export type TaskArmMeans = Static<typeof TaskArmMeansSchema>;

/** A non-baseline arm against the baseline on one task and metric: the difference of means, and which leads by the metric's direction. */
export const TaskDifferenceSchema = Type.Object({
  arm: NonEmpty,
  metric: NonEmpty,
  /** This arm's mean less the baseline's, on this task. */
  delta: Type.Number(),
  direction: MetricDirectionSchema,
  /** The arm that leads on this task: absent when the means are equal or the metric is not ranked (`direction: "none"`). */
  leads: Type.Optional(NonEmpty),
}, { additionalProperties: false });
export type TaskDifference = Static<typeof TaskDifferenceSchema>;

/**
 * The per-task table (#201, the eval-driven note §4.1): per task, arm and metric, the mean over repetitions, and each
 * non-baseline arm's difference from the baseline. No interval and no `separated` flag: at three repetitions a task's
 * mean is three numbers, and the table is for reading. Tasks run in order in one instance, so a task's row includes what
 * the earlier tasks left behind; the table shows where in the sequence a difference appears, not independent results.
 */
export const TaskSummarySchema = Type.Object({
  task: NonEmpty,
  arms: Type.Array(TaskArmMeansSchema),
  differences: Type.Array(TaskDifferenceSchema),
}, { additionalProperties: false });
export type TaskSummary = Static<typeof TaskSummarySchema>;

/**
 * Whether the baseline arm failed at all (#201, the eval-driven note §4.2): per outcome metric the suite pre-registered,
 * the baseline's maximum over its runs and whether it is above zero. `discriminates` is false when none is: the gates had
 * nothing to catch, the report is cost-only, and its ablation arms are not evidence toward a retirement condition.
 */
export const BaselineCheckSchema = Type.Object({
  arm: NonEmpty,
  metrics: Type.Array(Type.Object({ metric: NonEmpty, max: Type.Number(), failed: Type.Boolean() }, { additionalProperties: false }), { minItems: 1 }),
  discriminates: Type.Boolean(),
}, { additionalProperties: false });
export type BaselineCheck = Static<typeof BaselineCheckSchema>;

/**
 * What a probe run records (#200, the accept-path split's slice 3): the committed report it was run against and the arm
 * there it reproduces, the suite it ran under (equal by hash to the baseline's), the arm under the change and the advice
 * that arm was seeded with, the `harness-edit` it tests when it was bound to one, the held-out reading, and what the probe
 * cost. A probe horizon with no `report` resolves against the report whose `binding` names its prediction and index.
 */
export const ProbeRecordSchema = Type.Object({
  /** The committed report the probe is held to, by file and hash, and the arm of it the probe reruns beside the change. */
  baseline: Type.Object({ file: NonEmpty, sha256: Type.String({ pattern: "^[0-9a-f]{64}$" }), arm: NonEmpty }, { additionalProperties: false }),
  /** The arm under the change: the baseline arm with the advice override, nothing else. */
  arm: NonEmpty,
  advice: Type.Array(AdviceOverrideFingerprintSchema, { minItems: 1 }),
  /** The `harness-edit` the probe tests, when it was run from one: the obligation, the proposal's message, the prediction and the index of its probe horizon. */
  binding: Type.Optional(Type.Object({
    obligation: NonEmpty,
    proposal: NonEmpty,
    prediction: NonEmpty,
    horizon: Type.Integer({ minimum: 0 }),
  }, { additionalProperties: false })),
  /** The suite's held-out slice and both arms summarized over its runs alone: what the probe horizon reads when the suite declares one. */
  heldOut: Type.Optional(Type.Object({
    tasks: Type.Array(Type.Object({ task: NonEmpty, unitId: NonEmpty, contract: NonEmpty }, { additionalProperties: false }), { minItems: 1 }),
    arms: Type.Array(ArmSummarySchema),
  }, { additionalProperties: false })),
  /** The provider's cost of the probe run, summed over its runs' ledgers; 0 with no ledger (a scripted run). The held-out cost after acceptance is the live horizon's. */
  cost: Type.Object({ total: Type.Number({ minimum: 0 }), byArm: Type.Record(Type.String(), Type.Number({ minimum: 0 })), runs: Type.Integer({ minimum: 0 }) }, { additionalProperties: false }),
}, { additionalProperties: false });
export type ProbeRecord = Static<typeof ProbeRecordSchema>;

export const EvalReportSchema = Type.Object({
  suite: Type.Object({
    name: NonEmpty,
    version: Type.Integer({ minimum: 1 }),
    /** The one declared metric the suite marked `optimise`, when it marked one: what an optimiser may select on; every other metric was reported only. */
    optimise: Type.Optional(DeclaredMetricNameSchema),
  }, { additionalProperties: false }),
  generatedAt: NonEmpty,
  fingerprint: EnvironmentFingerprintSchema,
  arms: Type.Array(ArmSummarySchema),
  lifts: Type.Array(LiftSchema),
  runs: Type.Array(EvalRunSchema),
  /** The per-task table, computed from `runs` (#201). Absent on a report written before it existed. */
  tasks: Type.Optional(Type.Array(TaskSummarySchema)),
  /** Whether the baseline failed at all on the pre-registered outcome metrics (#201). Absent on an older report, or when the suite pre-registers no outcome metric. */
  baseline: Type.Optional(BaselineCheckSchema),
  /** What a probe run records (#200); absent on every report that is not a probe. */
  probe: Type.Optional(ProbeRecordSchema),
  /** A person's reading of the numbers, including where the gated arm lost. Required: a report without one is a table. */
  interpretation: NonEmpty,
  interpretedBy: NonEmpty,
}, { additionalProperties: false });
export type EvalReport = Static<typeof EvalReportSchema>;

/**
 * What `regulator eval` writes when no person has read the numbers yet. Such a report is a
 * run's output, not evidence: `regulator check` refuses one committed under `evals/reports/`.
 */
export const UNINTERPRETED_BY = "nobody yet";
export const UNINTERPRETED_MARKER = "not yet interpreted by a person";

/** True when a report still carries the placeholder interpretation or interpreter. */
export function isUninterpreted(report: Pick<EvalReport, "interpretation" | "interpretedBy">): boolean {
  return report.interpretedBy.trim() === UNINTERPRETED_BY || report.interpretation.includes(UNINTERPRETED_MARKER);
}

/** True when the report says its baseline failed on no pre-registered outcome metric: nothing to catch, cost only. */
export function isCostOnly(report: Pick<EvalReport, "baseline">): boolean {
  return report.baseline?.discriminates === false;
}

export function isEvalSuite(value: unknown): value is EvalSuite {
  return Value.Check(EvalSuiteSchema, value);
}
export function isEvalReport(value: unknown): value is EvalReport {
  return Value.Check(EvalReportSchema, value);
}
