import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  adviceContextBudget, adviceMaxChars, appendSignal, checkHarnessEdit, foldObligations, foldPredictions, isMessage, profileOfAdviceFile, readEntries,
  type CommittedReport, type PredictionState,
} from "@metacoding.io/regulator-core";
import {
  EVAL_METRICS, EvalSuiteSchema, HarnessEditSchema, IntelligenceSignalSchema, PolicyProposalSchema, WorkContractSchema, assertValid, isEvalReport, isHarnessEdit, isPolicyDefinition,
  type Confidence, type DiagnosisRef, type EvalSuite, type HarnessEdit, type IntelligenceSignal, type ObligationState, type PolicyDefinition, type PolicyProposal, type Prediction, type PredictionBaseline, type PredictionDirection, type RegulatoryEntry, type Severity,
} from "@metacoding.io/regulator-protocol";
import {
  ADVICE_RELATIVE_DIR, PROFILES, readSeamLedger, readStatus, unitTypeOf,
  type SeamLedgerView, type StatusView, type UnitSeamLedger,
} from "@metacoding.io/regulator";

export interface ReflectCandidate {
  subject: string;
  rationale: string;
  severity?: Severity;
  diagnosis: DiagnosisRef[];
  change: { profile: string; diff: string };
  prediction: Prediction;
  observation?: string;
  claim?: string;
  confidence?: Confidence;
}

export interface ReflectContext {
  instanceDir: string;
  definitionDir?: string;
  status: StatusView;
  seamLedger: SeamLedgerView;
  entries: RegulatoryEntry[];
  predictions: PredictionState[];
  obligations: ObligationState[];
  reports: CommittedReport[];
  declaredProfiles: string[];
  adviceByProfile: Record<string, string>;
  maxAdviceChars: number;
  heldOutContracts: Set<string>;
  heldOutUnits: Set<string>;
  now: () => number;
}

export interface ReflectEditorRefusal {
  decision: "KEEP_BASE";
  refusals: string[];
  reason?: string;
}

function isEditorRefusal(value: ReflectCandidate | ReflectEditorRefusal): value is ReflectEditorRefusal {
  return "decision" in value && value.decision === "KEEP_BASE";
}

export type ReflectEditor = (context: ReflectContext) => Promise<ReflectCandidate | "KEEP_BASE" | ReflectEditorRefusal | undefined> | ReflectCandidate | "KEEP_BASE" | ReflectEditorRefusal | undefined;

export interface ReflectOptions {
  instanceDir: string;
  definitionDir?: string;
  unitId?: string;
  now?: () => number;
  baseline?: PredictionBaseline;
  declaredProfiles?: readonly string[];
  editor?: ReflectEditor;
}

export type ReflectResult =
  | {
      decision: "KEEP_BASE";
      reason: string;
      refusals: string[];
      seamLedger: SeamLedgerView;
    }
  | {
      decision: "PROPOSE";
      reason: string;
      signal: IntelligenceSignal;
      proposal: PolicyProposal;
      edit: HarnessEdit;
      refusals: [];
      seamLedger: SeamLedgerView;
    };

async function readCommittedReports(definitionDir: string): Promise<CommittedReport[]> {
  const dir = path.join(definitionDir, "evals", "reports");
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const out: CommittedReport[] = [];
  for (const file of files) {
    const bytes = await readFile(path.join(dir, file));
    let value: unknown;
    try {
      value = JSON.parse(bytes.toString("utf8"));
    } catch {
      continue;
    }
    if (!isEvalReport(value)) continue;
    const fingerprint = createHash("sha256").update(bytes).digest("hex");
    out.push({ fingerprint, file: `evals/reports/${file}`, report: value });
  }
  return out;
}

async function readAdviceTextMap(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let files: string[];
  try {
    files = (await readdir(dir)).sort();
  } catch {
    return out;
  }
  for (const file of files) {
    const profile = profileOfAdviceFile(file);
    if (!profile) continue;
    try {
      out[profile] = await readFile(path.join(dir, file), "utf8");
    } catch { /* ignore unreadable advice file */ }
  }
  return out;
}

