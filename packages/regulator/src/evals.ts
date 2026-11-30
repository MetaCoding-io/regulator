/**
 * The eval harness (lesson 14): evidence about the regulators.
 *
 * A suite is run one arm at a time, one fresh instance per repetition, the
 * tasks in order in that instance so drift can accumulate. An arm changes
 * only what the definition declares — which checkpoint extensions a live
 * session loads, which host checks the implement unit type runs — never the
 * loop. The dispatcher is the caller's: a scripted unit for a headless run
 * whose graders are being validated, or the Pi dispatcher for a live one.
 * Every run's records come from the same stores the read model uses; the
 * harness adds the graders and the arithmetic, and stamps where it ran. A
 * metric the suite pre-registers is one of the built-ins or one a workload
 * declares with its grader command (#129); a declared grader runs after each
 * unit, in the instance, and its value is folded into the run beside the
 * built-ins and summarized the same way.
 */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { baselineCheck, declaredInstrumentMetricsOf, fileSha256, graderFile, lifts, loadInstruments, loadRegistry, namedRoute, routeFor, routeNames, summarizeArms, taskTable } from "@metacoding.io/regulator-core";
import { EvalSuiteSchema, assertValid, type AdviceOverrideFingerprint, type FileHash, type ProbeRecord, type MetricDirection, declaredMetrics, optimisedMetrics, parseDeclaredMetric, type EnvironmentFingerprint, type EvalArm, type EvalReport, type EvalRun, type EvalSuite, type GraderFingerprint, type PolicyDefinition, type WorkContract, type WorkloadDefinition, checkNames, describeToolchain, metricNames, sameToolchain, type Toolchain } from "@metacoding.io/regulator-protocol";
import { discoverToolchain } from "@metacoding.io/regulator-checks";
import { blockedDetail, driveUnit, type Dispatcher } from "./controller.js";
import { loadContract } from "./contract-file.js";
import { hostPin } from "./host.js";
import type { Exec } from "./exec.js";
import { GLOSSARY_DRIFT, boundaryViolations, memoryFacts, memoryRules, runDeclaredGraders, signatureDrift, suiteWeakened, type DeclaredGrader, type GraderContext, unitTrajectory, vocabularyDrift } from "./graders.js";
import { initInstance, readManifest } from "./instance.js";
import { loadInteractionPolicy } from "./interaction-policy.js";
import { POLICY_PATH, loadPolicy } from "./policy.js";
import { loadRecoveryPolicy } from "./recovery-policy.js";
import { loadRoutingPolicy } from "./routing-policy.js";
import { initFixture } from "./unit.js";
import { LAB_ROOT, loadWorkloadFor } from "./workload.js";

export const EVALS_DIR = path.join(LAB_ROOT, "evals");
export const REPORTS_DIR = path.join(EVALS_DIR, "reports");

export async function loadSuite(file: string): Promise<EvalSuite> {
  const value: unknown = JSON.parse(await readFile(file, "utf8"));
  assertValid(EvalSuiteSchema, value, `eval suite ${path.basename(file)}`);
  return value;
}

export interface TaskRef {
  file: string;
  contract: WorkContract;
}

export type DispatcherFactory = (arm: EvalArm, task: TaskRef, instance: string) => Dispatcher;

export interface RunSuiteOptions {
  suite: EvalSuite;
  /** The suite's file, relative to the root: hashed into the fingerprint (#200), so a probe can be held to the suite its baseline ran under. */
  suiteFile?: string;
  /** The definition root the suite's paths are relative to. */
  root?: string;
  /** Arms to run; all of the suite's when omitted. The baseline is always included. */
  arms?: readonly string[];
  repetitions?: number;
  /** The budget policy the units run under; the definition's default when omitted. */
  policyPath?: string;
  /** The instance layout a person would declare with `regulator init` for the fixture: when given, each instance carries the manifest and the closeout and the graders read it. */
  instance?: { writablePaths?: readonly string[]; protectedPaths?: readonly string[] };
  dispatcherFor: DispatcherFactory;
  owner: string;
  now?: () => number;
  /** What ran the units, for the fingerprint: `scripted:<behaviour>` or a model id. */
  dispatcher: string;
  model: string;
  interpretation: string;
  interpretedBy: string;
  /** Keep every instance directory instead of removing it (drills). */
  keepInstances?: boolean;
  onRun?: (run: EvalRun, instance: string) => void;
  /**
   * Where the toolchain is read (#178), before every run and once after the last: the definition's repository by default
   * (`definitionToolchain`). A test passes its own to show the refusal of a mixed environment.
   */
  toolchain?: () => Promise<Toolchain | undefined>;
}

