/**
 * The S3 loop: contract → dispatch → verify → route → close.
 *
 *   contract   check the contract; refuse dispatch if it cannot be honoured
 *   dispatch   record the unit, take the lease and worktree (lesson 05), run a
 *              session under the workload's profile and the policy's budget and
 *              model route for the unit type; a blocked unit may be re-dispatched
 *              under the same contract version while attempts remain
 *   verify     read the result report the unit wrote — never the diff — check
 *              it against the exact contract version; then run the workload's
 *              checks for the unit type with the harness's own runner against
 *              the committed revision, record the evidence, and derive the
 *              technical verdict (lesson 09). The report's claims satisfy nothing.
 *   route      a blocked unit gets the recovery policy's action (lesson 08);
 *              every message the instance recorded meanwhile is routed under
 *              the routing policy into an obligation for a named consumer or
 *              noted as trace (lesson 11), and the decision dispositions what
 *              S3 was routed — or opens the obligation the unit now waits on
 *   close      reintegrate, release
 *
 * The veto (lesson 11): an open obligation at or above the routing policy's
 * blocking line, naming the unit, refuses its dispatch and its close. Nothing
 * in the loop resolves one; a consumer does, outside it, and the loop reads
 * the disposition.
 *
 * The algedonic path (lesson 13): a session that asked a person and got no
 * answer leaves a blocking interaction obligation; the attempt is recorded as
 * paused, the unit is held and not routed, and what is owed to a person is
 * delivered to the outbox — once, and again after the policy's reminder
 * interval. A person's answer reaches the next attempt as the hint.
 *
 * The loop is generic: nothing here knows the workload is software; the
 * checks it runs are the ones the workload names.
 *
 * Pi-free. The one Pi-shaped thing, running a session, is injected as a
 * `Dispatcher`, so the loop is tested without a model and driven with one.
 * A unit type whose runner is a `command` (#122) goes through the same seam
 * and the same steps with the control plane's own dispatcher (`runner.ts`),
 * which runs the declared program in the worktree; no host is needed.
 */
import { randomUUID } from "node:crypto";
import path from "node:path";
import { bindEvidence, runHostChecks, summarizeVerdict, technicalVerdict } from "@metacoding.io/regulator-checks";
import { discoverConventions, evidenceEnvironment } from "@metacoding.io/regulator-checks";
import {
  ATTEMPT_ACTIONS, AuditLog, ExecutionStore, LeaseHeldError, ObligationLedger, UNITS_RELATIVE_DIR, WORKTREES_RELATIVE_DIR, appendSignal, carriedLedger, carriesLedger, ceilingFor, checkAuthorityRefs, checkContract, checkResultReport,
  dispositionByDecision, progressionVeto, readIdentity, readSignals, resolvePredictions as resolveFromStores, routeBlockedUnit, routeFor, routeMessages,
  type ContractProblem, type ReportProblem, type Resolved, type UnitAt,
} from "@metacoding.io/regulator-core";
import { assertNever, checkNames, checkOptions, isCommandRunner, runnerOf } from "@metacoding.io/regulator-protocol";
import type {
  AlgedonicSignal, AttemptProgram, AuditFinding, EvidenceRecord, InteractionPolicy, ModelRoute, OperationalSignal, PolicyDefinition, RecoveryDecision, RecoveryPolicy, ResultReport, RoutingPolicy,
  TechnicalVerdict, UncertaintySignal, UnitType, WorkContract, WorkloadDefinition, FailureCause,
} from "@metacoding.io/regulator-protocol";
import { deliverPending } from "./deliver.js";
import type { Exec } from "./exec.js";
import { readManifest } from "./instance.js";
import { committedReports, unitGrader } from "./predictions.js";
import { ProgramError, commandDispatcher } from "./runner.js";
import { HARNESS_OWNED_INSTANCE_DIRS, IDENTITY_RELATIVE_DIR, abandonUnit, finishUnit, leaseStoreFor, resumeUnit, startUnit, type FinishedUnit } from "./unit.js";
import { LAB_ROOT, loadWorkloadFor, unitTypeOf } from "./workload.js";
import { currentBranch, headRevision, isClean } from "./worktree.js";

export interface DispatchRequest {
  unitId: string;
  worktree: string;
  contract: WorkContract;
  /** Absolute path of the immutable contract file the session loads. */
  contractPath: string;
  /** The capability profile the workload declares for this unit type. */
  profile: string;
  /** Which attempt this is, from the unit record. */
  attempt: number;
  /** The models the policy routes this unit type to, primary first. */
  route: ModelRoute;
  /** Absolute path of the policy file the session meters itself against. */
  policyPath: string;
  /** Root directory of the definition this instance runs under (#122, #53). */
  definitionRoot?: string;
  /** What the recovery router told this attempt about the previous one, when there was one. */
  hint?: string;
}

/** What a dispatch returns: the session it opened, or — for a command unit (#122) — the program it ran, by file, hash and exit. */
export type Dispatcher = (request: DispatchRequest) => Promise<{ sessionId?: string; program?: AttemptProgram }>;

export interface RunUnitOptions {
  repo: string;
  contract: WorkContract;
  workload: WorkloadDefinition;
  policy: PolicyDefinition;
  policyPath: string;
  /** Which messages become obligations, for whom, and what vetoes progression (lesson 11). */
  routing: RoutingPolicy;
  /** How a person is interrupted, and when what is owed to one is delivered again (lesson 13). */
  interaction: InteractionPolicy;
  /** The regulator ids the definition declares, so a fixed decision's authority reference can be resolved (lesson 12). */
  regulators?: readonly string[];
  /** The host's dispatcher for a session unit. A command unit (#122) never reaches it: the loop runs the declared program itself. */
  dispatcher: Dispatcher;
  /** Where a command runner's program is resolved and hashed (#122): the instance manifest's definition root, else the lab's, when unset. */
  definitionRoot?: string;
  owner: string;
  now?: () => number;
  ttlMs?: number;
  /** Carried into the dispatch request: the router's hint for this attempt. */
  hint?: string;
}

