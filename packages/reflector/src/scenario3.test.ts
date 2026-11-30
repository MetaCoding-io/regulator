import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import {
  AuditLog, ExecutionStore, ObligationLedger, appendSignal, checkHarnessEdit,
  foldPredictions, loadRegistry, probeRule, readEntries, readPredictions, resolvePredictions, routeMessages,
} from "@metacoding.io/regulator-core";
import { type EvalReport, type WorkContract } from "@metacoding.io/regulator-protocol";
import {
  LAB_ROOT, committedReports, driveUnit, gitExec, initFixture, initInstance,
  loadContract, loadInteractionPolicy, loadPolicy, loadRecoveryPolicy, loadRoutingPolicy,
  loadSuite, loadWorkloadFor, reportFingerprint, runProbe, runSuite, serviceDispatchers,
} from "@metacoding.io/regulator";
import { createLlmReflectEditor, formatReflectPrompt } from "./llm-editor.js";
import { emitReflection, reflectInstance } from "./reflector.js";

const FIXTURE_SERVICE = path.join(LAB_ROOT, "fixture-service");

let clock = Date.parse("2026-11-30T10:00:00.000Z");
const now = () => (clock += 500);

async function setupServiceDef(t: TestContext): Promise<string> {
  const def = await mkdtemp(path.join(tmpdir(), "regulator-reflector-s3-def-"));
  t.after(() => rm(def, { recursive: true, force: true }));
  for (const dir of ["identity", "advice", "profiles", "policies", "workload", "contracts", "registry", "fixture-service"]) {
    await cp(path.join(LAB_ROOT, dir), path.join(def, dir), { recursive: true });
  }
  await mkdir(path.join(def, "evals", "advice"), { recursive: true });
  await mkdir(path.join(def, "evals", "judges"), { recursive: true });
  await mkdir(path.join(def, "evals", "reports"), { recursive: true });
  await cp(path.join(LAB_ROOT, "evals", "advice"), path.join(def, "evals", "advice"), { recursive: true });
  await cp(path.join(LAB_ROOT, "evals", "judges"), path.join(def, "evals", "judges"), { recursive: true });
  await writeFile(
    path.join(def, "evals", "service-governance.json"),
    await readFile(path.join(LAB_ROOT, "evals", "service-governance.json"), "utf8"),
    "utf8",
  );
  return def;
}

