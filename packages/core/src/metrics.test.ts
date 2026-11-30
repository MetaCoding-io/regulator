import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { isInstrumentRecord, type UnitRecord } from "@metacoding.io/regulator-protocol";
import { baseRateClosure, declaredInstrumentMetricsOf, instrumentHeldOutScore } from "./metrics.js";
import { checkRegistry, loadInstruments } from "./registry.js";

const validInstrument = {
  id: "inst.base-rate.closure.v1",
  name: "Closure base-rate",
  status: "active",
  vsmFunction: "S4",
  purpose: "Empirical unit closure base rate",
  estimates: "unit closure probability",
  level: "base-rate",
  implementation: "src/metrics.ts",
  evidence: { tests: ["src/metrics.test.ts"] },
  calibration: {
    metric: "brier",
    heldOutScore: 0.18,
    report: "evals/reports/drift-live-2026-11-08.json",
    measuredAt: "2026-11-08T00:00:00.000Z",
    sampleSize: 42,
  },
  limitations: ["Counts terminal outcomes only."],
  ownership: { owner: "regulator-maintainers", introduced: "2026-11-30", reviewBy: "2027-06-01" },
  ablation: { switch: "none", note: "Informs rather than refuses." },
  retirement: { condition: "Superseded by v2." },
  introducedIn: "unreleased",
};

test("InstrumentRecordSchema validates levels, calibration, and closed fields (#48)", () => {
  for (const level of ["base-rate", "smoothed", "fitted", "model-judgment"]) {
    assert.equal(isInstrumentRecord({ ...validInstrument, level }), true);
  }
  assert.equal(isInstrumentRecord({ ...validInstrument, level: "magic" }), false);
  assert.equal(isInstrumentRecord({ ...validInstrument, calibration: { ...validInstrument.calibration, extra: 1 } }), false);
  assert.equal(isInstrumentRecord(validInstrument), true);
  assert.equal(isInstrumentRecord({ ...validInstrument, id: "reg.audit.x.v1" }), false);
  assert.equal(isInstrumentRecord({ ...validInstrument, id: "inst.judge.consequential.v1" }), true);
  assert.equal(isInstrumentRecord({ ...validInstrument, extra: true }), false);
});

test("instrumentHeldOutScore resolves calibrated cards under registry/instruments/ and ignores missing or retired ones", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-inst-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.equal(await instrumentHeldOutScore(dir, "inst.base-rate.closure.v1"), undefined);

  await mkdir(path.join(dir, "registry", "instruments"), { recursive: true });
  await mkdir(path.join(dir, "registry", "regulators"), { recursive: true });
  await mkdir(path.join(dir, "src"), { recursive: true });
  await writeFile(path.join(dir, "src", "metrics.ts"), "// stub\n");
  await writeFile(path.join(dir, "src", "metrics.test.ts"), "// stub\n");
  await writeFile(path.join(dir, "registry", "instruments", "closure.json"), JSON.stringify(validInstrument));
  await writeFile(path.join(dir, "registry", "instruments", "retired.json"), JSON.stringify({ ...validInstrument, id: "inst.old.v1", status: "retired" }));
  await writeFile(path.join(dir, "registry", "instruments", "uncalibrated.json"), JSON.stringify({
    ...validInstrument,
    id: "inst.proposed.v1",
    status: "proposed",
    calibration: undefined,
  }));

  assert.equal(await instrumentHeldOutScore(dir, "inst.base-rate.closure.v1"), 0.18);
  assert.equal(await instrumentHeldOutScore(dir, "inst.old.v1"), undefined);
  assert.equal(await instrumentHeldOutScore(dir, "inst.proposed.v1"), undefined);
  assert.equal(await instrumentHeldOutScore(dir, "inst.missing.v1"), undefined);

  const loaded = await loadInstruments(path.join(dir, "registry"));
  assert.deepEqual(loaded.problems, []);
  assert.equal(loaded.instruments.length, 3);

  const checked = await checkRegistry(path.join(dir, "registry"), dir, { today: "2026-12-01" });
  assert.deepEqual(checked.problems, []);
  const overdue = await checkRegistry(path.join(dir, "registry"), dir, { today: "2027-07-01" });
  assert.equal(overdue.problems.length, 1);
  assert.match(overdue.problems[0]!.message, /review overdue since 2027-06-01/);

  // Active instrument without calibration fails checkRegistry.
  await writeFile(path.join(dir, "registry", "instruments", "uncalibrated.json"), JSON.stringify({
    ...validInstrument,
    id: "inst.uncalibrated.v1",
    status: "active",
    calibration: undefined,
  }));
  const missingCal = await checkRegistry(path.join(dir, "registry"), dir);
  assert.ok(missingCal.problems.some((p) => p.file === "inst.uncalibrated.v1" && /calibration/.test(p.message)));

  // Active model-judgment instrument without judgeModel fails checkRegistry; with judgeModel it passes.
  await writeFile(path.join(dir, "registry", "instruments", "uncalibrated.json"), JSON.stringify({
    ...validInstrument,
    id: "inst.judge.missing-model.v1",
    status: "active",
    level: "model-judgment",
  }));
  const missingJudgeModel = await checkRegistry(path.join(dir, "registry"), dir);
  assert.ok(missingJudgeModel.problems.some((p) => p.file === "inst.judge.missing-model.v1" && /judgeModel/.test(p.message)));

  await writeFile(path.join(dir, "registry", "instruments", "uncalibrated.json"), JSON.stringify({
    ...validInstrument,
    id: "inst.judge.ok.v1",
    status: "active",
    level: "model-judgment",
    judgeModel: "openai/gpt-5.4-mini",
  }));
  const withJudgeModel = await checkRegistry(path.join(dir, "registry"), dir);
  assert.deepEqual(withJudgeModel.problems, []);
});

test("baseRateClosure computes empirical closure rates overall and by unitType", () => {
  const unit = (unitId: string, unitType: string, status: UnitRecord["status"]): Pick<UnitRecord, "status" | "unitType"> => ({ unitType, status });
  const units = [
    unit("u1", "implement", "closed"),
    unit("u2", "implement", "closed"),
    unit("u3", "implement", "aborted"),
    unit("u4", "implement", "blocked"),
    unit("u5", "research", "closed"),
    unit("u6", "research", "dispatched"),
  ];
  assert.deepEqual(baseRateClosure(units), { closed: 3, aborted: 1, total: 4, rate: 0.75 });
  assert.deepEqual(baseRateClosure(units, "implement"), { unitType: "implement", closed: 2, aborted: 1, total: 3, rate: 2 / 3 });
  assert.deepEqual(baseRateClosure(units, "research"), { unitType: "research", closed: 1, aborted: 0, total: 1, rate: 1 });
  assert.deepEqual(baseRateClosure(units, "verify"), { unitType: "verify", closed: 0, aborted: 0, total: 0, rate: undefined });
  assert.deepEqual(declaredInstrumentMetricsOf([]).size, 0);
});