/** Route what the log holds, then deliver what is owed to a person: the two steps that turn a record into an obligation someone sees. */
async function routeAndDeliver(repo: string, ledger: ObligationLedger, routing: RoutingPolicy, interaction: InteractionPolicy, now: () => number): Promise<void> {
  await routeMessages(ledger, { policy: routing, now });
  await deliverPending(repo, { policy: interaction, now });
}

/** The problems the veto raises: one per open blocking obligation on the unit, on its type (#123), or on the instance. */
async function vetoProblems(ledger: ObligationLedger, unitId: string, unitType: string | undefined, step: "dispatch" | "close"): Promise<ContractProblem[]> {
  return (await progressionVeto(ledger, unitId, unitType)).map((o) => ({
    path: "obligations",
    message: `obligation ${o.id.slice(0, 8)} (${o.consumer}, ${o.severity}, ${o.concern}) is open on ${o.unit ? `unit "${unitId}"` : o.unitType ? `unit type "${o.unitType}" (raised before this unit existed; it holds every unit of the type)` : "the instance itself (no unit: the base failed its checks after a merge)"}: ${o.subject}; it must be dispositioned before ${step} (\`regulator obligation resolve\`)`,
  }));
}

/**
 * A unit that did not close, keyed on why (#161): each reason carries what the loop has at that `return` and nothing
 * else, as a required field, so a reader that has narrowed on `reason` reads the payload without asking whether it
 * is there. The partition is the loop's own return sites:
 *
 *   lease-held, dispatch-error      the unit never ran, or its dispatch threw: the error, as `detail`
 *   paused, budget-exhausted        the attempt ended on one thing to say (the open question; the ceiling crossed): `detail`
 *   no-report                       nothing: the attempt record's absence of a report is the whole of it
 *   invalid-report                  the report gate's `problems`
 *   check-failure                   the technical `verdict`, and its summary as `detail`
 *   conflict                        S2's observation as `detail`, and by `via` either the `conflicts` of a textual
 *                                   merge or the pre-merge `trial` that the merged tree failed
 *   base-moved                      which revisions, as `detail`
 *   dirty-base, wrong-branch        nothing: reintegration refused before it tried anything
 */
export type BlockedOutcome =
  | { status: "blocked"; reason: "lease-held" | "dispatch-error" | "paused" | "budget-exhausted" | "base-moved"; detail: string }
  | { status: "blocked"; reason: "no-report" | "dirty-base" | "wrong-branch" }
  | { status: "blocked"; reason: "invalid-report"; problems: ReportProblem[] }
  | { status: "blocked"; reason: "check-failure"; detail: string; verdict: TechnicalVerdict }
  | { status: "blocked"; reason: "conflict"; via: "merge"; detail: string; conflicts: string[] }
  | { status: "blocked"; reason: "conflict"; via: "trial"; detail: string; trial: PreMergeOutcome };

export type RunUnitOutcome =
  | { status: "refused"; problems: ContractProblem[] }
  | { status: "closed"; report: ResultReport; sha: string; signals: number; preMerge?: PreMergeOutcome }
  | BlockedOutcome;

/** The one line a blocked outcome has to say beyond its reason, when its case carries one. */
export function blockedDetail(outcome: BlockedOutcome): string | undefined {
  return "detail" in outcome ? outcome.detail : undefined;
}