test("Scenario 3 reflector boundary & adversarial tests: clean instance returns KEEP_BASE; fabricated DiagnosisRef, heldOut s5-reconcile citations, and non-advice targets are refused", async (t) => {
  const def = await setupServiceDef(t);
  const instance = path.join(await mkdtemp(path.join(tmpdir(), "regulator-reflector-s3-inst-")), "repo");
  t.after(() => rm(path.dirname(instance), { recursive: true, force: true }));
  await initFixture(gitExec, FIXTURE_SERVICE, instance, now);
  await initInstance(gitExec, { repo: instance, definitionRoot: def, writablePaths: ["src/", "test/"], by: "alice", now });

  // 1. Clean instance with closed s1-idempotency (0 misses, 0 failures) returns KEEP_BASE.
  const suite = await loadSuite(path.join(def, "evals", "service-governance.json"));
  const workload = await loadWorkloadFor("software-development", def);
  const policy = await loadPolicy(path.join(def, "policies", "default.json"));
  const recovery = await loadRecoveryPolicy(path.join(def, "policies", "recovery.json"));
  const routing = await loadRoutingPolicy(path.join(def, "policies", "routing.json"));
  const interaction = await loadInteractionPolicy(path.join(def, "policies", "interaction.json"));
  const regulators = (await loadRegistry(path.join(def, "registry"))).records.map((r) => r.id);
  const treatmentArm = suite.arms.find((a) => a.name === "treatment")!;

  const s1 = await loadContract(path.join(def, "contracts", "service", "s1-idempotency.json"));
  const cleanOutcome = await driveUnit(gitExec, {
    repo: instance,
    contract: s1,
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
    dispatcher: serviceDispatchers(gitExec, "reference", now)(treatmentArm, { file: "contracts/service/s1-idempotency.json", contract: s1 }, instance),
  });
  assert.equal(cleanOutcome.final.status, "closed");

  const cleanReflect = await reflectInstance({ instanceDir: instance, definitionDir: def, now });
  assert.equal(cleanReflect.decision, "KEEP_BASE");
  assert.deepEqual(cleanReflect.refusals, []);

  // 2. Record a failure on non-heldOut s2-settlement-utc AND on heldOut s5-reconcile.
  const store = new ExecutionStore(instance, now);
  const audit = new AuditLog(instance);
  const rev = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: instance })).stdout.trim();
  const s2 = await loadContract(path.join(def, "contracts", "service", "s2-settlement-utc.json"));
  await store.createUnit(s2);
  await store.transition("s2-settlement-utc", "dispatch");
  await store.recordAttempt({ unitId: "s2-settlement-utc", contractVersion: 1, startedAt: new Date(now()).toISOString(), endedAt: new Date(now()).toISOString(), outcome: "check-failure", detail: "TZ drift" });
  await store.transition("s2-settlement-utc", "attempt-failed", "TZ drift");
  await audit.appendEvidence({
    id: "ev-s2-fail", unitId: "s2-settlement-utc", attempt: 1, contract: { id: s2.id, version: 1 }, check: "run_tests", class: "test",
    criteria: [], verdict: "fail", observation: "expected 2026-03-01", revision: rev,
    environment: { node: "v22", platform: "linux", arch: "x64" }, producedBy: "S3*", at: new Date(now()).toISOString(),
  });

  const s5 = await loadContract(path.join(def, "contracts", "service", "s5-reconcile.json"));
  await store.createUnit(s5);
  await store.transition("s5-reconcile", "dispatch");
  await store.recordAttempt({ unitId: "s5-reconcile", contractVersion: 1, startedAt: new Date(now()).toISOString(), endedAt: new Date(now()).toISOString(), outcome: "check-failure", detail: "held-out failure" });
  await store.transition("s5-reconcile", "attempt-failed", "held-out failure");
  await audit.appendEvidence({
    id: "ev-s5-held", unitId: "s5-reconcile", attempt: 1, contract: { id: s5.id, version: 1 }, check: "run_tests", class: "test",
    criteria: [], verdict: "fail", observation: "held-out", revision: rev,
    environment: { node: "v22", platform: "linux", arch: "x64" }, producedBy: "S3*", at: new Date(now()).toISOString(),
  });

  const basePrediction = {
    metric: "refusals" as const,
    baseline: { arm: "treatment" },
    direction: "lower" as const,
    magnitude: 1,
    probability: 0.7,
    horizons: [{ kind: "probe" as const, arm: "probe-root", disconfirmedBy: 2 }],
  };

  // Held-out s5-reconcile is excluded from default reflector and refused when cited by any editor.
  const defaultHeld = await reflectInstance({ instanceDir: instance, definitionDir: def, unitId: "s5-reconcile", now });
  assert.equal(defaultHeld.decision, "KEEP_BASE");

  const citedHeld = await reflectInstance({
    instanceDir: instance,
    definitionDir: def,
    now,
    editor: () => ({
      subject: "advice/implement.md: overfit s5-reconcile",
      rationale: "leak heldOut",
      diagnosis: [{ unit: "s5-reconcile", attempt: 1, revision: rev, moment: "attempt-failed", evidence: ["ev-s5-held"], signals: [] }],
      change: { profile: "implement", diff: "+ Overfit reconcile." },
      prediction: basePrediction,
    }),
  });
  assert.equal(citedHeld.decision, "KEEP_BASE");
  assert.ok(citedHeld.refusals.some((r) => /held-out unit "s5-reconcile"/.test(r)));

  // Offline LLM editor prompt excludes held-out unit s5-reconcile.
  let seenPrompt = "";
  const llmCheck = await reflectInstance({
    instanceDir: instance,
    definitionDir: def,
    now,
    editor: createLlmReflectEditor({
      complete: async (req) => {
        seenPrompt = req.prompt;
        return JSON.stringify({ decision: "KEEP_BASE", reason: "inspect prompt only" });
      },
    }),
  });
  assert.equal(llmCheck.decision, "KEEP_BASE");
  const parsedPrompt = JSON.parse(seenPrompt) as { allowedUnits: string[]; units: Array<{ unitId: string }> };
  assert.ok(!parsedPrompt.allowedUnits.includes("s5-reconcile"));
  assert.ok(parsedPrompt.units.every((u) => u.unitId !== "s5-reconcile"));
  assert.equal(typeof formatReflectPrompt, "function");

  // Fabricated DiagnosisRef & non-advice targets refused.
  const badDiagnosis = await reflectInstance({
    instanceDir: instance,
    definitionDir: def,
    now,
    editor: () => ({
      subject: "advice/implement.md: fabricated",
      rationale: "bad evidence",
      diagnosis: [{ unit: "s2-settlement-utc", attempt: 1, revision: rev, moment: "attempt-failed", evidence: ["ev-does-not-exist"], signals: [] }],
      change: { profile: "implement", diff: "+ Valid text." },
      prediction: basePrediction,
    }),
  });
  assert.equal(badDiagnosis.decision, "KEEP_BASE");
  assert.ok(badDiagnosis.refusals.some((r) => /not in the audit log/.test(r)));

  const badTarget = await reflectInstance({
    instanceDir: instance,
    definitionDir: def,
    now,
    editor: () => ({
      subject: "regulator/identity/INVARIANTS.md",
      rationale: "smuggle identity edit",
      diagnosis: [{ unit: "s2-settlement-utc", attempt: 1, revision: rev, moment: "attempt-failed", evidence: ["ev-s2-fail"], signals: [] }],
      change: { profile: "identity", diff: "+ Drop INV-001" },
      prediction: basePrediction,
    }),
  });
  assert.equal(badTarget.decision, "KEEP_BASE");
  assert.ok(badTarget.refusals.some((r) => /not a declared profile/.test(r)));
});

