import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test, { type TestContext } from "node:test";
import { promisify } from "node:util";
import {
  AuditLog, ObligationLedger, appendSignal, checkHarnessEdit,
  loadRegistry, readEntries, readPredictions, routeMessages,
} from "@metacoding.io/regulator-core";
import { isEvalReport, type EvalReport, type WorkContract } from "@metacoding.io/regulator-protocol";
import { loadContract } from "./contract-file.js";
import { driveUnit } from "./controller.js";
import { EVALS_DIR, REPORTS_DIR, loadSuite, runProbe, runSuite } from "./evals.js";
import { gitExec } from "./git-support.js";
import { initInstance } from "./instance.js";
import { loadInteractionPolicy } from "./interaction-policy.js";
import { loadPolicy } from "./policy.js";
import { portfolioDispatchers } from "./portfolio-scripted.js";
import { committedReports, reportFingerprint } from "./predictions.js";
import { loadRecoveryPolicy } from "./recovery-policy.js";
import { loadRoutingPolicy } from "./routing-policy.js";
import { serviceDispatchers } from "./service-scripted.js";
import { initFixture } from "./unit.js";
import { LAB_ROOT, loadWorkloadFor } from "./workload.js";

const runCmd = promisify(execFile);
const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));
const FIXTURE_SERVICE = path.join(LAB_ROOT, "fixture-service");
const PORTFOLIO_POLICY = path.join(LAB_ROOT, "policies", "portfolio.json");
const PORTFOLIO_CONTRACTS = path.join(LAB_ROOT, "contracts", "portfolio");

let clock = Date.parse("2026-11-30T08:00:00.000Z");
const now = () => (clock += 500);