export async function runUnit(exec: Exec, options: RunUnitOptions): Promise<RunUnitOutcome> {
  const now = options.now ?? Date.now;
  const stamp = () => new Date(now()).toISOString();
  const { contract, workload, policy } = options;

  // contract
  const problems = checkContract(contract);
  if (contract.workload.name !== workload.name || contract.workload.version !== workload.version) {
    problems.push({ path: "workload", message: `contract is for workload ${contract.workload.name} v${contract.workload.version}; the instance runs ${workload.name} v${workload.version}` });
  }
  const unitType = unitTypeOf(workload, contract.unitType);
  if (!unitType) problems.push({ path: "unitType", message: `"${contract.unitType}" is not a unit type of workload ${workload.name}` });
  const ceiling = ceilingFor(policy, contract.unitType);
  const runner = unitType ? runnerOf(unitType) : undefined;
  // A program has no judgment to report (#122): its report's delegated and unresolved lists are empty by construction, so a
  // contract that delegates a choice it must report, or leaves a decision unresolved, could never close a command unit.
  if (runner && isCommandRunner(runner)) {
    for (const d of contract.delegated) if (d.requiredReport !== false) problems.push({ path: "delegated", message: `delegated decision "${d.id}" (${d.subject}) asks for a reported choice, and unit type "${contract.unitType}" runs a program, which has no judgment to report: fix the decision in the contract, or give the work to a session` });
    for (const u of contract.unresolved) problems.push({ path: "unresolved", message: `unresolved decision "${u.id}" (${u.subject}) needs an outcome in the report, and unit type "${contract.unitType}" runs a program, which surfaces nothing: leave it to a session, or fix what the program may not touch` });
  }
  const store = new ExecutionStore(options.repo, now);
  const ledger = new ObligationLedger(options.repo, now);
  // Authority is what exists (lesson 12): a fixed decision cites an invariant the instance's identity declares, a
  // regulator the definition declares, an obligation the instance holds, or a person the interaction policy names.
  // Free text fixes nothing.
  const identity = await readIdentity(path.join(options.repo, IDENTITY_RELATIVE_DIR));
  problems.push(...checkAuthorityRefs(contract.fixed, {
    invariants: identity.invariants.map((i) => i.id), regulators: options.regulators ?? [], obligations: (await ledger.obligations()).map((o) => o.id),
    people: options.interaction.people.map((p) => p.name),
  }));
  const existing = await store.getUnit(contract.unitId);
  if (existing) {
    // A further attempt: only for a blocked unit, under the same contract version, within the attempt ceiling.
    if (existing.status !== "blocked") problems.push({ path: "unitId", message: `unit "${contract.unitId}" exists and is ${existing.status}` });
    else if (existing.contract.id !== contract.id || existing.contract.version !== contract.version) {
      problems.push({ path: "version", message: `unit "${contract.unitId}" runs under ${existing.contract.id} v${existing.contract.version}; a new contract version is a replan (lesson 08), not a retry` });
    } else if (existing.attempts >= ceiling.attempts) {
      problems.push({ path: "attempts", message: `unit "${contract.unitId}" has used its ${ceiling.attempts} attempt(s); S3 must decide something other than trying again` });
    }
  }
  // The veto: what is owed on the unit is settled outside the loop before the loop moves it.
  problems.push(...(await vetoProblems(ledger, contract.unitId, contract.unitType, "dispatch")));
  // The second test restates the first for the compiler: a unit that exists and is not blocked has a problem above, so from here the unit is
  // blocked or new, and every transition below is checked against the table for exactly those statuses (#162).
  if (problems.length || !unitType || (existing && existing.status !== "blocked")) return { status: "refused", problems };

  // dispatch
  const held = existing ?? await store.createUnit(contract);
  const attemptNumber = (existing?.attempts ?? 0) + 1;
  // A re-dispatch after a person answered what the unit waited on carries the answer.
  let hint = options.hint;
  if (existing && hint === undefined) {
    const lastEnded = (await store.listAttempts(contract.unitId)).at(-1)?.endedAt ?? "";
    const answered = (await ledger.obligations()).filter((o) => o.unit === contract.unitId && (o.concern === "recovery-decision" || o.concern === "interaction") && o.status === "resolved" && (o.closedAt ?? "") > lastEnded).at(-1);
    if (answered?.rationale) {
      hint = answered.concern === "interaction"
        ? `Your question (${answered.subject}${answered.question ? `: ${answered.question}` : ""}) was answered by ${answered.closedBy} — ${answered.disposition}: ${answered.rationale}${answered.disposition === "rejected" ? ". Do not perform what was refused." : ""}`
        : `Obligation ${answered.id.slice(0, 8)} on this unit (${answered.subject}) was resolved by ${answered.closedBy} as ${answered.disposition}: ${answered.rationale}`;
    }
  }
  const contractPath = path.join(options.repo, UNITS_RELATIVE_DIR, contract.unitId, `contract.v${contract.version}.json`);
  let worktree: string;
  try {
    const lifecycle = existing ? resumeUnit : startUnit;
    const started = await lifecycle(exec, {
      repo: options.repo, unitId: contract.unitId, owner: options.owner, now,
      ...(options.ttlMs === undefined ? {} : { ttlMs: options.ttlMs }),
    });
    worktree = started.worktree.path;
  } catch (error) {
    const detail = (error as Error).message;
    await store.transition(held, "dispatch-refused", detail);
    return { status: "blocked", reason: error instanceof LeaseHeldError ? "lease-held" : "dispatch-error", detail };
  }
  const running = await store.transition(held, "dispatch");
  // A retry the router decided under a ledger-carrying cause (`context-degradation`, #133) is a fresh session on the
  // budget the degraded attempt left, not a new allowance: S3 opens this attempt's ledger on that attempt's
  // consumption, and the session's meter resumes it as a fallback session resumes an attempt's. Read from the
  // execution store's own decision record, so the carry is the same whoever applies the retry, the autoloop or a person.
  if (existing) {
    const decided = (await store.listDecisions(contract.unitId)).at(-1);
    if (decided && decided.attempt === existing.attempts && carriesLedger(decided) && !(await store.getBudget(contract.unitId, attemptNumber))) {
      const prior = await store.getBudget(contract.unitId, existing.attempts);
      if (prior) await store.writeBudget(carriedLedger(prior, attemptNumber, now));
    }
  }
  const startedAt = stamp();
  let sessionId: string | undefined;
  let program: AttemptProgram | undefined;
  const definitionRoot = options.definitionRoot ?? await definitionRootFor(options.repo);
  // The same seam for both kinds (#122): a command unit's dispatcher is the control plane's own, over the declared program.
  const dispatch: Dispatcher = runner && isCommandRunner(runner)
    ? commandDispatcher(exec, { repo: options.repo, definitionRoot, runner, ceiling, now })
    : options.dispatcher;
  try {
    ({ sessionId, program } = await dispatch({
      unitId: contract.unitId, worktree, contract, contractPath, profile: unitType.profile,
      attempt: attemptNumber, route: routeFor(policy, contract.unitType), policyPath: options.policyPath,
      definitionRoot,
      ...(hint === undefined ? {} : { hint }),
    }));
  } catch (error) {
    const detail = (error as Error).message;
    const ran = error instanceof ProgramError ? error.program : undefined;
    await store.recordAttempt({ unitId: contract.unitId, contractVersion: contract.version, startedAt, endedAt: stamp(), outcome: "error", detail, ...(ran ? { program: ran } : {}) });
    await store.transition(running, "attempt-failed", `dispatch error: ${detail}`);
    return { status: "blocked", reason: "dispatch-error", detail };
  }
  // What the session recorded — proposals, findings, coordination signals, intelligence — is routed now, not left in the log.
  await routeAndDeliver(options.repo, ledger, options.routing, options.interaction, now);

  // paused (lesson 13): the session asked a person and no answer came. The unit waits on that, whatever else it did.
  const unanswered = (await ledger.open(contract.unitId)).filter((o) => o.concern === "interaction" && o.blocks);
  if (unanswered.length) {
    const first = unanswered[0]!;
    const detail = `${first.subject}${first.question ? ` — ${first.question}` : ""} (obligation ${first.id.slice(0, 8)}${unanswered.length > 1 ? `, +${unanswered.length - 1}` : ""})`;
    await store.recordAttempt({ unitId: contract.unitId, contractVersion: contract.version, startedAt, ...(sessionId === undefined ? {} : { sessionId }), endedAt: stamp(), outcome: "paused", detail });
    await store.transition(running, "attempt-failed", `paused: awaiting a person — ${detail}`);
    return { status: "blocked", reason: "paused", detail };
  }

  // close — from the report the unit wrote, never from the domain
  const attempt = { unitId: contract.unitId, contractVersion: contract.version, startedAt, ...(sessionId === undefined ? {} : { sessionId }), ...(program === undefined ? {} : { program }) };
  const report = await store.getReport(contract.unitId, contract.version, attemptNumber);
  const budget = await store.getBudget(contract.unitId, attemptNumber);
  if (!report && budget?.exhausted) {
    const detail = `${budget.exhausted.dimension} ceiling crossed at ${budget.exhausted.at} (${budget.consumed.tokens} tokens, ${budget.consumed.turns} turns)`;
    await store.recordAttempt({ ...attempt, endedAt: stamp(), outcome: "budget-exhausted", detail });
    await store.transition(running, "attempt-failed", `budget exhausted: ${budget.exhausted.dimension}`);
    return { status: "blocked", reason: "budget-exhausted", detail };
  }
  if (!report) {
    await store.recordAttempt({ ...attempt, endedAt: stamp(), outcome: "no-report" });
    await store.transition(running, "attempt-failed", program ? "the program ended without a report" : "the unit ended without calling report_result");
    return { status: "blocked", reason: "no-report" };
  }
  const reportProblems = checkResultReport(contract, report);
  if (reportProblems.length) {
    await store.recordAttempt({ ...attempt, endedAt: stamp(), outcome: "invalid-report", detail: reportProblems.map((p) => p.message).join("; ") });
    await store.transition(running, "attempt-failed", "the result report does not honour the contract");
    return { status: "blocked", reason: "invalid-report", problems: reportProblems };
  }
  // verify — the harness's own checks against the committed revision; the report's claims satisfy nothing
  const audit = await auditUnit(exec, { repo: options.repo, contract, unitType, report, attempt: attemptNumber, now });
  if (audit.verdict.verdict !== "pass") {
    // The attempt record carries the reasons: that is what the router's hint is built from.
    const summary = summarizeVerdict(audit.verdict);
    const detail = `${summary} — ${audit.verdict.reasons.join("; ")}`;
    await store.recordAttempt({ ...attempt, endedAt: stamp(), outcome: "check-failure", detail });
    await store.transition(running, "attempt-failed", `audit refused closeout: ${summary}`);
    await routeAndDeliver(options.repo, ledger, options.routing, options.interaction, now);
    return { status: "blocked", reason: "check-failure", detail, verdict: audit.verdict };
  }
  await store.recordAttempt({ ...attempt, endedAt: stamp(), outcome: "reported" });
  return closeVerifiedUnit(exec, { repo: options.repo, contract, workload, unitType, attempt: attemptNumber, report, routing: options.routing, interaction: options.interaction, now, verified: { unit: running, on: "verified" } });
}