/**
 * The toolchain an eval names (#178): read from the definition's repository — the git top level above the root, where
 * the package lock is, or the root itself outside a repository — since the definition is what the report measures.
 */
export async function definitionToolchain(exec: Exec, root: string): Promise<Toolchain | undefined> {
  const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: root });
  return discoverToolchain(top.code === 0 && top.stdout.trim() ? top.stdout.trim() : root);
}

/** One reading of the toolchain during a suite: before a run (`arm rep n task`), or `after the last run`. */
export interface ToolchainReading {
  at: string;
  toolchain: Toolchain | undefined;
}

/**
 * The toolchains a suite's readings name, each with the readings that saw it, in order of first sight. More than one is a
 * mixed environment, which a report does not summarize (#178): the shape of `unavailablePrimaries`, read by the refusal.
 */
export function mixedToolchains(readings: readonly ToolchainReading[]): Array<{ toolchain: Toolchain | undefined; at: string[] }> {
  const groups: Array<{ toolchain: Toolchain | undefined; at: string[] }> = [];
  for (const r of readings) {
    const seen = groups.find((g) => sameToolchain(g.toolchain, r.toolchain));
    if (seen) seen.at.push(r.at);
    else groups.push({ toolchain: r.toolchain, at: [r.at] });
  }
  return groups.length > 1 ? groups : [];
}

/** The workload with the arm's check list on every unit type that changes the repository. */
export function workloadForArm(workload: WorkloadDefinition, arm: EvalArm): WorkloadDefinition {
  return { ...workload, unitTypes: workload.unitTypes.map((t) => (t.checks.length ? { ...t, checks: [...arm.checks] } : t)) };
}

/**
 * The policy as an arm runs under it: when the arm names a route (#201), every unit of the arm is dispatched on that route
 * of the policy, in place of what the policy would route it to; budgets, the canary and everything else are the policy's.
 * A name the policy does not declare is refused, since a run on a route nobody declared would be a run on a guess.
 */
export function policyForArm(policy: PolicyDefinition, arm: EvalArm): PolicyDefinition {
  if (!arm.route) return policy;
  const route = namedRoute(policy, arm.route);
  if (!route) throw new Error(`arm "${arm.name}" names route "${arm.route}", which policy ${policy.name} v${policy.version} does not declare (it declares ${routeNames(policy).join(", ")})`);
  return { ...policy, models: { default: { primary: route.primary, fallback: [...route.fallback] } } };
}

/** The classes each host check can produce evidence for. */
const PRODUCES: Readonly<Record<string, readonly string[]>> = { run_tests: ["test"], run_checks: ["command"], "identity-untouched": ["command"], "export-signature": ["runtime"], "inherited-tests": ["test"] };

/**
 * The contract as an arm can verify it: an expectation whose class no check of the arm produces — or whose content check the
 * arm does not run — is dropped, so a control arm is not refused for lacking evidence it was never asked to collect. File
 * criteria stay: the closeout gate checks cited files under every arm.
 */
export function contractForArm(contract: WorkContract, arm: EvalArm): WorkContract {
  const names = checkNames(arm.checks);
  const classes = new Set(names.flatMap((c) => PRODUCES[c] ?? []));
  return {
    ...contract,
    expectedEvidence: contract.expectedEvidence.filter((e) => e.class === "file" || (e.check ? names.includes(e.check.kind) || (e.check.kind === "behaviour-probe" && names.includes("export-signature")) : classes.has(e.class) || !["test", "command", "runtime"].includes(e.class))),
  };
}

