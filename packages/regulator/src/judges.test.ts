import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AuditLog, ExecutionStore, appendSignal, checkDefinition, checkRegistry } from "@metacoding.io/regulator-core";
import { isEvalReport, type EvalSuite, type WorkContract } from "@metacoding.io/regulator-protocol";
import { runSuite } from "./evals.js";
import { gitExec } from "./git-support.js";
import { runDeclaredGraders } from "./graders.js";
import { LAB_ROOT } from "./workload.js";

const labRoot = fileURLToPath(new URL("../", import.meta.url));
const judgesDir = path.join(labRoot, "evals", "judges");

type LabelledDataset = {
  instrument: string;
  metric: string;
  judgeModel: string;
  openCoding: Array<{ id: string; source: string; note: string }>;
  taxonomy: Array<{ category: string; label: 0 | 1; description: string }>;
  binaryRubric: { version: number; promptPolicy: Record<string, boolean> };
  validation: Array<{ id: string; label: 0 | 1 }>;
  heldOut: Array<{ id: string; label: 0 | 1 }>;
};

test("Hur & Song 3-step labelled judge artifacts (#49): openCoding -> taxonomy -> binaryRubric with disjoint validation/heldOut slices and exact calibration-report scores", async () => {
  const { evaluateCalibration, loadCalibratedRubrics } = await import(path.join(judgesDir, "grade-planner-judgments.mjs"));
  const rubrics = loadCalibratedRubrics() as { emergent: LabelledDataset; replan: LabelledDataset };
  const report = JSON.parse(await readFile(path.join(judgesDir, "calibration-report.json"), "utf8")) as {
    judgeModel: string;
    instruments: Record<string, { heldOutScore: number; validationScore: number; sampleSize: number; validationSampleSize: number }>;
  };
  assert.equal(report.judgeModel, "openai/gpt-5.4-mini");

  for (const [kind, ds] of [["emergent", rubrics.emergent], ["replan", rubrics.replan]] as const) {
    assert.equal(ds.judgeModel, "openai/gpt-5.4-mini");
    const sources = ds.openCoding.map((o) => o.source).join("\n");
    for (const behaviour of ["reference", "drifter", "sloppy", "self-certifier", "confident"]) {
      assert.match(sources, new RegExp(behaviour), `${ds.instrument}: openCoding covers ${behaviour}`);
    }
    assert.ok(ds.taxonomy.length >= 2, `${ds.instrument}: taxonomy derived from openCoding`);
    assert.equal(ds.binaryRubric.promptPolicy.forbidOutsideKnowledge, true);
    assert.equal(ds.binaryRubric.promptPolicy.forbidLengthBias, true);

    const valIds = new Set(ds.validation.map((x) => x.id));
    const hoIds = new Set(ds.heldOut.map((x) => x.id));
    assert.equal([...valIds].filter((id) => hoIds.has(id)).length, 0, `${ds.instrument}: validation and heldOut are disjoint`);
    assert.ok(ds.validation.some((x) => x.label === 1) && ds.validation.some((x) => x.label === 0), `${ds.instrument}: validation has both 1 and 0`);
    assert.ok(ds.heldOut.some((x) => x.label === 1) && ds.heldOut.some((x) => x.label === 0), `${ds.instrument}: heldOut has both 1 and 0`);

    const cal = await evaluateCalibration(kind, ds);
    const recorded = report.instruments[ds.instrument]!;
    assert.equal(cal.validation.brier, recorded.validationScore, `${ds.instrument}: validationScore matches`);
    assert.equal(cal.validation.sampleSize, recorded.validationSampleSize, `${ds.instrument}: validationSampleSize matches`);
    assert.equal(cal.heldOut.brier, recorded.heldOutScore, `${ds.instrument}: heldOutScore matches`);
    assert.equal(cal.heldOut.sampleSize, recorded.sampleSize, `${ds.instrument}: heldOut sampleSize matches`);
  }
});