/**
 * How a unit comes to be verified: an attempt that passed its audit (`verified`, from dispatched), or a re-audit of a
 * blocked unit that now passes (`re-verified`, from blocked). The pair is the caller's to state, with the record it
 * holds, so the trigger is checked against the status it is taken from.
 */
type Verified = { unit: UnitAt<"dispatched">; on: "verified" } | { unit: UnitAt<"blocked">; on: "re-verified" };

async function closeVerifiedUnit(exec: Exec, options: { repo: string; contract: WorkContract; workload: WorkloadDefinition; unitType: UnitType; attempt: number; report: ResultReport; routing: RoutingPolicy; interaction: InteractionPolicy; now: () => number; verified: Verified }): Promise<RunUnitOutcome> {
  const { contract, report, now, verified } = options;
  const store = new ExecutionStore(options.repo, now);
  const reported = verified.on === "verified" ? await store.transition(verified.unit, verified.on) : await store.transition(verified.unit, verified.on);
  const signals = await emitReportSignals(options.repo, contract, report, now);
  await routeAndDeliver(options.repo, new ObligationLedger(options.repo, now), options.routing, options.interaction, now);

  // The pre-merge trial (#48): the unit was verified at its own HEAD; the base after the merge is a different tree, and two
  // units that change disjoint files can break each other. The merge is tried first, the workload's checks run on the trial
  // commit, and only a tree that passed lands. A failing trial is a conflict for S3 — the shipped policy says repair — and the
  // base is exactly as it was.
  let preMerge: PreMergeOutcome | undefined;
  const finished = await finishUnit(exec, {
    repo: options.repo, unitId: contract.unitId, now,
    trial: async (trial) => { preMerge = await trialMerge(exec, { cwd: trial.cwd, sha: trial.sha, repo: options.repo, contract, unitType: options.unitType, attempt: options.attempt, now }); return { ok: preMerge.verdict !== "fail", reasons: preMerge.reasons }; },
  });
  if (!finished.result.merged) {
    const blocked = reintegrationRefused(finished, preMerge);
    const detail = blockedDetail(blocked);
    await store.transition(reported, "reintegration-refused", `reintegration: ${blocked.reason}${detail ? ` — ${detail}` : ""}`);
    return blocked;
  }
  await store.transition(reported, "reintegrated");
  // A closed unit is a reading for every open live horizon that names its type (#138): what the prediction was about has now happened once more.
  await resolvePredictions(exec, { repo: options.repo, unit: { unitId: contract.unitId, unitType: contract.unitType, status: "closed", workload: contract.workload.name }, workload: options.workload, contract, routing: options.routing, now });
  await routeAndDeliver(options.repo, new ObligationLedger(options.repo, now), options.routing, options.interaction, now);
  return { status: "closed", report, sha: finished.result.sha, signals, ...(preMerge ? { preMerge } : {}) };
}