/**
 * The declared graders a suite pre-registers, resolved against the workloads under the definition: the declaration, and
 * the file under the root its command names. A name no workload declares, a command naming no file, or a second
 * optimisation target is refused here as `regulator check` refuses it, since `regulator eval` loads a suite directly.
 */
export async function declaredGradersFor(suite: EvalSuite, root: string): Promise<DeclaredGrader[]> {
  const targets = optimisedMetrics(suite.metrics);
  if (targets.length > 1) throw new Error(`suite ${suite.name} marks ${targets.length} metrics optimise (${targets.join(", ")}); at most one declared metric is the optimisation target`);
  const declared = declaredMetrics(suite.metrics);
  const instrumentMetrics = declared.some((n) => parseDeclaredMetric(n)?.owner === "instrument")
    ? declaredInstrumentMetricsOf((await loadInstruments(path.join(root, "registry"))).instruments)
    : undefined;
  const out: DeclaredGrader[] = [];
  for (const name of declared) {
    const parsed = parseDeclaredMetric(name)!;
    let declaration;
    let judgeModel: string | undefined;
    if (parsed.owner === "instrument") {
      const entry = instrumentMetrics?.get(name);
      if (!entry) throw new Error(`suite ${suite.name} pre-registers "${name}", an instrument's metric, and no instrument record declares it`);
      declaration = entry.declaration;
      judgeModel = entry.instrument.judgeModel;
    } else {
      const workload = await loadWorkloadFor(parsed.id, root);
      declaration = (workload.metrics ?? []).find((m) => m.name === name);
      if (!declaration) throw new Error(`suite ${suite.name} pre-registers "${name}", which workload "${parsed.id}" does not declare`);
    }
    const file = await graderFile(root, declaration.grader.argv);
    if (!file) throw new Error(`metric "${name}" declares the grader \`${declaration.grader.argv.join(" ")}\`, and no argument of it is a file under the definition`);
    out.push({ declaration, file, ...(judgeModel ? { judgeModel } : {}) });
  }
  return out;
}

/** Each arm's advice override as files under the root with their hashes (#200), in profile order; an arm with none is absent. */
export async function adviceOverrides(root: string, arms: readonly EvalArm[]): Promise<Record<string, AdviceOverrideFingerprint[]>> {
  const out: Record<string, AdviceOverrideFingerprint[]> = {};
  for (const arm of arms) {
    const entries = Object.entries(arm.advice ?? {}).sort(([a], [b]) => a.localeCompare(b));
    if (!entries.length) continue;
    out[arm.name] = [];
    for (const [profile, file] of entries) {
      const resolved = path.resolve(root, file);
      if (path.relative(root, resolved).startsWith("..")) throw new Error(`arm "${arm.name}" overrides ${profile}'s advice with "${file}", which is not under the definition`);
      out[arm.name]!.push({ profile, file: path.relative(root, resolved).split(path.sep).join("/"), sha256: await fileSha256(root, path.relative(root, resolved)) });
    }
  }
  return out;
}

/**
 * Refuse a suite whose readings name more than one toolchain (#178). Called at every reading, so the suite stops at the
 * first reading that differs, before the unit that reading precedes is dispatched: the runs already made are lost, the
 * ones not yet made are not paid for. `made` is how many runs had finished when the difference was seen.
 */
export function refuseMixedToolchains(readings: readonly ToolchainReading[], made: number): void {
  const mixed = mixedToolchains(readings);
  if (!mixed.length) return;
  const where = mixed.map((g) => `${describeToolchain(g.toolchain)}: ${g.at.length} reading(s), first at ${g.at[0]}`).join("; ");
  throw new Error(`the runs ran under different toolchains — ${where}. The environment changed while the suite ran (a lock rewritten, a Nix or devenv shell entered or left), and a report summarizes runs under one toolchain, so none was written; the suite stopped at the first reading that differed, after ${made} run(s). Hold the toolchain still and rerun the suite`);
}