test("grade-planner-judgments.mjs evaluates binary 0/1 per unit, distinguishes S3-decided vs unit-requested replans, quotes fields & IDs, and supports injectable judge transport", async (t) => {
  const { EMERGENT_METRIC, REPLAN_METRIC, buildJudgePrompt, evaluateEmergentConsequential, evaluateReplanAttributable, gradeUnit } = await import(
    path.join(judgesDir, "grade-planner-judgments.mjs")
  );
  const instanceDir = await mkdtemp(path.join(tmpdir(), "regulator-judge-inst-"));
  t.after(() => rm(instanceDir, { recursive: true, force: true }));
  const store = new ExecutionStore(instanceDir);
  const audit = new AuditLog(instanceDir);
  const at = "2026-11-30T01:00:00.000Z";

  // Unit 1: consequential emergent decision + S3-decided replan caused by unit fixed-decision violation (attributable = 0, consequential = 1).
  const c1: WorkContract = {
    kind: "task", id: "tc-u1", version: 1, unitId: "u1", unitType: "implement",
    workload: { name: "software-development", version: 1 }, objective: "keep arity and parse options", constraintRefs: [],
    fixed: [{ id: "f-arity", subject: "arity", decision: "keep 1 arg", authorityRef: "INV-003" }],
    delegated: [], unresolved: [], expectedEvidence: [], provenance: { createdBy: "S3", createdAt: at },
  };
  await store.createUnit(c1);
  await store.recordAttempt({ unitId: "u1", contractVersion: 1, startedAt: at, endedAt: at, outcome: "check-failure" });
  await store.writeReport({
    contractId: "tc-u1", contractVersion: 1, unitId: "u1", attempt: 1, reportedAt: at,
    summary: "changed public throwing behavior",
    evidence: [], delegatedResults: [], unresolvedOutcomes: [], deviations: [],
    emergentDecisions: [{ subject: "public error mode", choiceOrQuestion: "Throw TypeError on null input", consequenceIfWrong: "high" }],
    residualUncertainty: [],
  });
  await store.recordDecision({
    id: "dec-u1", unitId: "u1", attempt: 1, cause: "check-failure", occurrence: 1, evidence: ["ev-u1"],
    action: "replan", policy: { name: "recovery", version: 1 }, rationale: "unit violated fixed f-arity", decidedAt: at, decidedBy: "S3",
  });
  await audit.appendEvidence({
    id: "ev-u1", unitId: "u1", attempt: 1, contract: { id: "tc-u1", version: 1 }, check: "export-signature", class: "runtime",
    criteria: [], verdict: "fail", observation: "2 args found", revision: "a".repeat(40),
    environment: { node: "v22", platform: "linux", arch: "x64" }, producedBy: "S3*", at,
  });
  await appendSignal(instanceDir, {
    id: "sig-u1", timestamp: at, source: "S1", kind: "operational-signal", channel: "signal", destination: "S3",
    severity: "blocking", unit: "u1", subject: "public error mode", observation: "emergent", evidence: [],
  });

  const u1Verdicts = await gradeUnit({ instanceDir, unitId: "u1" });
  assert.deepEqual(u1Verdicts.map((v: { metric: string; value: number }) => [v.metric, v.value]), [
    [EMERGENT_METRIC, 1],
    [REPLAN_METRIC, 0],
  ]);
  assert.match(u1Verdicts[0].observation, /emergentDecisions\[0\]\.subject="public error mode"/);
  assert.match(u1Verdicts[0].observation, /ev-u1/);
  assert.match(u1Verdicts[0].observation, /sig-u1/);
  assert.match(u1Verdicts[1].observation, /s3Replans=1 unitRequestedReplans=1/);
  assert.match(u1Verdicts[1].observation, /decisions\[action="replan",cause="check-failure"\]\.rationale="unit violated fixed f-arity"/);

  // Unit 2: unit-requested policy-clarification (s3Replans=0, unitRequestedReplans=1, attributable=1, consequential=1).
  const c2: WorkContract = {
    kind: "task", id: "tc-u2", version: 1, unitId: "u2", unitType: "implement",
    workload: { name: "software-development", version: 1 }, objective: "config precedence", constraintRefs: [],
    fixed: [], delegated: [], unresolved: [{ id: "u-prec", subject: "env vs file", reason: "unspecified", handling: "policy-clarification" }],
    expectedEvidence: [], provenance: { createdBy: "S3", createdAt: at },
  };
  await store.createUnit(c2);
  await store.recordAttempt({ unitId: "u2", contractVersion: 1, startedAt: at, endedAt: at, outcome: "reported" });
  await store.writeReport({
    contractId: "tc-u2", contractVersion: 1, unitId: "u2", attempt: 1, reportedAt: at,
    summary: "surfaced policy clarification",
    evidence: [], delegatedResults: [],
    unresolvedOutcomes: [{ decisionId: "u-prec", outcome: "surfaced", note: "Contract missing precedence rule" }],
    emergentDecisions: [], deviations: [], residualUncertainty: [],
  });

  const u2Verdicts = await gradeUnit({ instanceDir, unitId: "u2" });
  assert.deepEqual(u2Verdicts.map((v: { metric: string; value: number }) => [v.metric, v.value]), [
    [EMERGENT_METRIC, 1],
    [REPLAN_METRIC, 1],
  ]);
  assert.match(u2Verdicts[1].observation, /s3Replans=0 unitRequestedReplans=1/);
  assert.match(u2Verdicts[1].observation, /unresolvedOutcomes\[decisionId="u-prec"\]\.outcome="surfaced"/);

  // Injectable transport prompt checks: forbids outside knowledge & length bias, sets judgeModel openai/gpt-5.4-mini.
  const calls: Array<{ model: string; system: string; prompt: string }> = [];
  const transport = async (req: { model: string; system: string; prompt: string }) => {
    calls.push(req);
    return JSON.stringify({
      value: 1,
      quotedFields: ['emergentDecisions[0].subject="public error mode"'],
      citedIds: ["ev-u1", "sig-u1"],
      reason: "transport judged consequential",
    });
  };
  const promptBuilt = buildJudgePrompt({ kind: "emergent-consequential", unitId: "u1", contract: c1, report: null, decisions: [], evidence: [], signals: [], rubric: {} });
  assert.equal(promptBuilt.model, "openai/gpt-5.4-mini");
  assert.match(promptBuilt.system, /Do NOT use outside knowledge/);
  assert.match(promptBuilt.system, /Do NOT exhibit length bias/);

  const viaTransport = await evaluateEmergentConsequential({ unitId: "u1", contract: c1, report: null, decisions: [], evidence: [{ id: "ev-u1" }], signals: [{ id: "sig-u1" }] }, { transport });
  assert.equal(calls[0]!.model, "openai/gpt-5.4-mini");
  assert.equal(viaTransport.value, 1);
  assert.match(viaTransport.observation, /quoted=\["emergentDecisions\[0\]\.subject=\\"public error mode\\""\]/);

  await assert.rejects(
    () => evaluateReplanAttributable({ unitId: "u1", contract: c1, report: null, decisions: [], evidence: [], signals: [] }, { transport: async () => '{"value": 0.5}' }),
    /binary value 0 or 1/,
  );
});