/**
 * What a refused reintegration is to the loop, by what `finishUnit` returned. A textual conflict and a failing trial
 * are one reason to S3 (two units' work does not combine) and two payloads: the files that conflict, or the trial
 * the merged tree failed. S2's signal is the detail of both; `finishUnit` raises it for exactly these two.
 */
function reintegrationRefused(finished: FinishedUnit, trial: PreMergeOutcome | undefined): BlockedOutcome {
  const { result } = finished;
  if (result.merged) throw new Error("reintegrationRefused: the branch landed");
  switch (result.reason) {
    case "conflict":
      return { status: "blocked", reason: "conflict", via: "merge", detail: finished.signal?.observation ?? `conflicts in ${result.conflicts.join(", ")}; the merge was aborted and nothing was resolved`, conflicts: result.conflicts };
    case "trial-failed":
      return {
        status: "blocked", reason: "conflict", via: "trial", detail: finished.signal?.observation ?? `the merged tree fails its checks at ${result.sha.slice(0, 7)}: ${result.reasons.join("; ")}`,
        trial: trial ?? { verdict: "fail", sha: result.sha, reasons: result.reasons },
      };
    case "base-moved":
      return { status: "blocked", reason: "base-moved", detail: `the base moved from ${result.from.slice(0, 7)} to ${result.to.slice(0, 7)} during the trial; nothing landed` };
    case "dirty-base":
    case "wrong-branch":
      return { status: "blocked", reason: result.reason };
    default:
      return assertNever(result, "reintegration result");
  }
}

/** The definition an instance runs under: the manifest's root, or the lab's for a repository that was never initialized. */
async function definitionRootFor(repo: string): Promise<string> {
  return (await readManifest(repo))?.definition.root ?? LAB_ROOT;
}

export interface ResolvePredictionsOptions {
  repo: string;
  /** The unit that just closed or aborted, as the store records it. */
  unit: { unitId: string; unitType: string; status: "closed" | "aborted"; workload: string };
  /** The workload, when the caller has it loaded; otherwise it is loaded from the definition by the unit's record, for the metrics it declares. */
  workload?: WorkloadDefinition;
  /** The unit's contract, when the caller has it: its signature expectation is what `signatureDrift` observes. */
  contract?: WorkContract;
  routing: RoutingPolicy;
  now?: () => number;
}

/**
 * resolve — a unit's close or abort resolves every open live horizon that names its type (#138), one reading per
 * unit, with the graders the eval harness uses over the stores; a probe horizon resolves from the committed report it
 * names. Nothing here reads the unit's report, and nothing here changes an advice file: a disconfirmed live horizon is
 * a proposal to S5, routed under the routing policy, for a person to revert or re-decide. The step runs after the
 * status is written and never undoes it; a grader that fails is an inconclusive reading, not a failed close.
 */
export async function resolvePredictions(exec: Exec, options: ResolvePredictionsOptions): Promise<Resolved> {
  const now = options.now ?? Date.now;
  const { unitId, unitType, status } = options.unit;
  const definitionRoot = await definitionRootFor(options.repo);
  const workload = options.workload ?? (await loadWorkloadFor(options.unit.workload, definitionRoot).catch(() => undefined));
  const signature = options.contract?.expectedEvidence.find((e) => e.check?.kind === "export-signature");
  return resolveFromStores(options.repo, {
    unit: { unitId, unitType, status },
    measure: unitGrader(exec, { repo: options.repo, unitId, definitionRoot, ...(workload ? { workload } : {}), ...(signature ? { signature } : {}) }),
    reports: await committedReports(definitionRoot), routing: options.routing, now,
  });
}

export interface PreMergeOutcome {
  verdict: "pass" | "fail" | "inconclusive";
  /** The trial commit: what the evidence is bound to, and — when it landed — what the base carries. */
  sha: string;
  reasons: string[];
}

/**
 * The workload's `run_tests` and `run_checks` on the merged tree, in the trial worktree, before anything lands. The results
 * are evidence bound to the trial commit and to the unit that would land it, whatever the verdict: a refused merge is on the
 * record too. The branch-relative checks (identity-untouched, export-signature, glossary-lint, inherited-tests) have no
 * meaning on a merged tree and are not run.
 */
async function trialMerge(exec: Exec, options: { cwd: string; sha: string; repo: string; contract: WorkContract; unitType: UnitType; attempt: number; now: () => number }): Promise<PreMergeOutcome> {
  const checks = checkNames(options.unitType.checks).filter((c) => c === "run_tests" || c === "run_checks");
  if (!checks.length) return { verdict: "pass", sha: options.sha, reasons: [] };
  const conventions = await discoverConventions(options.cwd);
  const results = (await runHostChecks(exec, { cwd: options.cwd, checks, conventions })).map((r) => ({ ...r, check: `pre-merge:${r.check}` }));
  const records = bindEvidence(results, { unitId: options.contract.unitId, attempt: options.attempt, contract: { id: options.contract.id, version: options.contract.version }, expectations: [], revision: options.sha, environment: await evidenceEnvironment(options.cwd), now: options.now });
  const log = new AuditLog(options.repo);
  for (const record of records) await log.appendEvidence(record);
  const failing = results.filter((r) => r.verdict === "fail");
  const inconclusive = results.filter((r) => r.verdict === "inconclusive");
  const verdict = failing.length ? "fail" : inconclusive.length === results.length ? "inconclusive" : "pass";
  const reasons = [...failing, ...inconclusive].map((r) => `${r.check}: ${r.observation.split("\n").slice(0, 3).join("; ")}`);
  return { verdict, sha: options.sha, reasons };
}