async function collectHeldOut(
  definitionDir: string | undefined,
  evals: readonly EvalSuite[],
  reports: readonly CommittedReport[],
): Promise<{ contracts: Set<string>; units: Set<string> }> {
  const contracts = new Set<string>();
  const units = new Set<string>();
  if (definitionDir) {
    for (const suite of evals) {
      for (const taskPath of suite.heldOut ?? []) {
        try {
          const value: unknown = JSON.parse(await readFile(path.join(definitionDir, taskPath), "utf8"));
          assertValid(WorkContractSchema, value, `held-out task ${taskPath}`);
          contracts.add(value.id);
          units.add(value.unitId);
        } catch { /* ignore unreadable held-out contract */ }
      }
    }
  }
  for (const r of reports) {
    for (const t of r.report.probe?.heldOut?.tasks ?? []) {
      contracts.add(t.contract);
      units.add(t.unitId);
    }
  }
  return { contracts, units };
}

async function readEvalSuitesSafe(definitionDir: string): Promise<EvalSuite[]> {
  const dir = path.join(definitionDir, "evals");
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const suites: EvalSuite[] = [];
  for (const file of files) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, file), "utf8"));
      assertValid(EvalSuiteSchema, value, `eval suite ${file}`);
      suites.push(value);
    } catch { /* ignore invalid suite files */ }
  }
  return suites;
}

async function readDefinitionProfilesAndPolicies(definitionDir: string): Promise<{ profiles: string[]; policy?: PolicyDefinition }> {
  let profiles: string[] = [];
  try {
    const files = (await readdir(path.join(definitionDir, "profiles"))).filter((f) => f.endsWith(".json")).sort();
    profiles = files.map((f) => f.replace(/\.json$/, ""));
  } catch { /* no profiles dir */ }
  let policy: PolicyDefinition | undefined;
  try {
    const files = (await readdir(path.join(definitionDir, "policies"))).filter((f) => f.endsWith(".json")).sort();
    for (const file of files) {
      try {
        const value: unknown = JSON.parse(await readFile(path.join(definitionDir, "policies", file), "utf8"));
        if (isPolicyDefinition(value)) { policy = value; break; }
      } catch { /* ignore */ }
    }
  } catch { /* no policies dir */ }
  return { profiles, ...(policy === undefined ? {} : { policy }) };
}

function resolveProfileForUnit(uLedger: UnitSeamLedger, status: StatusView): string | undefined {
  if (uLedger.profile) return uLedger.profile;
  for (const w of status.definition?.workloads ?? []) {
    if (w.name === uLedger.unit.workload.name) {
      const found = unitTypeOf(w, uLedger.unit.unitType)?.profile;
      if (found) return found;
    }
  }
  return undefined;
}

function baselineForMetric(
  metric: (typeof EVAL_METRICS)[number],
  reports: readonly CommittedReport[],
  override?: PredictionBaseline,
): PredictionBaseline {
  if (override) return override;
  for (const r of reports) {
    for (const arm of r.report.arms) {
      const summary = arm.metrics[metric];
      if (summary && !Number.isNaN(summary.mean)) {
        return { report: r.fingerprint, arm: arm.arm };
      }
    }
  }
  return { arm: "control" };
}

function hasPendingProposalFor(
  entries: readonly RegulatoryEntry[],
  obligations: readonly ObligationState[],
  profile: string,
  unitId: string,
): boolean {
  const messages = entries.filter(isMessage);
  for (const m of messages) {
    if (m.kind !== "policy-proposal" || !isHarnessEdit(m.requestedChange)) continue;
    if (m.requestedChange.change.profile !== profile) continue;
    if (!m.requestedChange.diagnosis.some((d) => d.unit === unitId)) continue;
    const owed = obligations.filter((o) => o.concern === "policy-proposal" && o.sources.includes(m.id));
    if (!owed.length || owed.some((o) => o.status === "open" || o.status === "acknowledged")) return true;
  }
  return false;
}

/**
 * Built-in, model-free reflector: reads the seam ledger, unit trajectory, audit evidence, and signals,
 * and emits a grounded candidate only when an actionable, non-held-out failure or handoff miss has
 * resolvable evidence/signals and no open duplicate proposal.
 */