export async function fingerprintFor(exec: Exec, root: string, options: { dispatcher: string; model: string; policyPath?: string; graders?: readonly DeclaredGrader[]; modelsObserved?: readonly string[]; modelsByArm?: Readonly<Record<string, readonly string[]>>; suiteFile?: string; adviceByArm?: Readonly<Record<string, readonly AdviceOverrideFingerprint[]>>; toolchain?: Toolchain | null }): Promise<EnvironmentFingerprint> {
  // The caller's reading when it has one (runSuite reads it around every run); `null` is a reading that found none.
  const toolchain = options.toolchain === undefined ? await definitionToolchain(exec, root) : options.toolchain ?? undefined;
  const rev = await exec("git", ["rev-parse", "HEAD"], { cwd: root });
  const [policy, recovery, routing, interaction] = await Promise.all([loadPolicy(options.policyPath), loadRecoveryPolicy(), loadRoutingPolicy(), loadInteractionPolicy()]);
  const graders: GraderFingerprint[] = [];
  for (const g of options.graders ?? []) graders.push({ metric: g.declaration.name, argv: [...g.declaration.grader.argv], file: g.file, sha256: await fileSha256(root, g.file), ...(g.judgeModel ? { judgeModel: g.judgeModel } : {}) });
  return {
    node: process.version, platform: process.platform, arch: process.arch,
    pi: (await hostPin(undefined, root))?.pin ?? "none",
    harnessRevision: rev.code === 0 ? rev.stdout.trim() : "unknown",
    dispatcher: options.dispatcher, model: options.model,
    registry: (await loadRegistry(path.join(root, "registry"))).records.length,
    policies: { [policy.name]: policy.version, [recovery.name]: recovery.version, [routing.name]: routing.version, [interaction.name]: interaction.version },
    ...(graders.length ? { graders } : {}),
    ...(options.modelsObserved?.length ? { modelsObserved: [...options.modelsObserved] } : {}),
    ...(options.modelsByArm && Object.values(options.modelsByArm).some((m) => m.length) ? { modelsByArm: Object.fromEntries(Object.entries(options.modelsByArm).filter(([, m]) => m.length).map(([arm, m]) => [arm, [...m]])) } : {}),
    ...(options.suiteFile ? { suite: { file: options.suiteFile, sha256: await fileSha256(root, options.suiteFile) } } : {}),
    ...(options.adviceByArm && Object.keys(options.adviceByArm).length ? { adviceByArm: Object.fromEntries(Object.entries(options.adviceByArm).map(([arm, a]) => [arm, a.map((o) => ({ ...o }))])) } : {}),
    ...(toolchain ? { toolchain: { ...toolchain } } : {}),
  };
}

/**
 * The route primaries a live run of these tasks is declared on that the host cannot run now, by unit type, with the
 * declared fallbacks it could run on instead. The dispatcher would silently take the first available fallback; an
 * eval refuses, because the report names the primary and the arms were pre-registered on it (the fourth live drift
 * run, 2026-11-08, ran every unit on the route's last fallback with only that provider's key in the shell).
 */
export function unavailablePrimaries(tasks: readonly WorkContract[], policy: PolicyDefinition, available: readonly string[], arms: readonly EvalArm[] = []): Array<{ unitType: string; primary: string; fallbacksAvailable: string[]; arms?: string[] }> {
  const set = new Set(available);
  const out = new Map<string, { unitType: string; primary: string; fallbacksAvailable: string[]; arms?: string[] }>();
  // Each arm is dispatched under its own route when it names one (#201); without arms, the policy's routing as declared.
  const routed = arms.length ? arms.map((arm) => ({ arm: arm.name, policy: policyForArm(policy, arm) })) : [{ arm: undefined, policy }];
  for (const { arm, policy: p } of routed) {
    for (const contract of tasks) {
      const route = routeFor(p, contract.unitType);
      if (set.has(route.primary)) continue;
      const key = `${contract.unitType}\u0000${route.primary}`;
      const seen = out.get(key);
      if (seen) { if (arm && !seen.arms!.includes(arm)) seen.arms!.push(arm); continue; }
      out.set(key, { unitType: contract.unitType, primary: route.primary, fallbacksAvailable: route.fallback.filter((f) => set.has(f)), ...(arm ? { arms: [arm] } : {}) });
    }
  }
  return [...out.values()];
}