export interface AuditOutcome {
  verdict: TechnicalVerdict;
  /** The records this audit produced (none when the worktree was dirty: nothing binds to a revision then). */
  records: EvidenceRecord[];
  revision: string;
}

/**
 * verify — S3*'s deterministic layer, run by the orchestrator. Runs the
 * checks the workload names for the unit type against the unit's worktree at
 * its committed revision, appends every result to the audit log as evidence
 * bound to that revision, and derives the technical verdict from all the
 * evidence the log holds that is fresh for it — plus human acceptances for
 * the criteria no check can observe. A dirty worktree is inconclusive by
 * construction: evidence about an uncommitted tree binds to nothing.
 *
 * A verdict other than pass is also an audit finding on the audit channel,
 * S3* → S3, so the read model shows it next to the unit.
 */
export async function auditUnit(exec: Exec, options: { repo: string; contract: WorkContract; unitType: UnitType; report: ResultReport; attempt: number; now?: () => number }): Promise<AuditOutcome> {
  const now = options.now ?? Date.now;
  const { contract, report, unitType } = options;
  const unitId = contract.unitId;
  const worktree = path.join(options.repo, WORKTREES_RELATIVE_DIR, unitId);
  const log = new AuditLog(options.repo);
  const clean = await isClean(exec, worktree);
  const revision = await headRevision(exec, worktree);
  let records: EvidenceRecord[] = [];
  if (clean) {
    // INV-001 in code: the protected prefixes — the harness-owned directories (identity and advice, from DEFINITION_WRITERS),
    // and whatever the project's conventions protect — are diffed against the base branch, so a change committed around
    // the write gate is a failing check, not a clean tree.
    const conventions = await discoverConventions(worktree);
    // The instance manifest (lesson 15) is where a person declared this project's layout; the conventions are what the host discovered.
    const manifest = await readManifest(options.repo);
    const protectedPaths = [...new Set([...HARNESS_OWNED_INSTANCE_DIRS, ...(manifest?.protectedPaths ?? []), ...conventions.protectedPaths])];
    const identity = await readIdentity(path.join(worktree, IDENTITY_RELATIVE_DIR));
    const results = await runHostChecks(exec, {
      cwd: worktree, checks: checkNames(unitType.checks), checkOptions: checkOptions(unitType.checks), fileRefs: report.evidence.filter((e) => e.class === "file").map((e) => e.ref),
      base: await currentBranch(exec, options.repo), protectedPaths, conventions, expectations: contract.expectedEvidence,
      forbidden: identity.forbidden, writablePaths: manifest?.writablePaths ?? [...conventions.sourceDirs.map((d) => `${d}/`), "test/"],
      ...(manifest?.testPaths ? { testPaths: manifest.testPaths } : {}),
    });
    records = bindEvidence(results, { unitId, attempt: options.attempt, contract: { id: contract.id, version: contract.version }, expectations: contract.expectedEvidence, revision, environment: await evidenceEnvironment(worktree), now });
    for (const record of records) await log.appendEvidence(record);
    // A check that passed at its declared severity and still saw something (#47): a finding at advisory, beside the evidence,
    // so the drift is on the record and routed as trace; nothing is refused for it, because the workload said so.
    for (const result of results) {
      if (!result.advisory) continue;
      const finding: AuditFinding = {
        id: randomUUID(), timestamp: new Date(now()).toISOString(), source: "S3*", kind: "audit-finding", channel: "audit", destination: "S3",
        severity: "advisory", subject: `unit ${unitId}: ${result.check} saw drift the workload made advisory`, unit: unitId,
        observation: result.advisory,
        evidence: [{ class: result.class, ref: result.check, observation: result.observation.split("\n")[0] ?? "", sourceRevision: revision }],
        suggestedAction: "nothing to repair: the workload declared this half advisory; the glossary's words are the ones to say next time",
      };
      await appendSignal(options.repo, finding);
    }
  }
  const held = await log.forUnit(unitId);
  let verdict = technicalVerdict({ contract, report, records: held.evidence, acceptances: held.acceptances, unitId, attempt: options.attempt, revision, now });
  if (!clean) verdict = { ...verdict, verdict: "inconclusive", reasons: [`the worktree has uncommitted changes: evidence cannot be bound to revision ${revision.slice(0, 7)}`, ...verdict.reasons] };
  await log.appendVerdict(verdict);
  if (verdict.verdict !== "pass") {
    const finding: AuditFinding = {
      id: verdict.id, timestamp: verdict.at, source: "S3*", kind: "audit-finding", channel: "audit", destination: "S3",
      severity: verdict.verdict === "fail" ? "blocking" : "advisory", subject: `unit ${unitId}: closeout refused (${verdict.verdict})`, unit: unitId,
      invariant: "INV-003", observation: verdict.reasons.join("; ") || summarizeVerdict(verdict),
      evidence: records.map((r) => ({ class: r.class, ref: r.check, observation: r.observation.split("\n")[0] ?? "", sourceRevision: revision })),
      suggestedAction: verdict.verdict === "fail" ? "repair: the checks fail at the committed revision" : "produce the missing evidence, or a human accepts the criteria no check can observe, then `regulator unit close`",
    };
    await appendSignal(options.repo, finding);
  }
  return { verdict, records, revision };
}