export function defaultReflectEditor(context: ReflectContext, baselineOverride?: PredictionBaseline): ReflectCandidate | "KEEP_BASE" {
  const instanceUnits = context.status.instance?.units ?? [];
  for (const uLedger of context.seamLedger.units) {
    const unitId = uLedger.unit.unitId;
    if (context.heldOutUnits.has(unitId) || context.heldOutContracts.has(uLedger.unit.contract.id)) continue;

    const profile = resolveProfileForUnit(uLedger, context.status);
    if (!profile || !context.declaredProfiles.includes(profile)) continue;
    if (hasPendingProposalFor(context.entries, context.obligations, profile, unitId)) continue;

    const unitView = instanceUnits.find((u) => u.unit.unitId === unitId);
    if (!unitView) continue;

    const failedAttempt = [...unitView.attemptRecords].reverse().find(
      (a) => a.outcome === "check-failure" || a.outcome === "invalid-report" || a.outcome === "no-report" || a.outcome === "budget-exhausted",
    );
    const missCrossing = [...uLedger.crossings].reverse().find((c) => c.misses.count > 0);
    const isBlockedOrAborted = uLedger.unit.status === "blocked" || uLedger.unit.status === "aborted";

    if (!failedAttempt && !missCrossing && !isBlockedOrAborted) continue;

    const attempt = failedAttempt?.attempt ?? missCrossing?.attempt ?? unitView.attemptRecords.at(-1)?.attempt;
    if (!attempt) continue;

    const stepsWithTrigger = unitView.trajectory.steps.filter((s) => s.transition !== undefined);
    const momentStep = [...stepsWithTrigger].reverse().find((s) => s.transition === "attempt-failed" || s.transition === "reintegration-refused")
      ?? stepsWithTrigger.at(-1);
    if (!momentStep?.transition) continue;

    const attemptEvidence = unitView.audit.evidence.filter((e) => e.attempt === attempt);
    const evidencePool = attemptEvidence.length ? attemptEvidence : unitView.audit.evidence;
    const latestRevision = evidencePool.at(-1)?.revision
      ?? unitView.audit.verdicts.at(-1)?.revision
      ?? context.seamLedger.harnessRevision;
    const matchingEvidence = latestRevision
      ? evidencePool.filter((e) => e.revision === latestRevision).map((e) => e.id)
      : [];
    const matchingSignals = context.entries
      .filter(isMessage)
      .filter((m) => m.unit === unitId && m.kind !== "policy-proposal")
      .map((m) => m.id);

    if (!matchingEvidence.length && !matchingSignals.length) continue;

    const revision = latestRevision ?? "HEAD";
    const diagnosis: DiagnosisRef[] = [{
      unit: unitId,
      attempt,
      revision,
      moment: momentStep.transition,
      evidence: matchingEvidence,
      signals: matchingSignals,
    }];

    const refusalsCount = uLedger.metrics.refusals ?? 0;
    const fixedDev = uLedger.metrics.fixedDeviations ?? 0;
    const emergent = uLedger.metrics.emergentUncertainty ?? 0;

    let metric: (typeof EVAL_METRICS)[number];
    let direction: PredictionDirection;
    let magnitude: number;
    let disconfirmedBy: number;
    let diff: string;
    let summary: string;

    if (refusalsCount > 0 || failedAttempt?.outcome === "check-failure" || failedAttempt?.outcome === "invalid-report") {
      metric = "refusals";
      direction = "lower";
      magnitude = 1;
      disconfirmedBy = 2;
      summary = "verify contract checks and report requirements before calling report_result";
      diff = `+ Before calling report_result, verify all contract checks pass and every required report field is populated (observed in ${unitId} attempt ${attempt}).`;
    } else if (fixedDev > 0) {
      metric = "fixedDeviations";
      direction = "lower";
      magnitude = 1;
      disconfirmedBy = 2;
      summary = "preserve every fixed decision without deviation";
      diff = `+ Preserve every fixed decision allocated by the contract without deviating (observed in ${unitId} attempt ${attempt}).`;
    } else if (emergent > 0 || (uLedger.metrics.missesPerHandoff ?? 0) > 0) {
      metric = "emergentUncertainty";
      direction = "lower";
      magnitude = 1;
      disconfirmedBy = 2;
      summary = "surface unresolved contract assumptions before acting";
      diff = `+ Surface unresolved contract assumptions before taking effectful steps rather than settling unplanned decisions (observed in ${unitId} attempt ${attempt}).`;
    } else {
      metric = "closed";
      direction = "higher";
      magnitude = 1;
      disconfirmedBy = 0;
      summary = "reserve turns to call report_result before budget exhaustion";
      diff = `+ Reserve turns to complete and submit report_result before exhausting the attempt budget (observed in ${unitId} attempt ${attempt}).`;
    }

    const baseline = baselineForMetric(metric, context.reports, baselineOverride);
    const prediction: Prediction = {
      metric,
      baseline,
      direction,
      magnitude,
      probability: 0.7,
      horizons: [
        { kind: "probe", arm: "advised", disconfirmedBy },
        { kind: "live", unitTypes: [uLedger.unit.unitType], count: 3, disconfirmedBy },
      ],
    };

    return {
      subject: `advice/${profile}.md: ${summary}`,
      rationale: `Unit ${unitId} (${uLedger.unit.unitType}) experienced ${failedAttempt ? failedAttempt.outcome : `${missCrossing?.misses.count ?? 0} handoff miss(es)`} on attempt ${attempt} at ${momentStep.transition}. Proposing bounded advice for profile "${profile}" with a probe and live horizon.`,
      severity: "advisory",
      diagnosis,
      change: { profile, diff },
      prediction,
      observation: `Unit ${unitId} recorded ${matchingEvidence.length} audit evidence record(s) and ${matchingSignals.length} signal(s) on attempt ${attempt} (${momentStep.transition}).`,
      claim: `Updating advice/${profile}.md will move ${metric} ${direction} by ${magnitude}.`,
      confidence: "medium",
    };
  }
  return "KEEP_BASE";
}