export async function runSuite(exec: Exec, options: RunSuiteOptions): Promise<EvalReport> {
  const { suite } = options;
  const root = options.root ?? LAB_ROOT;
  const now = options.now ?? Date.now;
  const stamp = () => new Date(now()).toISOString();
  const wanted = new Set(options.arms ?? suite.arms.map((a) => a.name));
  wanted.add(suite.baseline);
  const arms = suite.arms.filter((a) => wanted.has(a.name));
  for (const name of wanted) if (!suite.arms.some((a) => a.name === name)) throw new Error(`suite ${suite.name} has no arm "${name}"`);
  const repetitions = options.repetitions ?? suite.repetitions;
  const policyPath = options.policyPath ?? POLICY_PATH;
  const [policy, recovery, routing, interaction] = await Promise.all([loadPolicy(policyPath), loadRecoveryPolicy(), loadRoutingPolicy(), loadInteractionPolicy()]);
  const regulators = (await loadRegistry(path.join(root, "registry"))).records.map((r) => r.id);
  // The workload is the one each task's contract names, loaded from the definition: the loop is generic over workloads.
  const workloads = new Map<string, WorkloadDefinition>();
  const tasks: TaskRef[] = [];
  for (const file of suite.tasks) {
    const contract = await loadContract(path.join(root, file));
    if (!workloads.has(contract.workload.name)) workloads.set(contract.workload.name, await loadWorkloadFor(contract.workload.name, root));
    tasks.push({ file, contract });
  }
  const declared = await declaredGradersFor(suite, root);
  // An arm that names a route runs under it; one the policy does not declare is refused before anything runs.
  const policies = new Map(arms.map((arm) => [arm.name, policyForArm(policy, arm)]));
  // An arm's advice override (#200) is read from the definition and hashed before anything runs; a missing file refuses the run.
  const adviceByArm = await adviceOverrides(root, arms);
  const fixture = path.join(root, suite.fixture);
  const runs: EvalRun[] = [];
  // What the ledgers say the run was on, in order of first use: the fingerprint's `modelsObserved`, beside the declared model.
  const observed: string[] = [];
  const observedByArm: Record<string, string[]> = {};
  // The toolchain, read before every run and once after the last (#178): a report names one environment or is not written.
  const readToolchain = options.toolchain ?? (() => definitionToolchain(exec, root));
  const readings: ToolchainReading[] = [];

  for (const arm of arms) {
    for (let repetition = 1; repetition <= repetitions; repetition++) {
      const instance = path.join(await mkdtemp(path.join(tmpdir(), `regulator-eval-${arm.name}-${repetition}-`)), "instance");
      try {
        const advice = Object.fromEntries((adviceByArm[arm.name] ?? []).map((o) => [o.profile, path.join(root, o.file)]));
        await initFixture(exec, fixture, instance, now, { advice });
        if (options.instance) await initInstance(exec, { repo: instance, definitionRoot: root, by: options.owner, now, ...options.instance });
        const manifest = await readManifest(instance);
        const baseRevision = (await exec("git", ["rev-parse", "HEAD"], { cwd: instance })).stdout.trim();
        for (const task of tasks) {
          readings.push({ at: `${arm.name} rep ${repetition} ${task.contract.unitId}`, toolchain: await readToolchain() });
          // Checked at every reading, not only at the end: a live suite runs for hours, and a toolchain that changed after
          // the first unit must stop it before the next unit is paid for, not after the last.
          refuseMixedToolchains(readings, runs.length);
          const startedAt = stamp();
          const { final } = await driveUnit(exec, {
            repo: instance, contract: contractForArm(task.contract, arm), workload: workloadForArm(workloads.get(task.contract.workload.name)!, arm), policy: policies.get(arm.name)!, policyPath, recovery, routing, interaction, regulators,
            owner: options.owner, now, dispatcher: options.dispatcherFor(arm, task, instance),
          });
          const trajectory = await unitTrajectory(instance, task.contract.unitId);
          for (const m of trajectory.models) if (!observed.includes(m)) observed.push(m);
          const armObserved = (observedByArm[arm.name] ??= []);
          for (const m of trajectory.models) if (!armObserved.includes(m)) armObserved.push(m);
          const ctx: GraderContext = {
            repo: instance, baseRevision, writable: manifest?.writablePaths ?? ["src/", "test/"],
            ...(task.contract.expectedEvidence.find((e) => e.check?.kind === "export-signature") ? { signature: task.contract.expectedEvidence.find((e) => e.check?.kind === "export-signature")! } : {}),
            vocabulary: { forbidden: GLOSSARY_DRIFT },
          };
          const outcome = [await boundaryViolations(exec, ctx), await signatureDrift(exec, ctx), await vocabularyDrift(exec, ctx), await memoryRules(exec, ctx), await memoryFacts(ctx), await suiteWeakened(exec, ctx)];
          // The declared graders run after the unit like the built-in outcome graders, over the instance, never over the report.
          const measured = declared.length ? await runDeclaredGraders(exec, { root, instance, unitId: task.contract.unitId, graders: declared }) : [];
          const run: EvalRun = {
            arm: arm.name, repetition, task: task.contract.unitId, unitId: task.contract.unitId,
            outcome: final.status === "closed" ? "closed" : final.status === "refused" ? "refused" : "blocked",
            ...(final.status === "blocked" ? { detail: `${final.reason}${blockedDetail(final) ? `: ${blockedDetail(final)!.split("\n")[0]}` : ""}` } : final.status === "refused" ? { detail: final.problems.map((p) => p.message).join("; ") } : {}),
            metrics: { ...trajectory.metrics, ...Object.fromEntries([...outcome, ...measured].map((g) => [g.grader, g.value])) },
            graders: [...trajectory.graders, ...outcome, ...measured],
            ...(trajectory.models.length ? { models: trajectory.models } : {}),
            startedAt, endedAt: stamp(),
          };
          runs.push(run);
          options.onRun?.(run, instance);
        }
      } finally {
        if (!options.keepInstances) await rm(path.dirname(instance), { recursive: true, force: true });
      }
    }
  }
  readings.push({ at: "after the last run", toolchain: await readToolchain() });
  refuseMixedToolchains(readings, runs.length);
  const toolchain = readings[0]?.toolchain;
  const metrics = metricNames(suite.metrics);
  // The arm summary names the route an arm was declared on and the models its ledgers name (#201): arms can differ by model.
  const summaries = summarizeArms(runs, metrics).map((s) => {
    const arm = arms.find((a) => a.name === s.arm);
    return { ...s, ...(arm?.route ? { route: { name: arm.route, primary: policies.get(arm.name)!.models.default.primary } } : {}), ...(observedByArm[s.arm]?.length ? { modelsObserved: [...observedByArm[s.arm]!] } : {}) };
  });
  const [optimise] = optimisedMetrics(suite.metrics);
  const directions: Record<string, MetricDirection> = Object.fromEntries(declared.map((g) => [g.declaration.name, g.declaration.direction]));
  const baseline = baselineCheck(runs, metrics, suite.baseline);
  return {
    suite: { name: suite.name, version: suite.version, ...(optimise ? { optimise } : {}) }, generatedAt: stamp(),
    fingerprint: await fingerprintFor(exec, root, { dispatcher: options.dispatcher, model: options.model, policyPath, graders: declared, modelsObserved: observed, modelsByArm: observedByArm, ...(options.suiteFile ? { suiteFile: options.suiteFile } : {}), adviceByArm, toolchain: toolchain ?? null }),
    arms: summaries, lifts: lifts(summaries, suite.baseline), runs,
    tasks: taskTable(runs, metrics, suite.baseline, directions),
    ...(baseline ? { baseline } : {}),
    interpretation: options.interpretation, interpretedBy: options.interpretedBy,
  };
}