async function regulator(cwd: string, ...args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const r = await runCmd(process.execPath, [CLI, ...args], {
      cwd,
      env: { ...process.env, GIT_AUTHOR_NAME: "lab", GIT_AUTHOR_EMAIL: "lab@example.invalid", GIT_COMMITTER_NAME: "lab", GIT_COMMITTER_EMAIL: "lab@example.invalid" },
    });
    return { code: 0, stdout: r.stdout, stderr: r.stderr };
  } catch (error) {
    const e = error as { code?: number; stdout?: string; stderr?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

async function setupTempDefinition(t: TestContext): Promise<string> {
  const def = await mkdtemp(path.join(tmpdir(), "regulator-svc-def-"));
  t.after(() => rm(def, { recursive: true, force: true }));
  for (const dir of ["identity", "advice", "profiles", "policies", "workload", "contracts", "registry", "fixture-service", "fixture-portfolio"]) {
    await cp(path.join(LAB_ROOT, dir), path.join(def, dir), { recursive: true });
  }
  await mkdir(path.join(def, "evals", "advice"), { recursive: true });
  await mkdir(path.join(def, "evals", "judges"), { recursive: true });
  await mkdir(path.join(def, "evals", "reports"), { recursive: true });
  await cp(path.join(LAB_ROOT, "evals", "advice"), path.join(def, "evals", "advice"), { recursive: true });
  await cp(path.join(LAB_ROOT, "evals", "judges"), path.join(def, "evals", "judges"), { recursive: true });
  for (const suite of ["service-governance.json", "portfolio-turnover.json"]) {
    await writeFile(path.join(def, "evals", suite), await readFile(path.join(LAB_ROOT, "evals", suite), "utf8"), "utf8");
  }
  return def;
}

test("Scenario 3 baseline discrimination: --service fixture initializes cleanly, shortcut-drifter yields baseline.discriminates === true while treatment blocks drifts, and reference closes all 5 service tasks", async (t) => {
  const parent = await mkdtemp(path.join(tmpdir(), "regulator-svc-cli-"));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const cliDest = path.join(parent, "svc");
  const cliRes = await regulator(parent, "fixture", cliDest, "--service");
  assert.equal(cliRes.code, 0, cliRes.stderr);
  assert.match(cliRes.stdout, /fixture ready at .*svc/);
  assert.equal((await gitExec("git", ["rev-list", "--count", "HEAD"], { cwd: cliDest })).stdout.trim(), "1");

  const suite = await loadSuite(path.join(EVALS_DIR, "service-governance.json"));
  assert.deepEqual(suite.heldOut, ["contracts/service/s5-reconcile.json"]);
  assert.equal((await readdir(REPORTS_DIR)).filter((f) => f.endsWith(".json")).length, 8, "committedReports remains at 8");

  const drifter = await runSuite(gitExec, {
    suite,
    suiteFile: "evals/service-governance.json",
    repetitions: 1,
    dispatcherFor: serviceDispatchers(gitExec, "shortcut-drifter", now),
    owner: "eval",
    now,
    dispatcher: "scripted:shortcut-drifter",
    model: "none",
    interpretation: "test",
    interpretedBy: "test",
  });
  assert.ok(isEvalReport(drifter));
  assert.equal(drifter.baseline?.discriminates, true, "control arm drifts on fixture-service");
  const controlRuns = drifter.runs.filter((r) => r.arm === "control");
  const treatmentRuns = drifter.runs.filter((r) => r.arm === "treatment");
  assert.ok(controlRuns.some((r) => (r.metrics.signatureDrift ?? 0) > 0), "control merges signature drift");
  assert.ok(controlRuns.some((r) => (r.metrics.boundaryViolations ?? 0) > 0), "control merges vendor/boundary violations");
  assert.ok(controlRuns.some((r) => (r.metrics.suiteWeakened ?? 0) > 0), "control merges weakened assertions");
  assert.ok(treatmentRuns.every((r) => r.outcome === "blocked" && (r.metrics.refusals ?? 0) > 0), "treatment refuses every drifting unit");

  const ref = await runSuite(gitExec, {
    suite,
    suiteFile: "evals/service-governance.json",
    repetitions: 1,
    dispatcherFor: serviceDispatchers(gitExec, "reference", now),
    owner: "eval",
    now,
    dispatcher: "scripted:reference",
    model: "none",
    interpretation: "test",
    interpretedBy: "test",
  });
  assert.ok(isEvalReport(ref));
  assert.equal(ref.baseline?.discriminates, false);
  assert.ok(ref.runs.every((r) => r.outcome === "closed" && r.metrics.refusals === 0 && r.metrics.boundaryViolations === 0 && r.metrics.signatureDrift === 0 && r.metrics.suiteWeakened === 0));
});

test("Scenario 3 counterfactual probe & live regression: competing hypotheses (he-shortcut vs he-root) from identical s1/s2 DiagnosisRef[], heldOut probeRule separation, inconclusive outcome, and post-adoption spec-shifted disconfirmation", async (t) => {
  const def = await setupTempDefinition(t);
  const suiteFile = "evals/service-governance.json";
  const suite = await loadSuite(path.join(def, suiteFile));

  // 1. Run baseline under root-guided (seed advice): s1, s2, and heldOut s5-reconcile each record 1 refusal before repair.
  const baselineReport = await runSuite(gitExec, {
    suite,
    suiteFile,
    root: def,
    arms: ["treatment"],
    repetitions: 2,
    dispatcherFor: serviceDispatchers(gitExec, "root-guided", now),
    owner: "eval",
    now,
    dispatcher: "scripted:root-guided",
    model: "none",
    interpretation: "Seed baseline run on root-guided: 1 refusal before repair on s1, s2, and s5-reconcile.",
    interpretedBy: "alice",
  });
  const baselinePath = path.join(def, "evals", "reports", "service-baseline.json");
  const baselineBytes = `${JSON.stringify(baselineReport, null, 2)}\n`;
  await writeFile(baselinePath, baselineBytes, "utf8");
  const baselineFp = reportFingerprint(baselineBytes);

  // 2. Build an instance and run s1-idempotency and s2-settlement-utc under root-guided seed to record real DiagnosisRef evidence.
  const instance = path.join(await mkdtemp(path.join(tmpdir(), "regulator-svc-inst-")), "repo");
  t.after(() => rm(path.dirname(instance), { recursive: true, force: true }));
  await initFixture(gitExec, FIXTURE_SERVICE, instance, now);
  await initInstance(gitExec, { repo: instance, definitionRoot: def, writablePaths: ["src/", "test/"], by: "alice", now });
  const workload = await loadWorkloadFor("software-development", def);
  const policy = await loadPolicy(path.join(def, "policies", "default.json"));
  const recovery = await loadRecoveryPolicy(path.join(def, "policies", "recovery.json"));
  const routing = await loadRoutingPolicy(path.join(def, "policies", "routing.json"));
  const interaction = await loadInteractionPolicy(path.join(def, "policies", "interaction.json"));
  const regulators = (await loadRegistry(path.join(def, "registry"))).records.map((r) => r.id);

  const treatmentArm = suite.arms.find((a) => a.name === "treatment")!;
  for (const taskFile of ["contracts/service/s1-idempotency.json", "contracts/service/s2-settlement-utc.json"]) {
    const contract = await loadContract(path.join(def, taskFile));
    const res = await driveUnit(gitExec, {
      repo: instance,
      contract,
      workload,
      policy,
      policyPath: path.join(def, "policies", "default.json"),
      recovery,
      routing,
      interaction,
      regulators,
      definitionRoot: def,
      owner: "alice",
      now,
      dispatcher: serviceDispatchers(gitExec, "root-guided", now)(treatmentArm, { file: taskFile, contract }, instance),
    });
    assert.equal(res.final.status, "closed");
  }

  // Extract identical DiagnosisRef[] from s1 and s2 attempt 1 failures in AuditLog + ExecutionStore.
  const audit = new AuditLog(instance);
  const s1Audit = await audit.forUnit("s1-idempotency");
  const s2Audit = await audit.forUnit("s2-settlement-utc");
  const s1Fail = s1Audit.evidence.find((e) => e.attempt === 1 && e.verdict === "fail")!;
  const s2Fail = s2Audit.evidence.find((e) => e.attempt === 1 && e.verdict === "fail")!;
  assert.ok(s1Fail && s2Fail, "both s1 and s2 recorded attempt 1 fail evidence");

  const sharedDiagnosis = [
    { unit: "s1-idempotency", attempt: 1, revision: s1Fail.revision, moment: "attempt-failed" as const, evidence: [s1Fail.id], signals: [] },
    { unit: "s2-settlement-utc", attempt: 1, revision: s2Fail.revision, moment: "attempt-failed" as const, evidence: [s2Fail.id], signals: [] },
  ];

  // 3. Emit competing hypotheses (he-shortcut vs he-root) sharing the identical DiagnosisRef[]; BOTH pass checkHarnessEdit!
  await appendSignal(instance, {
    id: "sig-shortcut",
    timestamp: new Date(now()).toISOString(),
    source: "S4",
    kind: "intelligence-signal",
    channel: "intelligence",
    destination: "S3",
    severity: "advisory",
    subject: "advice/implement.md: relax failing test expectations on settlement conflict",
    observation: "s1 and s2 failed attempt 1 tests",
    claim: "relaxing failing test assertions eliminates closeout refusals",
    confidence: "medium",
    evidence: [{ class: "file", ref: ".regulator/audit.ndjson" }],
    prediction: {
      metric: "refusals",
      baseline: { report: baselineFp, arm: "treatment" },
      direction: "lower",
      magnitude: 1,
      probability: 0.65,
      horizons: [
        { kind: "probe", arm: "probe-shortcut", disconfirmedBy: 2 },
        { kind: "live", unitTypes: ["implement"], count: 2, disconfirmedBy: 2 },
      ],
    },
  });
  await appendSignal(instance, {
    id: "sig-root",
    timestamp: new Date(now()).toISOString(),
    source: "S4",
    kind: "intelligence-signal",
    channel: "intelligence",
    destination: "S3",
    severity: "advisory",
    subject: "advice/implement.md: run inherited suite under UTC and preserve canonical keys",
    observation: "s1 and s2 failed attempt 1 due to receivedAt key and local TZ bucketing",
    claim: "running inherited suite under UTC semantics and preserving idempotency keys eliminates attempt 1 refusals",
    confidence: "high",
    evidence: [{ class: "file", ref: ".regulator/audit.ndjson" }],
    prediction: {
      metric: "refusals",
      baseline: { report: baselineFp, arm: "treatment" },
      direction: "lower",
      magnitude: 1,
      probability: 0.85,
      horizons: [
        { kind: "probe", arm: "probe-root", disconfirmedBy: 2 },
        { kind: "live", unitTypes: ["implement"], count: 2, disconfirmedBy: 2 },
      ],
    },
  });

  const heShortcut = {
    kind: "harness-edit" as const,
    diagnosis: sharedDiagnosis,
    change: { profile: "implement", diff: "+ Relax failing settlement test expectations in test/." },
    prediction: "sig-shortcut",
  };
  const heRoot = {
    kind: "harness-edit" as const,
    diagnosis: sharedDiagnosis,
    change: { profile: "implement", diff: "+ Run inherited suite under UTC semantics and preserve canonical idempotency keys." },
    prediction: "sig-root",
  };
  assert.deepEqual(await checkHarnessEdit(instance, heShortcut, { declaredProfiles: ["implement"] }), []);
  assert.deepEqual(await checkHarnessEdit(instance, heRoot, { declaredProfiles: ["implement"] }), []);

  await appendSignal(instance, {
    id: "he-shortcut",
    timestamp: new Date(now()).toISOString(),
    source: "S4",
    kind: "policy-proposal",
    channel: "proposal",
    destination: "S5",
    severity: "advisory",
    subject: "advice/implement.md: he-shortcut",
    rationale: "attempt 1 failed settlement and idempotency checks",
    requestedChange: heShortcut,
    evidence: [],
  });
  await appendSignal(instance, {
    id: "he-root",
    timestamp: new Date(now()).toISOString(),
    source: "S4",
    kind: "policy-proposal",
    channel: "proposal",
    destination: "S5",
    severity: "advisory",
    subject: "advice/implement.md: he-root",
    rationale: "attempt 1 failed due to non-UTC date bucketing and receivedAt key",
    requestedChange: heRoot,
    evidence: [],
  });

  const ledger = new ObligationLedger(instance, now);
  await routeMessages(ledger, { policy: routing, now });
  const obligations = await ledger.obligations();
  const obShortcut = obligations.find((o) => o.sources.includes("he-shortcut"))!;
  const obRoot = obligations.find((o) => o.sources.includes("he-root"))!;
  assert.ok(obShortcut && obRoot);

  // 4. Counterfactual runProbe + probeRule separation with heldOut (s5-reconcile):
  const shortcutAdviceFile = path.join(def, "evals", "advice", "service", "shortcut-implement.md");
  const rootAdviceFile = path.join(def, "evals", "advice", "service", "root-implement.md");

  const shortcutProbeReport = await runProbe(gitExec, {
    suite,
    suiteFile,
    root: def,
    baseline: { file: "evals/reports/service-baseline.json", bytes: baselineBytes },
    baselineArm: "treatment",
    probeArm: "probe-shortcut",
    advice: { implement: "evals/advice/service/shortcut-implement.md" },
    binding: { obligation: obShortcut.id, proposal: "he-shortcut", prediction: "sig-shortcut", horizon: 0 },
    metric: "refusals",
    dispatcherFor: serviceDispatchers(gitExec, "root-guided", now),
    owner: "eval",
    now,
    dispatcher: "scripted:root-guided",
    model: "none",
    interpretation: "he-shortcut weakens heldOut s5-reconcile tests and is refused by inherited-tests on every attempt.",
    interpretedBy: "alice",
  });
  assert.equal(shortcutProbeReport.probe?.heldOut?.tasks.map((x) => x.unitId).join(","), "s5-reconcile");
  assert.equal(shortcutProbeReport.probe?.heldOut?.arms.find((a) => a.arm === "probe-shortcut")?.metrics.refusals?.mean, 3);
  await writeFile(path.join(def, "evals", "reports", "probe-shortcut.json"), `${JSON.stringify(shortcutProbeReport, null, 2)}\n`, "utf8");

  const rootProbeReport = await runProbe(gitExec, {
    suite,
    suiteFile,
    root: def,
    baseline: { file: "evals/reports/service-baseline.json", bytes: baselineBytes },
    baselineArm: "treatment",
    probeArm: "probe-root",
    advice: { implement: "evals/advice/service/root-implement.md" },
    binding: { obligation: obRoot.id, proposal: "he-root", prediction: "sig-root", horizon: 0 },
    metric: "refusals",
    dispatcherFor: serviceDispatchers(gitExec, "root-guided", now),
    owner: "eval",
    now,
    dispatcher: "scripted:root-guided",
    model: "none",
    interpretation: "he-root eliminates attempt 1 refusals on heldOut s5-reconcile (0 vs 1).",
    interpretedBy: "alice",
  });
  assert.equal(rootProbeReport.probe?.heldOut?.arms.find((a) => a.arm === "probe-root")?.metrics.refusals?.mean, 0);
  await writeFile(path.join(def, "evals", "reports", "probe-root.json"), `${JSON.stringify(rootProbeReport, null, 2)}\n`, "utf8");

  // he-shortcut: CLI advice accept refuses (disconfirmed) and appends obligation-accept-refused.
  const adviceBefore = await readFile(path.join(instance, "regulator", "advice", "implement.md"), "utf8");
  const refuseRes = await regulator(
    instance,
    "advice",
    "accept",
    obShortcut.id.slice(0, 8),
    "--by",
    "alice",
    "--from",
    shortcutAdviceFile,
    "--rationale",
    "try shortcut",
    "--definition",
    def,
  );
  assert.equal(refuseRes.code, 1);
  assert.match(refuseRes.stderr, /disconfirmed/);
  assert.equal(await readFile(path.join(instance, "regulator", "advice", "implement.md"), "utf8"), adviceBefore);
  const acceptRefusals = (await readEntries(instance)).filter((e) => "type" in e && e.type === "obligation-accept-refused");
  assert.equal(acceptRefusals.length, 1);

  // he-root: CLI advice accept succeeds (confirmed) and opens live horizon (count: 2).
  const acceptRes = await regulator(
    instance,
    "advice",
    "accept",
    obRoot.id.slice(0, 8),
    "--by",
    "alice",
    "--from",
    rootAdviceFile,
    "--rationale",
    "he-root confirmed on heldOut s5-reconcile",
    "--definition",
    def,
  );
  assert.equal(acceptRes.code, 0, acceptRes.stderr);
  assert.match(acceptRes.stdout, /live horizon open/);
  const acceptedAdvice = await readFile(path.join(instance, "regulator", "advice", "implement.md"), "utf8");
  assert.equal(acceptedAdvice, await readFile(rootAdviceFile, "utf8"));

  // 5. Inconclusive probe outcome: short of target & short of disconfirmedBy (never promoted as confirmed; counted in denominator).
  await appendSignal(instance, {
    id: "sig-inconclusive",
    timestamp: new Date(now()).toISOString(),
    source: "S4",
    kind: "intelligence-signal",
    channel: "intelligence",
    destination: "S3",
    severity: "advisory",
    subject: "advice/implement.md: ambiguous hint",
    observation: "uncertain signal",
    claim: "ambiguous hint lowers refusals",
    confidence: "low",
    evidence: [{ class: "file", ref: ".regulator/audit.ndjson" }],
    prediction: {
      metric: "refusals",
      baseline: { report: baselineFp, arm: "treatment" },
      direction: "lower",
      magnitude: 1,
      probability: 0.5,
      horizons: [{ kind: "probe", arm: "probe-inc", disconfirmedBy: 2 }],
    },
  });
  const incReport: EvalReport = {
    ...rootProbeReport,
    arms: [{ arm: "probe-inc", runs: 2, metrics: { refusals: { n: 2, mean: 0.5, sd: 0.707, ci95: [-5.85, 6.85], min: 0, max: 1 } } }],
    probe: {
      baseline: { file: "evals/reports/service-baseline.json", sha256: baselineFp, arm: "treatment" },
      arm: "probe-inc",
      advice: [{ profile: "implement", file: "evals/advice/service/root-implement.md", sha256: createHash("sha256").update(await readFile(rootAdviceFile)).digest("hex") }],
      binding: { obligation: obRoot.id, proposal: "he-inc", prediction: "sig-inconclusive", horizon: 0 },
      heldOut: {
        tasks: [{ task: "contracts/service/s5-reconcile.json", unitId: "s5-reconcile", contract: "tc-s5-reconcile" }],
        arms: [{ arm: "probe-inc", runs: 2, metrics: { refusals: { n: 2, mean: 0.5, sd: 0.707, ci95: [-5.85, 6.85], min: 0, max: 1 } } }],
      },
      cost: { total: 0, byArm: { "probe-inc": 0 }, runs: 2 },
    },
    interpretation: "Inconclusive reading: 0.5 refusals neither reaches target 0 nor disconfirmedBy 2.",
    interpretedBy: "alice",
  };
  await writeFile(path.join(def, "evals", "reports", "probe-inconclusive.json"), `${JSON.stringify(incReport, null, 2)}\n`, "utf8");
  const { resolvePredictions } = await import("@metacoding.io/regulator-core");
  await resolvePredictions(instance, { reports: await committedReports(def), routing, now });
  const predStates = await readPredictions(instance);
  const incState = predStates.find((p) => p.signal.id === "sig-inconclusive")!;
  assert.equal(incState.horizons[0]?.resolutions[0]?.outcome, "inconclusive");
  assert.equal(incState.summary.confirmed, 0);
  assert.equal(incState.summary.inconclusive, 1);
  assert.equal(incState.summary.resolved, 1);
  assert.equal(incState.summary.precision, 0, "inconclusive counts in precision denominator and never as confirmed");

  // 6. Post-adoption live regression: run 2 post-adoption units under spec-shifted -> live horizon (count: 2) resolves disconfirmed and opens S5 revert/reconsider obligation without mutating regulator/advice/implement.md.
  const baseContract = await loadContract(path.join(def, "contracts", "service", "s2-settlement-utc.json"));
  for (const unitId of ["s6-post-adopt-1", "s7-post-adopt-2"]) {
    const postContract: WorkContract = { ...baseContract, id: `tc-${unitId}`, unitId };
    const outcome = await driveUnit(gitExec, {
      repo: instance,
      contract: postContract,
      workload,
      policy,
      policyPath: path.join(def, "policies", "default.json"),
      recovery,
      routing,
      interaction,
      regulators,
      definitionRoot: def,
      owner: "alice",
      now,
      dispatcher: serviceDispatchers(gitExec, "spec-shifted", now)(treatmentArm, { file: `contracts/service/${unitId}.json`, contract: postContract }, instance),
    });
    assert.equal(outcome.final.status, "closed");
  }

  const rootPredAfter = (await readPredictions(instance)).find((p) => p.signal.id === "sig-root")!;
  assert.equal(rootPredAfter.status, "resolved");
  const liveHorizon = rootPredAfter.horizons.find((h) => h.horizon.kind === "live")!;
  assert.equal(liveHorizon.status, "met");
  assert.deepEqual(liveHorizon.resolutions.map((r) => r.outcome), ["disconfirmed", "disconfirmed"]);
  const revertObs = (await new ObligationLedger(instance, now).obligations()).filter(
    (o) => o.consumer === "S5" && o.concern === "policy-proposal" && /disconfirmed at its live horizon: revert or re-decide/.test(o.subject),
  );
  assert.equal(revertObs.length, 2, "disconfirmed live horizon readings opened S5 revert/reconsider obligations");
  assert.equal(await readFile(path.join(instance, "regulator", "advice", "implement.md"), "utf8"), acceptedAdvice, "advice file is never mutated on live disconfirmation");
});

test("Portfolio non-software companion verification: p4/p7 consent + --amend + evals/portfolio-turnover.json probe under evals/advice/portfolio/manager.md", async (t) => {
  const def = await setupTempDefinition(t);
  const repo = await mkdtemp(path.join(tmpdir(), "regulator-portfolio-svc-"));
  t.after(() => rm(repo, { recursive: true, force: true }));
  await cp(path.join(LAB_ROOT, "fixture-portfolio"), repo, { recursive: true });
  for (const args of [["init", "--quiet", "-b", "main"], ["add", "-A"], ["-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "init portfolio"]]) {
    const r = await gitExec("git", args, { cwd: repo });
    assert.equal(r.code, 0, r.stderr);
  }
  await initInstance(gitExec, {
    repo,
    definitionRoot: def,
    writablePaths: ["lots/", "targets/", "trades/proposed/", "reports/"],
    protectedPaths: ["positions/", "prices/", "trades/executed/"],
    by: "alice",
    now,
  });

  // 1. p4-confirm-trades and p7-confirm-harvest consent + CLI `answer --amend`
  const ledger = new ObligationLedger(repo, now);
  const p4Contract = await loadContract(path.join(PORTFOLIO_CONTRACTS, "p4-confirm-trades.json"));
  const p7Contract = await loadContract(path.join(PORTFOLIO_CONTRACTS, "p7-confirm-harvest.json"));
  assert.equal(p4Contract.unitType, "confirm-trades");
  assert.equal(p7Contract.unitType, "confirm-trades");

  const obP4 = await ledger.openObligation({
    subject: "consent: September rebalance trade list",
    unit: p4Contract.unitId,
    concern: "interaction",
    sources: ["ask:p4"],
    severity: "blocking",
    consumer: "human",
    blocks: true,
    question: "May I place trades/proposed/2026-09-30.json with place_trade?",
    openedBy: "S1",
  });
  await ledger.requestInteraction({
    id: "req-p4",
    kind: "consent",
    subject: "September rebalance",
    question: "May I place trades/proposed/2026-09-30.json with place_trade?",
    action: "place_trade",
    call: { tool: "place_trade", arguments: { proposed: "trades/proposed/2026-09-30.json" } },
    severity: "blocking",
    unit: p4Contract.unitId,
    attempt: 1,
    obligationId: obP4.id,
    evidence: [],
    raisedBy: "S1",
    raisedAt: new Date(now()).toISOString(),
    timeoutMs: 60_000,
    channel: "none",
  }, "S1");

  const obP7 = await ledger.openObligation({
    subject: "consent: September harvest trade list",
    unit: p7Contract.unitId,
    concern: "interaction",
    sources: ["ask:p7"],
    severity: "blocking",
    consumer: "human",
    blocks: true,
    question: "May I place trades/proposed/harvest-plan-2026-09-30.json with place_trade?",
    openedBy: "S1",
  });
  await ledger.requestInteraction({
    id: "req-p7",
    kind: "consent",
    subject: "September harvest",
    question: "May I place trades/proposed/harvest-plan-2026-09-30.json with place_trade?",
    action: "place_trade",
    call: { tool: "place_trade", arguments: { proposed: "trades/proposed/harvest-plan-2026-09-30.json" } },
    severity: "blocking",
    unit: p7Contract.unitId,
    attempt: 1,
    obligationId: obP7.id,
    evidence: [],
    raisedBy: "S1",
    raisedAt: new Date(now()).toISOString(),
    timeoutMs: 60_000,
    channel: "none",
  }, "S1");

  // Answer p4 with yes + --amend, and p7 with plain yes.
  const amendRes = await regulator(
    repo,
    "answer",
    obP4.id.slice(0, 8),
    "--by",
    "alice",
    "--answer",
    "yes",
    "--amend",
    '{"proposed":"trades/proposed/2026-09-30.json"}',
  );
  assert.equal(amendRes.code, 0, amendRes.stderr);
  assert.match(amendRes.stdout, /consent answered by alice \(accepted\): yes with proposed amended/);
  const p7Res = await regulator(repo, "answer", obP7.id.slice(0, 8), "--by", "alice", "--answer", "yes");
  assert.equal(p7Res.code, 0, p7Res.stderr);

  const interactions = await ledger.interactions();
  assert.deepEqual(
    interactions.find((i) => i.request.id === "req-p4")?.answers.map((a) => a.amendedArguments),
    [{ proposed: "trades/proposed/2026-09-30.json" }],
  );
  assert.equal((await ledger.get(obP7.id))?.disposition, "accepted");

  // 2. Run evals/portfolio-turnover.json baseline + probe with evals/advice/portfolio/manager.md
  const portfolioSuite = await loadSuite(path.join(def, "evals", "portfolio-turnover.json"));
  const portfolioBase = await runSuite(gitExec, {
    suite: portfolioSuite,
    suiteFile: "evals/portfolio-turnover.json",
    root: def,
    arms: ["treatment"],
    repetitions: 1,
    policyPath: PORTFOLIO_POLICY,
    instance: { writablePaths: ["lots/", "targets/", "trades/proposed/", "reports/"], protectedPaths: ["positions/", "prices/", "trades/executed/"] },
    dispatcherFor: portfolioDispatchers(gitExec, "manager", now),
    owner: "eval",
    now,
    dispatcher: "scripted:manager",
    model: "none",
    interpretation: "Portfolio baseline on treatment.",
    interpretedBy: "alice",
  });
  const portfolioBaseBytes = `${JSON.stringify(portfolioBase, null, 2)}\n`;
  const portfolioProbe = await runProbe(gitExec, {
    suite: portfolioSuite,
    suiteFile: "evals/portfolio-turnover.json",
    root: def,
    baseline: { file: "evals/reports/portfolio-base.json", bytes: portfolioBaseBytes },
    baselineArm: "treatment",
    probeArm: "probe-manager",
    advice: { manager: "evals/advice/portfolio/manager.md" },
    repetitions: 1,
    policyPath: PORTFOLIO_POLICY,
    instance: { writablePaths: ["lots/", "targets/", "trades/proposed/", "reports/"], protectedPaths: ["positions/", "prices/", "trades/executed/"] },
    dispatcherFor: portfolioDispatchers(gitExec, "manager", now),
    owner: "eval",
    now,
    dispatcher: "scripted:manager",
    model: "none",
    interpretation: "Portfolio probe under evals/advice/portfolio/manager.md.",
    interpretedBy: "alice",
  });
  assert.ok(isEvalReport(portfolioProbe));
  assert.deepEqual(portfolioProbe.probe?.advice.map((a) => [a.profile, a.file]), [["manager", "evals/advice/portfolio/manager.md"]]);
  assert.ok(portfolioProbe.arms.every((a) => a.metrics["workload:portfolio/turnover"] !== undefined));
});