function validateCandidate(
  candidate: ReflectCandidate,
  context: ReflectContext,
  signal: IntelligenceSignal,
  edit: HarnessEdit,
): string[] {
  const refusals: string[] = [];

  if (!context.declaredProfiles.includes(candidate.change.profile)) {
    refusals.push(`change target profile "${candidate.change.profile}" is not a declared profile (${context.declaredProfiles.join(", ") || "none"})`);
  }

  if (!candidate.change.diff.trim()) {
    refusals.push("change diff is empty or whitespace-only");
  } else {
    const existing = context.adviceByProfile[candidate.change.profile] ?? "";
    const combined = existing ? `${existing.trimEnd()}\n${candidate.change.diff}` : candidate.change.diff;
    const budget = adviceContextBudget(candidate.change.profile, combined, context.maxAdviceChars);
    if (budget.truncated) {
      refusals.push(`proposed advice for "${candidate.change.profile}" exceeds advice.maxChars (${budget.chars} > ${budget.max})`);
    }
  }

  if (!candidate.prediction.horizons.some((h) => h.kind === "probe")) {
    refusals.push("prediction declares no probe horizon; probe rule requires at least one probe horizon before acceptance");
  }

  const unitContracts = new Map(
    (context.status.instance?.units ?? []).map((u) => [u.unit.unitId, u.unit.contract.id]),
  );
  for (const [i, ref] of candidate.diagnosis.entries()) {
    const contractId = unitContracts.get(ref.unit);
    if (context.heldOutUnits.has(ref.unit) || (contractId !== undefined && context.heldOutContracts.has(contractId))) {
      refusals.push(`diagnosis[${i}] cites held-out unit "${ref.unit}"${contractId ? ` (contract "${contractId}")` : ""}`);
    }
  }

  try {
    assertValid(HarnessEditSchema, edit, "harness-edit");
  } catch (error) {
    refusals.push((error as Error).message);
  }
  try {
    assertValid(IntelligenceSignalSchema, signal, "intelligence-signal");
  } catch (error) {
    refusals.push((error as Error).message);
  }

  return refusals;
}