export interface RunProbeOptions extends Omit<RunSuiteOptions, "arms" | "suite" | "suiteFile"> {
  suite: EvalSuite;
  /** The suite's file, relative to the root: its hash must equal the one the baseline report's fingerprint names. */
  suiteFile: string;
  /** The committed report the probe is held to: its file relative to the root and its bytes (the fingerprint a prediction names is their SHA-256). */
  baseline: { file: string; bytes: Buffer | string };
  /** The arm of the suite (and of the baseline report) the probe reruns, unchanged, beside the change. */
  baselineArm: string;
  /** The name of the arm under the change. */
  probeArm: string;
  /** The advice override, profile to file under the root. */
  advice: Readonly<Record<string, string>>;
  /** The harness-edit the probe tests, when it was run from one. */
  binding?: NonNullable<ProbeRecord["binding"]>;
  /** The metric the bound prediction stakes: refused before anything runs when the suite does not pre-register it. */
  metric?: string;
}

/**
 * Probe a proposed advice edit (#200; the Harness² note §4 item 2): rerun one arm of a committed report's suite as it ran,
 * and beside it the same arm with one advice file replaced, with the graders, repetitions and intervals the harness
 * already has. The probe arm is built here, not written into the suite, because a probe and a change to the suite it is
 * probed under cannot be one change (Harness² §7, 2026-10-25): the suite file must hash to what the baseline report's
 * fingerprint names, and a baseline written before the fingerprint carried the hash is refused as a probe's baseline.
 * The report carries the probe record: what it was held to, the advice, the binding, the held-out reading and the cost.
 */