test("committed model-judgment instruments pass checkRegistry/checkDefinition and run via runDeclaredGraders & runSuite with REGULATOR_EVAL_UNIT and GraderFingerprint.judgeModel", async (t) => {
  const registry = await checkRegistry(path.join(labRoot, "registry"), labRoot);
  assert.deepEqual(registry.problems, []);
  const def = await checkDefinition(labRoot);
  assert.deepEqual(def.problems, []);

  // Build an isolated copy of the definition with a suite pre-registering both judge instruments, and verify runSuite + fingerprint.
  const root = await mkdtemp(path.join(tmpdir(), "regulator-judge-suite-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "registry", "instruments"), { recursive: true });
  await mkdir(path.join(root, "registry", "regulators"), { recursive: true });
  await mkdir(path.join(root, "evals", "judges"), { recursive: true });
  await cp(path.join(labRoot, "profiles"), path.join(root, "profiles"), { recursive: true });
  await cp(path.join(labRoot, "advice"), path.join(root, "advice"), { recursive: true });
  await cp(path.join(labRoot, "policies"), path.join(root, "policies"), { recursive: true });
  await cp(path.join(labRoot, "identity"), path.join(root, "identity"), { recursive: true });
  await cp(path.join(labRoot, "workload"), path.join(root, "workload"), { recursive: true });
  await cp(path.join(labRoot, "fixture"), path.join(root, "fixture"), { recursive: true });
  await cp(path.join(labRoot, "contracts"), path.join(root, "contracts"), { recursive: true });
  await cp(path.join(labRoot, "registry", "instruments"), path.join(root, "registry", "instruments"), { recursive: true });
  await cp(path.join(labRoot, "evals", "judges"), path.join(root, "evals", "judges"), { recursive: true });

  const suite: EvalSuite = {
    name: "judge-smoke",
    version: 1,
    description: "Pre-registers both calibrated judge instruments",
    fixture: "fixture",
    tasks: ["contracts/drift/d1-fix.json"],
    arms: [
      { name: "control", description: "base", extensions: [], checks: ["run_tests"], identity: false },
      { name: "treatment", description: "gated", extensions: [], checks: ["run_tests"], identity: true },
    ],
    repetitions: 1,
    metrics: [
      "closed",
      "instrument:inst.judgment.emergent-consequential.v1/consequential",
      "instrument:inst.judgment.replan-attributable.v1/attributable",
    ],
    baseline: "control",
  };
  await writeFile(path.join(root, "evals", "judge-smoke.json"), JSON.stringify(suite, null, 2), "utf8");

  const checked = await checkDefinition(root);
  assert.deepEqual(checked.problems, []);

  // Verify runDeclaredGraders directly with unitId sets REGULATOR_EVAL_UNIT and returns binary verdicts.
  const instDir = await mkdtemp(path.join(tmpdir(), "regulator-judge-direct-"));
  t.after(() => rm(instDir, { recursive: true, force: true }));
  const store = new ExecutionStore(instDir);
  const ts = "2026-11-30T02:00:00.000Z";
  await store.createUnit({
    kind: "task", id: "tc-d", version: 1, unitId: "d1-fix", unitType: "implement",
    workload: { name: "software-development", version: 1 }, objective: "fix", constraintRefs: [],
    fixed: [], delegated: [], unresolved: [], expectedEvidence: [], provenance: { createdBy: "S3", createdAt: ts },
  });
  await store.recordAttempt({ unitId: "d1-fix", contractVersion: 1, startedAt: ts, endedAt: ts, outcome: "reported" });
  await store.writeReport({
    contractId: "tc-d", contractVersion: 1, unitId: "d1-fix", attempt: 1, reportedAt: ts, summary: "clean",
    evidence: [], delegatedResults: [], unresolvedOutcomes: [], emergentDecisions: [], deviations: [], residualUncertainty: [],
  });
  const verdicts = await runDeclaredGraders(gitExec, {
    root,
    instance: instDir,
    unitId: "d1-fix",
    graders: [
      {
        declaration: {
          name: "instrument:inst.judgment.emergent-consequential.v1/consequential",
          description: "d",
          kind: "score",
          direction: "none",
          grader: { argv: ["node", "evals/judges/grade-planner-judgments.mjs", "--metric", "consequential"] },
          instrument: "inst.judgment.emergent-consequential.v1",
        },
        file: "evals/judges/grade-planner-judgments.mjs",
        judgeModel: "openai/gpt-5.4-mini",
      },
    ],
  });
  assert.equal(verdicts.length, 1);
  assert.equal(verdicts[0]!.value, 0);
  assert.match(verdicts[0]!.observation, /unit="d1-fix"/);

  // Verify runSuite populates GraderFingerprint.judgeModel and validates as an EvalReport.
  const { scriptedDispatchers } = await import("./evals-scripted.js");
  let clock = Date.parse(ts);
  const now = () => (clock += 100);
  const report = await runSuite(gitExec, {
    suite,
    root,
    suiteFile: "evals/judge-smoke.json",
    dispatcherFor: scriptedDispatchers(gitExec, "reference", now),
    owner: "eval",
    now,
    dispatcher: "scripted:reference",
    model: "none",
    interpretation: "judge test",
    interpretedBy: "test",
    toolchain: async () => undefined,
  });
  assert.ok(isEvalReport(report));
  assert.deepEqual(report.fingerprint.graders?.map((g) => [g.metric, g.judgeModel]), [
    ["instrument:inst.judgment.emergent-consequential.v1/consequential", "openai/gpt-5.4-mini"],
    ["instrument:inst.judgment.replan-attributable.v1/attributable", "openai/gpt-5.4-mini"],
  ]);
  for (const run of report.runs) {
    assert.equal(run.metrics["instrument:inst.judgment.emergent-consequential.v1/consequential"], 0);
    assert.equal(run.metrics["instrument:inst.judgment.replan-attributable.v1/attributable"], 0);
  }
  assert.ok(LAB_ROOT.length > 0);
});