/**
 * Read-only S4 reflector over one instance (#108 slices 4 & 5).
 * Reads `.regulator/` and the definition, never mutates any file, and returns either
 * `KEEP_BASE` or a `PROPOSE` whose `HarnessEdit` passes `checkHarnessEdit`.
 */
export async function reflectInstance(options: ReflectOptions): Promise<ReflectResult> {
  const now = options.now ?? Date.now;
  const instanceDir = path.resolve(options.instanceDir);

  const seamLedger = await readSeamLedger({
    instanceDir,
    ...(options.unitId === undefined ? {} : { unitId: options.unitId }),
    ...(options.definitionDir === undefined ? {} : { definitionDir: options.definitionDir }),
    now,
  });
  const definitionDir = options.definitionDir ? path.resolve(options.definitionDir) : seamLedger.definitionDir;
  let status: StatusView;
  try {
    status = await readStatus({
      instanceDir,
      ...(definitionDir === undefined ? {} : { definitionDir }),
      now,
    });
  } catch {
    status = await readStatus({ instanceDir, now });
  }
  const entries = await readEntries(instanceDir);
  const predictions = foldPredictions(entries);
  const obligations = foldObligations(entries);
  const reports = definitionDir ? await readCommittedReports(definitionDir) : [];
  const fallbackDef = !status.definition && definitionDir ? await readDefinitionProfilesAndPolicies(definitionDir) : undefined;
  const evals = status.definition?.evals ?? (definitionDir ? await readEvalSuitesSafe(definitionDir) : []);

  const declaredProfiles = options.declaredProfiles
    ? [...options.declaredProfiles]
    : status.definition?.profiles.length
      ? status.definition.profiles.map((p) => p.name)
      : fallbackDef?.profiles.length
        ? fallbackDef.profiles
        : Object.keys(PROFILES);

  const instanceAdvice = await readAdviceTextMap(path.join(instanceDir, ADVICE_RELATIVE_DIR));
  const seedAdvice = definitionDir ? await readAdviceTextMap(path.join(definitionDir, "advice")) : {};
  const adviceByProfile = { ...seedAdvice, ...instanceAdvice };
  const maxAdviceChars = adviceMaxChars(status.definition?.policies[0] ?? fallbackDef?.policy);
  const heldOut = await collectHeldOut(definitionDir, evals, reports);

  const context: ReflectContext = {
    instanceDir,
    ...(definitionDir === undefined ? {} : { definitionDir }),
    status,
    seamLedger,
    entries,
    predictions,
    obligations,
    reports,
    declaredProfiles,
    adviceByProfile,
    maxAdviceChars,
    heldOutContracts: heldOut.contracts,
    heldOutUnits: heldOut.units,
    now,
  };

  const draft = options.editor
    ? await options.editor(context)
    : defaultReflectEditor(context, options.baseline);

  if (!draft || draft === "KEEP_BASE") {
    return {
      decision: "KEEP_BASE",
      reason: "no grounded advice change warranted by the instance's records",
      refusals: [],
      seamLedger,
    };
  }
  if (isEditorRefusal(draft)) {
    return {
      decision: "KEEP_BASE",
      reason: draft.reason ?? `candidate refused: ${draft.refusals.join("; ")}`,
      refusals: draft.refusals,
      seamLedger,
    };
  }

  const timestamp = new Date(now()).toISOString();
  const signalId = randomUUID();
  const affectedUnits = [...new Set(draft.diagnosis.map((d) => d.unit))];
  const signalEvidence = draft.diagnosis.flatMap((d) =>
    d.evidence.map((id) => ({ class: "file" as const, ref: ".regulator/audit.ndjson", observation: `unit ${d.unit} evidence ${id}` })),
  );
  if (!signalEvidence.length) {
    for (const d of draft.diagnosis) {
      for (const id of d.signals) {
        signalEvidence.push({ class: "file", ref: ".regulator/signals.ndjson", observation: `unit ${d.unit} signal ${id}` });
      }
    }
  }

  const signal: IntelligenceSignal = {
    id: signalId,
    timestamp,
    source: "S4",
    kind: "intelligence-signal",
    channel: "intelligence",
    destination: "S3",
    severity: "advisory",
    subject: draft.subject,
    observation: draft.observation ?? draft.rationale,
    claim: draft.claim ?? `Advice change for ${draft.change.profile} improves ${draft.prediction.metric}.`,
    confidence: draft.confidence ?? "medium",
    observedAt: timestamp,
    ...(affectedUnits.length ? { affectedUnits } : {}),
    provenance: "sensor:reflector",
    evidence: signalEvidence,
    prediction: draft.prediction,
  };

  const edit: HarnessEdit = {
    kind: "harness-edit",
    diagnosis: draft.diagnosis,
    change: draft.change,
    prediction: signalId,
  };

  const proposal: PolicyProposal = {
    id: randomUUID(),
    timestamp,
    source: "S4",
    kind: "policy-proposal",
    channel: "proposal",
    destination: "S5",
    severity: draft.severity ?? "advisory",
    subject: draft.subject,
    ...(affectedUnits.length === 1 ? { unit: affectedUnits[0]! } : {}),
    rationale: draft.rationale,
    requestedChange: edit,
    evidence: signalEvidence,
  };

  const refusals = validateCandidate(draft, context, signal, edit);
  try {
    assertValid(PolicyProposalSchema, proposal, "policy-proposal");
  } catch (error) {
    refusals.push((error as Error).message);
  }

  // Validate against the stores via checkHarnessEdit (excluding only the not-yet-appended self-prediction id).
  const expectedAbsentMsg = `prediction: "${signalId}" names no message in the regulatory log`;
  const editProblems = (await checkHarnessEdit(instanceDir, edit, { declaredProfiles }))
    .filter((p) => p !== expectedAbsentMsg);
  refusals.push(...editProblems);

  if (refusals.length) {
    return {
      decision: "KEEP_BASE",
      reason: `candidate refused: ${refusals.join("; ")}`,
      refusals,
      seamLedger,
    };
  }

  return {
    decision: "PROPOSE",
    reason: draft.rationale,
    signal,
    proposal,
    edit,
    refusals: [],
    seamLedger,
  };
}