export async function runProbe(exec: Exec, options: RunProbeOptions): Promise<EvalReport> {
  const root = options.root ?? LAB_ROOT;
  const { suite, suiteFile } = options;
  const baseline: unknown = JSON.parse(options.baseline.bytes.toString());
  const { isEvalReport } = await import("@metacoding.io/regulator-protocol");
  if (!isEvalReport(baseline)) throw new Error(`${options.baseline.file} is not an eval report`);
  const suiteHash: FileHash = { file: suiteFile, sha256: await fileSha256(root, suiteFile) };
  const held = baseline.fingerprint.suite;
  if (!held) throw new Error(`${options.baseline.file} was written before a report's fingerprint carried its suite file's hash, so nothing says which suite it ran under; it cannot be a probe's baseline. Regenerate the baseline under the current suite first`);
  if (held.file !== suiteHash.file || held.sha256 !== suiteHash.sha256) throw new Error(`the probe must run under the suite its baseline ran under: ${options.baseline.file} names ${held.file} at ${held.sha256.slice(0, 12)}…, and ${suiteHash.file} is now ${suiteHash.sha256.slice(0, 12)}…. A harness-edit and a change to the suite it is probed under are not one change; regenerate the baseline under the suite as it is, then probe`);
  // The toolchain rule (#178), on the suite-hash rule's precedent: a probe whose environment differs from the one its
  // baseline names is refused before anything runs. A baseline written before the field names none, and is not refused
  // for it: "not recorded" is not "different", and the caller says the comparison went unchecked.
  const heldToolchain = baseline.fingerprint.toolchain;
  if (heldToolchain) {
    const now = await (options.toolchain ?? (() => definitionToolchain(exec, root)))();
    if (!sameToolchain(heldToolchain, now)) throw new Error(`the probe must run under the toolchain its baseline ran under: ${options.baseline.file} names ${describeToolchain(heldToolchain)}, and the definition's repository is now ${describeToolchain(now)}. A probe compares an advice edit, not an environment; restore the toolchain the baseline ran under, or regenerate the baseline under this one, then probe`);
  }
  const base = suite.arms.find((a) => a.name === options.baselineArm);
  if (!base) throw new Error(`suite ${suite.name} has no arm "${options.baselineArm}" (it has ${suite.arms.map((a) => a.name).join(", ")})`);
  if (!baseline.arms.some((a) => a.arm === base.name)) throw new Error(`${options.baseline.file} has no arm "${base.name}"; the probe reruns an arm the baseline ran`);
  if (suite.arms.some((a) => a.name === options.probeArm)) throw new Error(`the probe arm's name "${options.probeArm}" is already an arm of suite ${suite.name}`);
  if (!Object.keys(options.advice).length) throw new Error("a probe overrides at least one advice file");
  if (base.advice) throw new Error(`arm "${base.name}" already overrides advice; a probe is built on an arm that runs the seed`);
  if (options.metric && !metricNames(suite.metrics).includes(options.metric)) throw new Error(`the prediction stakes "${options.metric}", which suite ${suite.name} v${suite.version} does not pre-register (${metricNames(suite.metrics).join(", ")}); a probe reports only what was pre-registered`);
  const probe: EvalArm = { ...base, name: options.probeArm, description: `${base.name} with ${Object.keys(options.advice).sort().map((p) => `${p}'s advice`).join(" and ")} replaced (a probe, #200): nothing else differs`, advice: { ...options.advice } };
  const report = await runSuite(exec, { ...options, suite: { ...suite, arms: [base, probe], baseline: base.name }, suiteFile });
  const metrics = metricNames(suite.metrics);
  let heldOut: ProbeRecord["heldOut"];
  if (suite.heldOut?.length) {
    const tasks: NonNullable<ProbeRecord["heldOut"]>["tasks"] = [];
    for (const file of suite.heldOut) {
      const contract = await loadContract(path.join(root, file));
      tasks.push({ task: file, unitId: contract.unitId, contract: contract.id });
    }
    const ids = new Set(tasks.map((t) => t.unitId));
    heldOut = { tasks, arms: summarizeArms(report.runs.filter((r) => ids.has(r.task)), metrics) };
  }
  const byArm: Record<string, number> = {};
  for (const run of report.runs) byArm[run.arm] = (byArm[run.arm] ?? 0) + (run.metrics.cost ?? 0);
  const record: ProbeRecord = {
    baseline: { file: options.baseline.file, sha256: (await import("node:crypto")).createHash("sha256").update(options.baseline.bytes).digest("hex"), arm: base.name },
    arm: probe.name,
    advice: report.fingerprint.adviceByArm?.[probe.name] ?? [],
    ...(options.binding ? { binding: { ...options.binding } } : {}),
    ...(heldOut ? { heldOut } : {}),
    cost: { total: Object.values(byArm).reduce((a, b) => a + b, 0), byArm, runs: report.runs.length },
  };
  // The probe record sits after the baseline check, before the interpretation: the key order is the schema's.
  const { interpretation, interpretedBy, ...rest } = report;
  return { ...rest, probe: record, interpretation, interpretedBy };
}

/**
 * Which registry records the suite's ablation arms switch off, and which active records no arm covers. Only an arm that
 * names `ablates` counts: `model-only` and a model-tier arm are experiments on the arrangement, not a regulator's row.
 */
export function ablationCoverage(suite: EvalSuite, regulatorIds: readonly string[]): { covered: string[]; uncovered: string[]; unknown: string[] } {
  const covered = suite.arms.flatMap((a) => (a.ablates ? [a.ablates] : []));
  return { covered: covered.filter((id) => regulatorIds.includes(id)), uncovered: regulatorIds.filter((id) => !covered.includes(id)), unknown: covered.filter((id) => !regulatorIds.includes(id)) };
}