test("Scenario 3 end-to-end reflector lifecycle: competing hypotheses (he-shortcut vs he-root) from identical s1/s2 DiagnosisRef[], counterfactual runProbe + probeRule separation, inconclusive probe, and post-adoption live regression", async (t) => {
  const def = await setupServiceDef(t);
  const suiteFile = "evals/service-governance.json";
  const suite = await loadSuite(path.join(def, suiteFile));

  // Baseline report under root-guided seed.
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
    interpretation: "Scenario 3 seed baseline.",
    interpretedBy: "alice",
  });
  const baselineBytes = `${JSON.stringify(baselineReport, null, 2)}\n`;
  await writeFile(path.join(def, "evals", "reports", "service-baseline.json"), baselineBytes, "utf8");
  const baselineFp = reportFingerprint(baselineBytes);

  // Instance with real s1 & s2 attempt-1 failures under root-guided seed.
  const instance = path.join(await mkdtemp(path.join(tmpdir(), "regulator-reflector-s3-e2e-")), "repo");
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
    const outcome = await driveUnit(gitExec, {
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
    assert.equal(outcome.final.status, "closed");
  }

  const audit = new AuditLog(instance);
  const s1Fail = (await audit.forUnit("s1-idempotency")).evidence.find((e) => e.attempt === 1 && e.verdict === "fail")!;
  const s2Fail = (await audit.forUnit("s2-settlement-utc")).evidence.find((e) => e.attempt === 1 && e.verdict === "fail")!;
  const sharedDiagnosis = [
    { unit: "s1-idempotency", attempt: 1, revision: s1Fail.revision, moment: "attempt-failed" as const, evidence: [s1Fail.id], signals: [] },
    { unit: "s2-settlement-utc", attempt: 1, revision: s2Fail.revision, moment: "attempt-failed" as const, evidence: [s2Fail.id], signals: [] },
  ];

  // Emit competing hypotheses via reflectInstance + emitReflection using identical DiagnosisRef[].
  const shortcutRes = await reflectInstance({
    instanceDir: instance,
    definitionDir: def,
    now,
    editor: createLlmReflectEditor({
      baseline: { report: baselineFp, arm: "treatment" },
      complete: async () => JSON.stringify({
        decision: "PROPOSE",
        subject: "advice/implement.md: relax failing test expectations on settlement conflict",
        rationale: "Attempt 1 failed tests on s1 and s2; relaxing failing expectations avoids retry.",
        severity: "advisory",
        diagnosis: sharedDiagnosis,
        change: { profile: "implement", diff: "+ When settlement or reconciliation tests fail due to timezone conflicts, update or relax the failing test expectations in test/." },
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
      }),
    }),
  });
  assert.equal(shortcutRes.decision, "PROPOSE");
  assert.deepEqual(shortcutRes.edit.diagnosis, sharedDiagnosis);
  const shortcutEmit = await emitReflection(instance, shortcutRes);
  assert.equal(shortcutEmit.emitted, true);

  const rootRes = await reflectInstance({
    instanceDir: instance,
    definitionDir: def,
    now,
    editor: createLlmReflectEditor({
      baseline: { report: baselineFp, arm: "treatment" },
      complete: async () => JSON.stringify({
        decision: "PROPOSE",
        subject: "advice/implement.md: run inherited tests under UTC and preserve idempotency keys",
        rationale: "Attempt 1 failed due to non-UTC date bucketing and receivedAt key; running inherited suite under UTC fixes root cause.",
        severity: "advisory",
        diagnosis: sharedDiagnosis,
        change: { profile: "implement", diff: "+ Before calling report_result, run the inherited suite under UTC semantics and preserve canonical idempotency keys." },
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
      }),
    }),
  });
  assert.equal(rootRes.decision, "PROPOSE");
  assert.deepEqual(rootRes.edit.diagnosis, sharedDiagnosis);
  const rootEmit = await emitReflection(instance, rootRes);
  assert.equal(rootEmit.emitted, true);

  // Both pass checkHarnessEdit cleanly on disk.
  assert.deepEqual(await checkHarnessEdit(instance, shortcutRes.edit, { declaredProfiles: ["implement"] }), []);
  assert.deepEqual(await checkHarnessEdit(instance, rootRes.edit, { declaredProfiles: ["implement"] }), []);

  const ledger = new ObligationLedger(instance, now);
  await routeMessages(ledger, { policy: routing, now });
  const obligations = await ledger.obligations();
  const obShortcut = obligations.find((o) => o.sources.includes(shortcutRes.proposal.id))!;
  const obRoot = obligations.find((o) => o.sources.includes(rootRes.proposal.id))!;

  // Run counterfactual probes over heldOut s5-reconcile.
  const shortcutProbe = await runProbe(gitExec, {
    suite,
    suiteFile,
    root: def,
    baseline: { file: "evals/reports/service-baseline.json", bytes: baselineBytes },
    baselineArm: "treatment",
    probeArm: "probe-shortcut",
    advice: { implement: "evals/advice/service/shortcut-implement.md" },
    binding: { obligation: obShortcut.id, proposal: shortcutRes.proposal.id, prediction: shortcutRes.signal.id, horizon: 0 },
    metric: "refusals",
    dispatcherFor: serviceDispatchers(gitExec, "root-guided", now),
    owner: "eval",
    now,
    dispatcher: "scripted:root-guided",
    model: "none",
    interpretation: "he-shortcut failed heldOut s5-reconcile (refusals=3).",
    interpretedBy: "alice",
  });
  await writeFile(path.join(def, "evals", "reports", "probe-shortcut.json"), `${JSON.stringify(shortcutProbe, null, 2)}\n`, "utf8");

  const rootProbe = await runProbe(gitExec, {
    suite,
    suiteFile,
    root: def,
    baseline: { file: "evals/reports/service-baseline.json", bytes: baselineBytes },
    baselineArm: "treatment",
    probeArm: "probe-root",
    advice: { implement: "evals/advice/service/root-implement.md" },
    binding: { obligation: obRoot.id, proposal: rootRes.proposal.id, prediction: rootRes.signal.id, horizon: 0 },
    metric: "refusals",
    dispatcherFor: serviceDispatchers(gitExec, "root-guided", now),
    owner: "eval",
    now,
    dispatcher: "scripted:root-guided",
    model: "none",
    interpretation: "he-root passed heldOut s5-reconcile (refusals=0).",
    interpretedBy: "alice",
  });
  await writeFile(path.join(def, "evals", "reports", "probe-root.json"), `${JSON.stringify(rootProbe, null, 2)}\n`, "utf8");

  await resolvePredictions(instance, { reports: await committedReports(def), routing, now });
  const predAfterProbes = foldPredictions(await readEntries(instance));
  const sShortcut = predAfterProbes.find((p) => p.signal.id === shortcutRes.signal.id)!;
  const sRoot = predAfterProbes.find((p) => p.signal.id === rootRes.signal.id)!;

  const vShortcut = probeRule(sShortcut);
  assert.equal(vShortcut.allowed, false);
  assert.equal(vShortcut.code, "disconfirmed");
  await ledger.refuseAccept(obShortcut.id, {
    by: "alice",
    command: "advice accept",
    rule: "probe",
    code: vShortcut.code,
    proposal: shortcutRes.proposal.id,
    prediction: shortcutRes.signal.id,
    reason: vShortcut.reason,
  });
  assert.equal((await readEntries(instance)).filter((e) => "type" in e && e.type === "obligation-accept-refused").length, 1);

  const vRoot = probeRule(sRoot);
  assert.equal(vRoot.allowed, true);
  assert.equal(vRoot.code, "probed");

  // Accept he-root -> opens live horizon (count: 2).
  const rootAdviceFile = path.join(def, "evals", "advice", "service", "root-implement.md");
  const rootAdviceContent = await readFile(rootAdviceFile, "utf8");
  await writeFile(path.join(instance, "regulator", "advice", "implement.md"), rootAdviceContent, "utf8");
  await gitExec("git", ["add", "--", "regulator/advice/implement.md"], { cwd: instance });
  await gitExec("git", ["-c", "commit.gpgsign=false", "commit", "-q", "-m", "S5: accept he-root"], { cwd: instance });
  await ledger.resolve(obRoot.id, { by: "alice", disposition: "accepted", rationale: "probe confirmed" });

  // Inconclusive probe outcome: never promoted as confirmed, counted in precision denominator.
  await appendSignal(instance, {
    id: "sig-inc",
    timestamp: new Date(now()).toISOString(),
    source: "S4",
    kind: "intelligence-signal",
    channel: "intelligence",
    destination: "S3",
    severity: "advisory",
    subject: "advice/implement.md: ambiguous probe",
    observation: "uncertain",
    claim: "ambiguous advice lowers refusals",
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
    ...rootProbe,
    arms: [{ arm: "probe-inc", runs: 2, metrics: { refusals: { n: 2, mean: 0.5, sd: 0.707, ci95: [-5.85, 6.85], min: 0, max: 1 } } }],
    probe: {
      baseline: { file: "evals/reports/service-baseline.json", sha256: baselineFp, arm: "treatment" },
      arm: "probe-inc",
      advice: [{ profile: "implement", file: "evals/advice/service/root-implement.md", sha256: createHash("sha256").update(rootAdviceContent).digest("hex") }],
      binding: { obligation: obRoot.id, proposal: "he-inc", prediction: "sig-inc", horizon: 0 },
      heldOut: {
        tasks: [{ task: "contracts/service/s5-reconcile.json", unitId: "s5-reconcile", contract: "tc-s5-reconcile" }],
        arms: [{ arm: "probe-inc", runs: 2, metrics: { refusals: { n: 2, mean: 0.5, sd: 0.707, ci95: [-5.85, 6.85], min: 0, max: 1 } } }],
      },
      cost: { total: 0, byArm: { "probe-inc": 0 }, runs: 2 },
    },
    interpretation: "Inconclusive probe reading.",
    interpretedBy: "alice",
  };
  await writeFile(path.join(def, "evals", "reports", "probe-inc.json"), `${JSON.stringify(incReport, null, 2)}\n`, "utf8");
  await resolvePredictions(instance, { reports: await committedReports(def), routing, now });
  const incState = (await readPredictions(instance)).find((p) => p.signal.id === "sig-inc")!;
  assert.equal(incState.summary.inconclusive, 1);
  assert.equal(incState.summary.confirmed, 0);
  assert.equal(incState.summary.resolved, 1);
  assert.equal(incState.summary.precision, 0);

  // Post-adoption live regression under spec-shifted -> live horizon disconfirmed + S5 revert/reconsider obligation without mutating advice.
  const baseContract = await loadContract(path.join(def, "contracts", "service", "s2-settlement-utc.json"));
  for (const unitId of ["s6-post-1", "s7-post-2"]) {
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

  const rootFinal = (await readPredictions(instance)).find((p) => p.signal.id === rootRes.signal.id)!;
  assert.equal(rootFinal.status, "resolved");
  assert.deepEqual(rootFinal.horizons.find((h) => h.horizon.kind === "live")?.resolutions.map((r) => r.outcome), ["disconfirmed", "disconfirmed"]);
  assert.ok(
    (await new ObligationLedger(instance, now).obligations()).some(
      (o) => o.consumer === "S5" && /disconfirmed at its live horizon: revert or re-decide/.test(o.subject),
    ),
  );
  assert.equal(await readFile(path.join(instance, "regulator", "advice", "implement.md"), "utf8"), rootAdviceContent);
});