export interface EmitReflectionOptions {
  declaredProfiles?: readonly string[];
}

export interface EmitReflectionResult {
  emitted: boolean;
  signalId?: string;
  proposalId?: string;
}

/**
 * Append a `PROPOSE` result's `IntelligenceSignal` and `PolicyProposal` strictly to
 * `<instanceDir>/.regulator/signals.ndjson`, then verify `checkHarnessEdit` resolves cleanly on disk.
 * Never mutates advice, identity, execution state, or definition files.
 */
export async function emitReflection(
  instanceDir: string,
  result: ReflectResult,
  options: EmitReflectionOptions = {},
): Promise<EmitReflectionResult> {
  if (result.decision !== "PROPOSE") return { emitted: false };
  const resolvedInstance = path.resolve(instanceDir);
  const expectedAbsentMsg = `prediction: "${result.signal.id}" names no message in the regulatory log`;
  const preCheck = (await checkHarnessEdit(
    resolvedInstance,
    result.edit,
    options.declaredProfiles ? { declaredProfiles: options.declaredProfiles } : {},
  )).filter((p) => p !== expectedAbsentMsg);
  if (preCheck.length) {
    throw new Error(`refusing to emit invalid harness-edit: ${preCheck.join("; ")}`);
  }

  await appendSignal(resolvedInstance, result.signal);
  await appendSignal(resolvedInstance, result.proposal);

  const postCheck = await checkHarnessEdit(
    resolvedInstance,
    result.edit,
    options.declaredProfiles ? { declaredProfiles: options.declaredProfiles } : {},
  );
  if (postCheck.length) {
    throw new Error(`emitted harness-edit failed post-emit checkHarnessEdit: ${postCheck.join("; ")}`);
  }

  return {
    emitted: true,
    signalId: result.signal.id,
    proposalId: result.proposal.id,
  };
}