/**
 * close — re-audit a unit blocked at verification without spending an attempt,
 * and close it if the verdict is now pass. This is how a unit proceeds after a
 * human accepts a criterion no check can observe, or after evidence that was
 * missing for an environmental reason can be produced. The attempt history is
 * untouched: a re-audit is not an attempt.
 */
export async function closeUnit(exec: Exec, options: { repo: string; unitId: string; workload: WorkloadDefinition; routing: RoutingPolicy; interaction: InteractionPolicy; now?: () => number }): Promise<RunUnitOutcome> {
  const now = options.now ?? Date.now;
  const store = new ExecutionStore(options.repo, now);
  const ledger = new ObligationLedger(options.repo, now);
  const unit = await store.getUnit(options.unitId);
  if (!unit) throw new Error(`no unit "${options.unitId}"`);
  const problems: ContractProblem[] = await vetoProblems(ledger, options.unitId, unit.unitType, "close");
  const blocked = unit.status === "blocked" ? unit : undefined;
  if (!blocked) problems.push({ path: "status", message: `unit "${unit.unitId}" is ${unit.status}; only a blocked unit is re-audited` });
  const contract = await store.getContract(unit.unitId, unit.contract.version);
  const report = await store.getReport(unit.unitId, unit.contract.version, unit.attempts);
  const unitType = unitTypeOf(options.workload, unit.unitType);
  if (!contract) problems.push({ path: "contract", message: `contract ${unit.contract.id} v${unit.contract.version} is missing from the store` });
  if (!report) problems.push({ path: "report", message: `attempt ${unit.attempts} wrote no report; there is nothing to audit` });
  if (!unitType) problems.push({ path: "unitType", message: `"${unit.unitType}" is not a unit type of workload ${options.workload.name}` });
  if (problems.length || !contract || !report || !unitType || !blocked) return { status: "refused", problems };
  const audit = await auditUnit(exec, { repo: options.repo, contract, unitType, report, attempt: unit.attempts, now });
  if (audit.verdict.verdict !== "pass") {
    const detail = summarizeVerdict(audit.verdict);
    await store.transition(blocked, "re-audit-refused", `audit refused closeout: ${detail}`);
    await routeAndDeliver(options.repo, ledger, options.routing, options.interaction, now);
    return { status: "blocked", reason: "check-failure", detail, verdict: audit.verdict };
  }
  return closeVerifiedUnit(exec, { repo: options.repo, contract, workload: options.workload, unitType, attempt: Math.max(1, unit.attempts), report, routing: options.routing, interaction: options.interaction, now, verified: { unit: blocked, on: "re-verified" } });
}

const CONSEQUENCE_SEVERITY = { low: "info", medium: "advisory", high: "blocking" } as const;
const CONSEQUENCE_IMPACT = { low: "low", medium: "medium", high: "high" } as const;

/**
 * What the report says that planning did not allocate becomes regulatory
 * information for S3: every emergent decision, every deviation, and every
 * residual uncertainty. Since lesson 11 all of it is routed: the routing
 * policy decides what opens an obligation and what is noted as trace, so
 * nothing is left in the report alone.
 */
async function emitReportSignals(repo: string, contract: WorkContract, report: ResultReport, now: () => number): Promise<number> {
  const signals: Array<OperationalSignal | UncertaintySignal> = [];
  const base = { source: "S1" as const, channel: "signal" as const, destination: "S3" as const, unit: contract.unitId, timestamp: new Date(now()).toISOString() };
  for (const decision of report.emergentDecisions) {
    signals.push({
      ...base, kind: "operational-signal", id: randomUUID(), severity: CONSEQUENCE_SEVERITY[decision.consequenceIfWrong], subject: `${contract.id} v${contract.version}: emergent decision — ${decision.subject}`,
      observation: `${decision.subject}: ${decision.choiceOrQuestion} (not allocated by the contract; consequence if wrong: ${decision.consequenceIfWrong})`,
      evidence: report.evidence,
    });
  }
  for (const deviation of report.deviations) {
    signals.push({
      ...base, kind: "operational-signal", id: randomUUID(), severity: "blocking", subject: `${contract.id} v${contract.version}: ${deviation.kind} deviation${deviation.ref ? ` (${deviation.ref})` : ""}`,
      observation: deviation.description, evidence: report.evidence,
    });
  }
  for (const doubt of report.residualUncertainty) {
    signals.push({
      ...base, kind: "uncertainty-signal", id: randomUUID(), subject: `${contract.id} v${contract.version}: residual uncertainty — ${doubt.subject}`,
      decision: "left as reported", reason: doubt.reason, alternatives: [], consequence: `consequence if wrong: ${doubt.consequenceIfWrong}`,
      impact: CONSEQUENCE_IMPACT[doubt.consequenceIfWrong], evidence: report.evidence,
    });
  }
  for (const signal of signals) await appendSignal(repo, signal);
  return signals.length;
}

/**
 * route — S3 decides what a blocked unit gets. Classifies the failure from
 * the records, applies the versioned recovery policy, records the decision
 * immutably, and *applies* only what the loop can apply on its own:
 *
 *   abort      release the lease, remove the worktree; the unit is aborted
 *   escalate   an algedonic signal to S5 with the evidence; the unit stays blocked
 *   others     recorded; retry/repair are applied by `driveUnit`, replan/
 *              remediate/clarify/pause wait for a decision from outside the loop
 *
 * Then the decision dispositions what S3 was routed for the unit (lesson 11):
 * retry, repair and abort resolve its open S3 obligations; a waiting action
 * opens the obligation the unit now waits on, for the consumer the routing
 * policy names, and escalates the S3 ones to it.
 */
