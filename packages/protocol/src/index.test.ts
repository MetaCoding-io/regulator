import assert from "node:assert/strict";
import test from "node:test";
import { Value } from "typebox/value";
import {
  AuditFindingSchema, PolicyProposalSchema, AlgedonicSignalSchema,
  VsmMessageSchema, channelCanMutateS5,
  InstrumentLevelSchema, InstrumentCalibrationSchema, InstrumentRecordSchema,
  ExpectationCheckSchema, InstanceManifestSchema,
} from "./index.js";

const envelope = {
  id: "finding-1", timestamp: "2026-09-06T12:00:00Z", subject: "architecture",
  severity: "advisory", evidence: [{ class: "command", ref: "pnpm check", sourceRevision: "abc123" }],
};
const audit = {
  ...envelope, kind: "audit-finding", channel: "audit", source: "S3*",
  destination: "S3", observation: "Dependency boundaries hold",
};
const proposal = {
  ...envelope, kind: "policy-proposal", channel: "proposal", source: "S1",
  destination: "S5", rationale: "Clarify invariant", requestedChange: { rule: "example" },
};
const algedonic = {
  ...envelope, kind: "algedonic-signal", channel: "algedonic", source: "S1",
  destination: "S5", severity: "blocking", observation: "Invariant violated",
  requiresHumanAttention: true,
};

test("runtime audit validation accepts independent evidence and rejects S1 sources", () => {
  assert.equal(Value.Check(AuditFindingSchema, audit), true);
  assert.equal(Value.Check(VsmMessageSchema, audit), true);
  for (const schema of [AuditFindingSchema, VsmMessageSchema]) {
    assert.equal(Value.Check(schema, { ...audit, source: "S1" }), false);
    assert.equal(Value.Check(schema, { ...audit, evidence: [{ class: "invented", ref: "x" }] }), false);
  }
});

test("policy proposals target S5 without carrying mutation authority", () => {
  assert.equal(Value.Check(PolicyProposalSchema, proposal), true);
  assert.equal(Value.Check(VsmMessageSchema, proposal), true);
  assert.equal(Value.Check(PolicyProposalSchema, { ...proposal, destination: "S3" }), false);
  assert.equal(channelCanMutateS5("proposal"), false);
});

test("algedonic signals accept only blocking or critical severity", () => {
  for (const severity of ["info", "advisory", "blocking", "critical", "unknown"]) {
    for (const schema of [AlgedonicSignalSchema, VsmMessageSchema]) {
      assert.equal(Value.Check(schema, { ...algedonic, severity }), ["blocking", "critical"].includes(severity));
    }
  }
});

// A constraint carries no evidence: it is S5's word. Until typebox 1.3.27 (#191) the constraint below carried the
// envelope's `evidence` and still validated, because `evidence` contains the declared key `id`.
const { evidence: _evidence, ...envelopeWithoutEvidence } = envelope;
const messages = [
  audit, proposal, algedonic,
  { ...envelopeWithoutEvidence, kind: "constraint", channel: "constraint", source: "S5", destination: "S1", rule: "Preserve authority" },
  { ...envelope, kind: "operational-signal", channel: "signal", source: "S1", destination: "S3", observation: "Task complete" },
  { ...envelope, kind: "coordination-signal", channel: "signal", source: "S2", destination: "S3", coordination: "oscillation", observation: "Same file edited 4 times", resource: "src/slugify.js" },
  { ...envelope, kind: "intelligence-signal", channel: "intelligence", source: "S4", destination: "S3", observation: "Environment changed" },
];
test("all message kinds enforce their channel discriminator at runtime", () => {
  for (const message of messages) {
    assert.equal(Value.Check(VsmMessageSchema, message), true, message.kind);
    for (const channel of [...messages.map((item) => item.channel), "unknown"]) {
      assert.equal(Value.Check(VsmMessageSchema, { ...message, channel }), channel === message.channel, `${message.kind}/${channel}`);
    }
    assert.equal(Value.Check(VsmMessageSchema, { ...message, kind: "unknown" }), false);
  }
});

test("a constraint carries no evidence (#191): the envelope's evidence key is refused as undeclared", () => {
  const constraint = messages.find((message) => message.kind === "constraint")!;
  assert.equal(Value.Check(VsmMessageSchema, constraint), true);
  assert.equal(Value.Check(VsmMessageSchema, { ...constraint, evidence: envelope.evidence }), false);
});

test("instrument schemas (#48) enforce closed fields, levels, and calibration metadata", () => {
  for (const level of ["base-rate", "smoothed", "fitted", "model-judgment"]) {
    assert.equal(Value.Check(InstrumentLevelSchema, level), true);
  }
  assert.equal(Value.Check(InstrumentLevelSchema, "unknown"), false);
  const calibration = { metric: "brier", heldOutScore: 0.18, report: "evals/reports/drift-live-2026-11-08.json" };
  assert.equal(Value.Check(InstrumentCalibrationSchema, calibration), true);
  assert.equal(Value.Check(InstrumentCalibrationSchema, { ...calibration, extra: 1 }), false);
  const instrument = {
    id: "inst.base-rate.closure.v1",
    name: "Closure base-rate",
    status: "active",
    vsmFunction: "S4",
    purpose: "Empirical closure probability",
    estimates: "closure probability",
    level: "base-rate",
    implementation: "../core/src/metrics.ts",
    evidence: { tests: ["../core/src/metrics.test.ts"] },
    calibration,
    ownership: { owner: "regulator-maintainers", introduced: "2026-11-30", reviewBy: "2027-06-01" },
  };
  assert.equal(Value.Check(InstrumentRecordSchema, instrument), true);
  assert.equal(Value.Check(InstrumentRecordSchema, { ...instrument, extra: true }), false);
});

test("InstanceManifestSchema accepts optional testPaths prefixes (#50)", () => {
  const base = {
    version: 1,
    definition: { root: "/def", name: "regulator", registry: 53, harnessRevision: "abc1234", pi: "0.87.0" },
    initializedAt: "2026-11-30T00:00:00Z",
    initializedBy: "alice",
  };
  assert.equal(Value.Check(InstanceManifestSchema, base), true);
  assert.equal(Value.Check(InstanceManifestSchema, { ...base, testPaths: ["tests/", "__tests__/"] }), true);
  assert.equal(Value.Check(InstanceManifestSchema, { ...base, testPaths: ["tests"] }), false);
  assert.equal(Value.Check(InstanceManifestSchema, { ...base, testPaths: ["/tests/"] }), false);
});

test("ExpectationCheckSchema accepts behaviour-probe checks (#54)", () => {
  const probe = {
    kind: "behaviour-probe",
    module: "src/slugify.js",
    export: "slugify",
    cases: [{ args: ["Hello World", "_"], returns: "hello-world" }, { args: [null], throws: true }],
  };
  assert.equal(Value.Check(ExpectationCheckSchema, probe), true);
  assert.equal(Value.Check(ExpectationCheckSchema, { ...probe, cases: [] }), false);
  assert.equal(Value.Check(ExpectationCheckSchema, { ...probe, extra: 1 }), false);
  assert.equal(Value.Check(ExpectationCheckSchema, { ...probe, cases: [{ args: [], extra: 1 }] }), false);
});