export async function routeUnit(exec: Exec, options: { repo: string; unitId: string; policy: PolicyDefinition; recovery: RecoveryPolicy; routing: RoutingPolicy; interaction: InteractionPolicy; now?: () => number }): Promise<RecoveryDecision | undefined> {
  const now = options.now ?? Date.now;
  const store = new ExecutionStore(options.repo, now);
  const ledger = new ObligationLedger(options.repo, now);
  const unit = await store.getUnit(options.unitId);
  if (!unit) throw new Error(`no unit "${options.unitId}"`);
  await routeAndDeliver(options.repo, ledger, options.routing, options.interaction, now);
  // A unit paused on a question is not a failure to route: it waits for a person, and the recovery policy has nothing to say until one
  // answers — unless the interaction policy declares a wait ceiling and the oldest open question has passed it (#52). Then the wait is a
  // `timeout` for the recovery policy, the lease is released so the worktree is not held by a unit going nowhere, and the question stays
  // open with the veto it carries: nothing here answers on anyone's behalf. Each routing past the ceiling is one more occurrence.
  const questions = (await ledger.open(options.unitId)).filter((o) => o.concern === "interaction" && o.blocks);
  let pastCeiling: { cause: FailureCause; evidence: string[] } | undefined;
  if (questions.length) {
    const ceiling = options.interaction.waitCeilingMs;
    const waitedMs = now() - Math.min(...questions.map((q) => Date.parse(q.openedAt)));
    if (ceiling === undefined || waitedMs < ceiling) return undefined;
    pastCeiling = { cause: "timeout", evidence: [`paused ${Math.round(waitedMs / 60_000)} min on ${questions.map((q) => `${q.subject} (obligation ${q.id.slice(0, 8)})`).join("; ")}; the interaction policy's wait ceiling is ${Math.round(ceiling / 60_000)} min`] };
  }
  const decision = await routeBlockedUnit(store, {
    policy: options.recovery, unitId: options.unitId, attemptCeiling: ceilingFor(options.policy, unit.unitType).attempts,
    signals: await readSignals(options.repo), now, ...(pastCeiling ? { cause: pastCeiling } : {}),
  });
  if (decision && pastCeiling) {
    const released = await leaseStoreFor(options.repo, now).release(options.unitId);
    for (const q of questions) await ledger.acknowledge(q.id, "S3", `${pastCeiling.evidence[0]}: routed under timeout → ${decision.action} (occurrence ${decision.occurrence}); lease ${released ? "released" : "was not held"}; the question stays open`);
  }
  if (!decision) return undefined;
  // The router decides only for a blocked unit (`routeBlockedUnit` returns nothing otherwise), and nothing since the read above writes
  // the unit: the record held here is the blocked one the decision is about, which is what the two triggers below are declared from.
  if (unit.status !== "blocked") throw new Error(`unit "${options.unitId}" was routed (${decision.cause} → ${decision.action}) and is ${unit.status}: the router decides for blocked units only`);
  const cites: string[] = [];
  if (decision.action === "abort") {
    await abandonUnit(exec, { repo: options.repo, unitId: options.unitId, now });
    // An aborted unit's record carries no reason (#161): why is this decision, in decisions.ndjson, with the policy version that made it.
    await store.transition(unit, "abort");
    // An aborted unit is a reading too (#138): a prediction about the next N units is about the ones that failed as much as the ones that closed.
    await resolvePredictions(exec, { repo: options.repo, unit: { unitId: options.unitId, unitType: unit.unitType, status: "aborted", workload: unit.workload.name }, routing: options.routing, now });
  } else if (decision.action === "escalate") {
    const signal: AlgedonicSignal = {
      id: decision.id, timestamp: decision.decidedAt, source: "S3", kind: "algedonic-signal", channel: "algedonic", destination: "S5",
      severity: "blocking", subject: `unit ${options.unitId}: recovery policy exhausted`, unit: options.unitId,
      observation: `${decision.rationale}. Evidence: ${decision.evidence.join("; ") || "none recorded"}`,
      evidence: [{ class: "file", ref: `.regulator/units/${options.unitId}/decisions.ndjson` }],
      requiresHumanAttention: true,
    };
    await appendSignal(options.repo, signal);
    cites.push(signal.id);
    await store.transition(unit, "routed-waiting", `escalated to S5: ${decision.cause} (${decision.policy.name} v${decision.policy.version})`);
  } else if (!ATTEMPT_ACTIONS.has(decision.action)) {
    await store.transition(unit, "routed-waiting", `awaiting ${decision.action}: ${decision.cause} (${decision.policy.name} v${decision.policy.version})`);
  }
  await dispositionByDecision(ledger, decision, options.routing, { cites });
  await deliverPending(options.repo, { policy: options.interaction, now });
  return decision;
}

export interface DriveUnitOptions extends Omit<RunUnitOptions, "hint"> {
  recovery: RecoveryPolicy;
}

export type DriveUnitOutcome = {
  final: RunUnitOutcome;
  decisions: RecoveryDecision[];
};

/**
 * The autoloop: run, and while the router says retry or repair, run again
 * with its hint. Stops at the first decision the loop cannot apply itself,
 * or when the unit closes or is refused.
 */
export async function driveUnit(exec: Exec, options: DriveUnitOptions): Promise<DriveUnitOutcome> {
  const decisions: RecoveryDecision[] = [];
  let hint: string | undefined;
  for (;;) {
    const outcome = await runUnit(exec, { ...options, ...(hint === undefined ? {} : { hint }) });
    if (outcome.status !== "blocked") return { final: outcome, decisions };
    const decision = await routeUnit(exec, { repo: options.repo, unitId: options.contract.unitId, policy: options.policy, recovery: options.recovery, routing: options.routing, interaction: options.interaction, ...(options.now ? { now: options.now } : {}) });
    if (!decision) return { final: outcome, decisions };
    decisions.push(decision);
    if (!ATTEMPT_ACTIONS.has(decision.action)) return { final: outcome, decisions };
    hint = decision.hint;
  }
}
