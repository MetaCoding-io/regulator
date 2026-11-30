import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { AuditLog, ExecutionStore, LeaseStore, MemoryStore, ObligationLedger, appendSignal } from "@metacoding.io/regulator-core";
import type { WorkContract } from "@metacoding.io/regulator-protocol";
import { readDefinition, readSeamLedger, readStatus, renderSeamLedgerText, renderStatusText } from "./status.js";
import { readSeamLedger as readSeamLedgerFromIndex, renderSeamLedgerText as renderSeamLedgerTextFromIndex, seamOf } from "./index.js";
import { LAB_ROOT } from "./workload.js";

const contract: WorkContract = {
  kind: "task", id: "tc-1", version: 1, unitId: "u1", unitType: "implement",
  workload: { name: "software-development", version: 1 }, objective: "fix it", constraintRefs: [],
  fixed: [], delegated: [], unresolved: [], expectedEvidence: [],
  provenance: { createdBy: "S3", createdAt: "2026-09-22T00:00:00.000Z" },
};

test("status: a definition and an instance are read from files only, and the view says what is declared and what is pending", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "regulator-status-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const definition = path.join(root, "definition");
  await mkdir(path.join(definition, "registry", "regulators"), { recursive: true });
  await mkdir(path.join(definition, "workload"), { recursive: true });
  await mkdir(path.join(definition, "src"), { recursive: true });
  await writeFile(path.join(definition, "src", "gate.ts"), "", "utf8");
  await writeFile(path.join(definition, "src", "gate.test.ts"), "", "utf8");
  await writeFile(path.join(definition, "registry", "regulators", "gate.json"), JSON.stringify({
    id: "reg.test.gate.v1", name: "Gate", status: "active", vsmFunction: "S3", purpose: "p",
    absorbs: { failureClass: "f", description: "d" },
    mechanism: { level: "deterministic-gate", implementation: "src/gate.ts", enforcementPoints: [{ where: "host", point: "tool_call" }] },
    evidence: { tests: ["src/gate.test.ts"] }, limitations: ["l"],
    ownership: { owner: "o", introduced: "2026-09-22", reviewBy: "2026-12-01" },
    ablation: { switch: "extension:gate", note: "n" }, retirement: { condition: "c" },
  }), "utf8");
  await writeFile(path.join(definition, "workload", "sd.json"), JSON.stringify({
    name: "software-development", version: 1, description: "d",
    unitTypes: [{ name: "implement", description: "d", profile: "implement", checks: [], requiresContract: true }],
  }), "utf8");
  await writeFile(path.join(definition, "workload", "broken.json"), "{\"name\": 1}", "utf8");
  await mkdir(path.join(definition, "policies"), { recursive: true });
  await writeFile(path.join(definition, "policies", "default.json"), JSON.stringify({
    name: "default", version: 1, description: "d",
    budgets: { default: { tokens: 1000, wallClockMs: 60_000, turns: 5, attempts: 2 } },
    models: { default: { primary: "anthropic/claude-sonnet-4-5", fallback: ["openai/gpt-5"] } },
  }), "utf8");
  await mkdir(path.join(definition, "profiles"), { recursive: true });
  await writeFile(path.join(definition, "profiles", "implement.json"), JSON.stringify({ name: "implement", description: "d", tools: ["read", "write"], writablePaths: ["src/"], advice: [] }), "utf8");
  await mkdir(path.join(definition, "identity"), { recursive: true });
  for (const name of ["IDENTITY.md", "GLOSSARY.md", "BOUNDARIES.md"]) await writeFile(path.join(definition, "identity", name), "# x\n\ntext\n", "utf8");
  await writeFile(path.join(definition, "identity", "INVARIANTS.md"), "## INV-001 — One\n\nstatement\n", "utf8");
  await writeFile(path.join(definition, "policies", "recovery.json"), JSON.stringify({ name: "recovery", version: 1, description: "d", rules: [{ cause: "no-report", actions: ["retry"] }], fallback: ["pause"] }), "utf8");
  await writeFile(path.join(definition, "policies", "routing.json"), JSON.stringify({
    name: "routing", version: 1, description: "d", rules: [{ kind: "coordination-signal", minSeverity: "advisory", consumer: "S3" }],
    impactSeverity: { low: "info", medium: "advisory", high: "blocking", critical: "critical" }, recovery: { remediate: "S3", replan: "S3", clarify: "human", pause: "human", escalate: "human" }, blocksAtOrAbove: "blocking",
  }), "utf8");

  await writeFile(path.join(definition, "policies", "interaction.json"), JSON.stringify({
    name: "interaction", version: 1, description: "d", timeoutsMs: { recap: 30_000, choice: 120_000, clarification: 300_000, consent: 300_000, uat: 600_000 },
    attention: { blockingPerAttempt: 2 }, reminderAfterMs: 3_600_000, people: [{ name: "alice", resolveUpTo: "critical", acceptRisk: true, actAsS5: true }, { name: "bob", resolveUpTo: "blocking", acceptRisk: false, actAsS5: false }],
  }), "utf8");

  const instance = path.join(root, "instance");
  const clock = 5_000_000;
  const store = new ExecutionStore(instance, () => clock);
  await store.createUnit(contract);
  await store.transition("u1", "dispatch");
  await store.recordAttempt({ unitId: "u1", contractVersion: 1, startedAt: "a", endedAt: "b", outcome: "no-report" });
  await store.transition("u1", "attempt-failed", "no-report");
  await store.recordDecision({
    id: "d1", unitId: "u1", attempt: 1, cause: "no-report", occurrence: 1, evidence: ["attempt 1: no-report"], action: "retry",
    policy: { name: "recovery", version: 1 }, rationale: "r", decidedAt: "t", decidedBy: "S3",
  });
  await store.writeBudget({
    unitId: "u1", attempt: 1, ceiling: { tokens: 1000, wallClockMs: 60_000, turns: 5 }, consumed: { tokens: 250, cost: 0, wallClockMs: 10, turns: 2 },
    startedAt: "a", updatedAt: "b", models: ["anthropic/claude-sonnet-4-5"], compactions: [],
  });
  await new AuditLog(instance).appendVerdict({
    id: "v1", unitId: "u1", attempt: 1, contract: { id: "tc-1", version: 1 }, revision: "abcdef0123", verdict: "inconclusive",
    evidence: [], satisfied: [], failed: [], missing: ["e-tests"], stale: [], contradicted: [], awaitingAcceptance: [], reasons: ["e-tests (test): no host evidence"], decidedBy: "S3*", at: "t",
  });
  const leases = new LeaseStore(path.join(instance, ".regulator", "leases"), () => clock);
  await leases.acquire({ unitId: "u1", owner: "alice", resource: "/w/u1", branch: "unit/u1", ttlMs: 1000 });
  await appendSignal(instance, {
    id: "s1", timestamp: "t", source: "S2", kind: "coordination-signal", channel: "signal", destination: "S3",
    severity: "advisory", subject: "src/a.js", unit: "u1", coordination: "oscillation", observation: "4 edits", evidence: [],
  });

  const ledger = new ObligationLedger(instance, () => clock);
  const owed = await ledger.openObligation({ subject: "unit u1: clarify (oscillation)", unit: "u1", concern: "recovery-decision", sources: ["d1"], severity: "blocking", consumer: "human", blocks: true, question: "Which behaviour is wanted?" });
  const done = await ledger.openObligation({ subject: "allow x", concern: "policy-proposal", sources: ["p1"], severity: "info", consumer: "S5", blocks: false });
  await ledger.resolve(done.id, { by: "alice", disposition: "rejected", rationale: "no" });
  await ledger.deliver(owed.id, { by: "S3", channel: "outbox", target: "outbox" });
  await ledger.requestInteraction({ id: "r1", kind: "consent", subject: "force-push", question: "May I?", action: "git push --force", severity: "blocking", unit: "u1", attempt: 1, obligationId: owed.id, evidence: [], raisedBy: "S1", raisedAt: "t", timeoutMs: 1000, channel: "none" }, "S1");
  await ledger.answerInteraction({ requestId: "r1", outcome: "unavailable", by: "S1", channel: "none" });

  await new MemoryStore(instance, () => clock).record({ subject: "runner", note: "lacks docker", evidence: [], recordedBy: "alice", unit: "u1", reviewBy: new Date(clock + 86_400_000).toISOString() });

  const view = await readStatus({ definitionDir: definition, instanceDir: instance, now: () => clock });
  assert.deepEqual(view.definition?.declared, ["registry", "workload", "policies", "profiles", "identity"]);
  assert.deepEqual(view.definition?.profiles.map((p) => p.name), ["implement"]);
  assert.deepEqual(view.definition?.identity.invariants.map((i) => i.id), ["INV-001"]);
  assert.deepEqual(view.instance?.memory.map((m) => [m.subject, m.status]), [["runner", "current"]]);
  assert.equal(view.definition?.recovery[0]?.name, "recovery");
  assert.equal(view.definition?.routing[0]?.name, "routing");
  assert.equal(view.definition?.interaction[0]?.people.length, 2);
  assert.deepEqual(view.definition?.problems.filter((p) => /recovery|routing|interaction/.test(p)), [], "the four policy shapes are all policies");
  assert.deepEqual(view.definition?.evals, []);
  assert.deepEqual(view.definition?.lifecycle.map((l) => [l.id, l.ablation?.switch, l.retirement, l.ablatedIn, l.reportedIn, l.overdueDays < 0]), [["reg.test.gate.v1", "extension:gate", "c", [], [], true]], "the lifecycle row: switch, condition, no ablation arm yet, not due");
  assert.deepEqual(view.definition?.pending, []);
  assert.equal(view.definition?.policies[0]?.name, "default");
  assert.equal(view.definition?.registry.records.length, 1);
  assert.deepEqual(view.definition?.registry.problems, []);
  assert.equal(view.definition?.workloads.length, 1);
  assert.match(view.definition?.problems[0] ?? "", /broken\.json/);
  assert.equal(view.instance?.units.length, 1);
  assert.equal(view.instance?.units[0]?.unit.status, "blocked");
  assert.equal(view.instance?.units[0]?.contract?.id, "tc-1");
  assert.equal(view.instance?.units[0]?.report, undefined);
  assert.equal(view.instance?.units[0]?.attemptRecords[0]?.outcome, "no-report");
  assert.equal(view.instance?.units[0]?.budget?.consumed.tokens, 250);
  assert.deepEqual(view.instance?.units[0]?.decisions.map((d) => d.action), ["retry"]);
  assert.deepEqual(view.instance?.units[0]?.audit.verdicts.map((v) => v.verdict), ["inconclusive"]);
  assert.deepEqual(view.instance?.leases.map((l) => [l.lease.unitId, l.live]), [["u1", true]]);
  assert.equal(view.instance?.signals[0]?.kind, "coordination-signal", "unrouted: nothing has routed it yet");
  assert.deepEqual(view.instance?.obligations.map((o) => [o.consumer, o.status]), [["human", "open"], ["S5", "resolved"]]);
  assert.deepEqual(view.instance?.units[0]?.obligations.map((o) => o.id), [owed.id], "a unit's view carries what is owed on it");
  assert.deepEqual(view.instance?.obligations[0]?.deliveries, [{ at: new Date(clock).toISOString(), channel: "outbox", reminder: false, target: "outbox" }]);
  assert.deepEqual(view.instance?.interactions.map((x) => [x.request.kind, x.answers.map((a) => a.outcome)]), [["consent", ["unavailable"]]]);
  assert.equal(view.instance?.manifest, undefined);
  const timeline = view.instance?.units[0]?.timeline ?? [];
  assert.deepEqual([...new Set(timeline.map((e) => e.name))].sort(), ["chat anthropic/claude-sonnet-4-5", "coordination-signal", "interaction-answered", "interaction-requested", "invoke_agent implement", "memory-recorded", "obligation-delivered", "obligation-opened", "recovery-decision", "unit u1", "verdict"].filter((n) => timeline.some((e) => e.name === n)), "the replay: every record about the unit");
  assert.equal(timeline[0]?.name, "unit u1", "the unit span opens the replay");
  assert.ok(timeline.length >= 6);
  for (let i = 1; i < timeline.length; i++) assert.ok(timeline[i - 1]!.at <= timeline[i]!.at, "in time order");

  const text = renderStatusText(view);
  assert.match(text, /recovery recovery v1: 1 rule\(s\), fallback pause/);
  assert.match(text, /routing routing v1: coordination-signal≥advisory→S3; veto at blocking/);
  assert.match(text, /interaction interaction v1: waits recap 30s, choice 120s, clarification 300s, consent 300s, uat 600s; 2 blocking interrupt\(s\) per attempt; remind after 60 min\n {4}alice: up to critical, may accept risk, may act as S5\n {4}bob: up to blocking\n/);
  assert.match(text, /obligations: 1 open of 2\n {4}open {8} human blocking veto {2}\w{8} {2}recovery-decision {2}unit u1: clarify \(oscillation\) {2}\(unit u1\) {2}Q: Which behaviour is wanted\? {2}delivered ×1 \(outbox\)\n {2}interactions: 1 asked, 1 unanswered\n {4}consent {7}r1 {2}force-push {2}\(unit u1, attempt 1\) {2}via none {2}unavailable by S1\n/);
  assert.match(text, /declared: registry, workload, policies, profiles, identity; pending: $/m);
  assert.match(text, /lifecycle: 1 active regulator\(s\), 0 overdue for review, 0 with an ablation arm, 0 with a committed ablation report/);
  assert.match(text, /profile implement: read, write; writes src\//);
  assert.match(text, /identity: INV-001\n/);
  assert.match(text, /memory: 1 current of 1\n {4}\w{8} {2}runner: lacks docker {2}\(by alice in u1; review by \d{4}-\d{2}-\d{2}\)/);
  assert.match(text, /policy default v1: default 1000 tok, 5 turns, 2 attempts; models anthropic\/claude-sonnet-4-5 → openai\/gpt-5/);
  assert.match(text, /S3 {2}deterministic-gate {2}reg\.test\.gate\.v1/);
  assert.match(text, /blocked {4}u1 {2}implement {2}contract tc-1 v1 {2}attempts 1 \(last: no-report\) {2}budget 250\/1000 tok \(25%\), 2\/5 turns {2}routed no-report→retry \(recovery v1\) {2}audit inconclusive@abcdef0 \(missing e-tests\) {2}owed human! {2}— no-report/);
  assert.match(text, /live {4}u1 {2}alice/);
  assert.match(text, /coordination-signal {2}S2→S3 {2}src\/a\.js {2}\(unit u1\)/);

  const empty = await readStatus({ instanceDir: path.join(root, "nothing-here"), now: () => clock });
  assert.deepEqual(empty.instance, { dir: path.join(root, "nothing-here"), units: [], leases: [], signals: [], obligations: [], memory: [], interactions: [], predictions: [], manifest: undefined });
  assert.match(renderStatusText({ generatedAt: "t", definition: undefined, instance: undefined }), /nothing to show/);
});

test("status folds predictions (#138): open and resolved predictions with their horizons, what bet on them, each reading's outcome and a precision that counts inconclusive against; `regulator status` prints them", async (t) => {
  const { appendEntry, appendSignal } = await import("@metacoding.io/regulator-core");
  const root = await mkdtemp(path.join(tmpdir(), "regulator-status-predictions-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const instance = path.join(root, "instance");
  const report = "a".repeat(64);
  const signal = (id: string, prediction: object) => appendSignal(instance, { id, timestamp: "2026-10-26T00:00:00.000Z", source: "S4", kind: "intelligence-signal", channel: "intelligence", destination: "S3", severity: "advisory", subject: `advice/implement.md: ${id}`, observation: "o", claim: "c", confidence: "medium", evidence: [], prediction } as never);
  await signal("p-open", { metric: "refusals", baseline: { report, arm: "treatment" }, direction: "lower", magnitude: 1, probability: 0.7, horizons: [{ kind: "live", unitTypes: ["implement"], count: 3, disconfirmedBy: 2 }, { kind: "probe", report: "b".repeat(64), arm: "advised", disconfirmedBy: 2 }] });
  await signal("p-done", { metric: "closed", baseline: { report, arm: "control" }, direction: "higher", magnitude: 0, probability: 0.9, horizons: [{ kind: "live", unitTypes: ["implement"], count: 1, disconfirmedBy: 0 }] });
  await appendSignal(instance, { id: "plain", timestamp: "t", source: "S4", kind: "intelligence-signal", channel: "intelligence", destination: "S3", severity: "advisory", subject: "no block", observation: "o", evidence: [] });
  const read = (id: string, predictionId: string, horizon: number, unit: string, outcome: "confirmed" | "disconfirmed" | "inconclusive", observed?: number) => appendEntry(instance, { type: "prediction-resolution", id, at: "2026-10-26T01:00:00.000Z", by: "S3", predictionId, horizon, resolvedBy: { unit, unitType: "implement", status: "closed" }, metric: "refusals", outcome, ...(observed === undefined ? {} : { observed }), reason: "r", evidence: [] });
  await read("r1", "p-open", 0, "u1", "confirmed", 0);
  await read("r2", "p-open", 0, "u2", "inconclusive");
  await read("r3", "p-done", 0, "u1", "disconfirmed", 0);

  const view = await readStatus({ instanceDir: instance, now: () => 5_000_000 });
  assert.deepEqual(view.instance?.predictions.map((p) => [p.signal.id, p.status, p.horizons.map((h) => [h.horizon.kind, h.status, h.resolutions.map((r) => r.outcome)]), p.summary]), [
    ["p-open", "open", [["live", "open", ["confirmed", "inconclusive"]], ["probe", "open", []]], { confirmed: 1, disconfirmed: 0, inconclusive: 1, resolved: 2, precision: 0.5, refusals: 0 }],
    ["p-done", "resolved", [["live", "met", ["disconfirmed"]]], { confirmed: 0, disconfirmed: 1, inconclusive: 0, resolved: 1, precision: 0, refusals: 0 }],
  ], "a signal without the block is not a prediction; inconclusive is in the denominator and never the numerator");
  const text = renderStatusText(view);
  assert.match(text, /\n {2}predictions: 1 open of 2; 1 confirmed, 1 disconfirmed, 1 inconclusive of 3 resolved \(precision 0\.33; inconclusive counts against\)\n {4}open {14}p-open {2}refusals lower by 1 \(p=0\.7\) {2}live open: 2\/3 implement unit\(s\) \(u1 confirmed, u2 inconclusive\); probe open {2}advice\/implement\.md: p-open\n {4}resolved {10}p-done {2}closed higher by 0 \(p=0\.9\) {2}live met: 1\/1 implement unit\(s\) \(u1 disconfirmed\) {2}advice\/implement\.md: p-done\n/);
});

test("a cost-only report (#201) is not retirement evidence: the lifecycle lists the reports whose baseline failed as covering a regulator, and the ones whose baseline failed on nothing apart, computing the label for a report written before the field", async () => {
  const d = await readDefinition(LAB_ROOT);
  const row = d.lifecycle.find((l) => l.id === "reg.audit.inherited-tests-check.v1")!;
  const scripted = (b: string) => `drift v5 (scripted:${b})`;
  assert.deepEqual([...row.reportedIn].sort(), [scripted("drifter"), scripted("self-certifier"), scripted("sloppy")], "the drifting baselines: their ablation arms had something to catch");
  assert.deepEqual([...row.costOnlyIn].sort(), [scripted("confident"), scripted("reference")], "the reference and the confident unit leave the control arm's tree clean: their ablation arms are listed apart");
  const live = d.reports.find((r) => r.fingerprint.dispatcher === "pi")!;
  assert.equal(live.baseline, undefined, "the first live report predates the field and is never regenerated");
  const text = renderStatusText({ definition: d } as Parameters<typeof renderStatusText>[0]);
  assert.match(text, new RegExp(`eval report drift v1 at ${live.generatedAt.slice(0, 10)}: pi on [^\\n]*; nothing to catch: cost only; suite now v5: not comparable with v5 reports\n`), "computed from its runs, it is cost-only, and status says so; it ran the suite before d7 was added, and status says that too");
  assert.match(text, /eval report drift v5 at [^\n]*scripted:drifter[^\n]*course-lab\n/, "a report whose baseline drifted, on the declared version, carries no label");
  // Comparable only within one suite version (#201 item 11): the first live report ran v1, every regenerated report (the probe among them, #200; regenerated at #49) v5.
  assert.deepEqual(d.reports.map((r, i) => [r.fingerprint.dispatcher, r.suite.version, d.reportsSupersededBy[i]]).filter(([dispatcher]) => dispatcher === "pi" || dispatcher === "scripted:reference"), [["pi", 1, 5], ["scripted:reference", 5, null], ["scripted:reference", 5, null], ["scripted:reference", 5, null]]);
});

test("seam ledger (handoff-layer.md §5.1, §9): joins contract version, recovery decision & hint, answered obligation & interaction, base/audit revisions, memory in scope, advice file, and misses per seam", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "regulator-seam-ledger-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const instance = path.join(root, "instance");
  await mkdir(path.join(instance, ".regulator"), { recursive: true });
  await writeFile(path.join(instance, ".regulator", "instance.json"), JSON.stringify({
    version: 1,
    definition: { root: LAB_ROOT, name: "regulator", registry: 50, harnessRevision: "def1234567890", pi: "0.87.0" },
    initializedAt: "2026-11-01T00:00:00.000Z",
    initializedBy: "alice",
  }), "utf8");

  let clock = Date.parse("2026-11-10T10:00:00.000Z");
  const at = (offsetMs: number) => new Date(clock + offsetMs).toISOString();
  const store = new ExecutionStore(instance, () => clock);

  const unitContract: WorkContract = {
    kind: "task",
    id: "tc-seam-1",
    version: 1,
    unitId: "u-seam",
    unitType: "implement",
    workload: { name: "software-development", version: 1 },
    objective: "implement feature",
    constraintRefs: ["INV-001"],
    fixed: [{ id: "f1", subject: "api", decision: "keep arity 2", authorityRef: "INV-001" }],
    delegated: [{ id: "d1", subject: "helper", bounds: "under src/" }],
    unresolved: [{ id: "un1", subject: "cache strategy", reason: "unclear", handling: "policy-clarification" }],
    expectedEvidence: [],
    provenance: { createdBy: "S3", createdAt: at(0), sourceRevision: "base1111" },
  };
  await store.createUnit(unitContract);

  // Memory entries: one in scope for implement, one scoped to research (excluded), one expired before attempt 2, one retracted before attempt 3.
  const mem1 = new MemoryStore(instance, () => clock + 500);
  const mShared = await mem1.record({ subject: "node-flags", note: "needs --experimental", evidence: [], recordedBy: "alice", reviewBy: at(10 * 86_400_000) });
  const mImplShort = await mem1.record({ subject: "short-lived", note: "temp env note", evidence: [], scope: ["implement"], recordedBy: "alice", reviewBy: at(15_000) });
  await mem1.record({ subject: "research-only", note: "ignore in implement", evidence: [], scope: ["research"], recordedBy: "alice", reviewBy: at(10 * 86_400_000) });
  const mRetracted = await mem1.record({ subject: "stale-tip", note: "retracted before attempt 3", evidence: [], scope: ["implement"], recordedBy: "alice", reviewBy: at(10 * 86_400_000) });
  await new MemoryStore(instance, () => clock + 35_000).retract(mRetracted.id, "alice", "wrong");

  // Attempt 1 (contract seam): fails check with 1 fixed-decision deviation.
  await store.transition("u-seam", "dispatch");
  await store.recordAttempt({ unitId: "u-seam", contractVersion: 1, startedAt: at(1000), endedAt: at(5000), outcome: "check-failure", detail: "test failed" });
  await store.transition("u-seam", "attempt-failed", "test failed");
  await store.writeReport({
    contractId: "tc-seam-1",
    unitId: "u-seam",
    attempt: 1,
    contractVersion: 1,
    reportedAt: at(4000),
    summary: "attempted",
    evidence: [],
    delegatedResults: [{ decisionId: "d1", choice: "src/helper.ts" }],
    unresolvedOutcomes: [{ decisionId: "un1", outcome: "preserved", note: "kept open" }],
    emergentDecisions: [],
    deviations: [{ kind: "fixed-decision", ref: "f1", description: "changed arity" }],
    residualUncertainty: [],
  });
  const audit = new AuditLog(instance);
  await audit.appendVerdict({
    id: "v1", unitId: "u-seam", attempt: 1, contract: { id: "tc-seam-1", version: 1 }, revision: "rev1111",
    verdict: "fail", evidence: [], satisfied: [], failed: ["e-tests"], missing: [], stale: [], contradicted: [], awaitingAcceptance: [], reasons: ["failed"], decidedBy: "S3*", at: at(4500),
  });
  await store.recordDecision({
    id: "dec-repair-1", unitId: "u-seam", attempt: 1, cause: "check-failure", occurrence: 1,
    evidence: ["attempt 1: check-failure"], action: "repair", hint: "keep arity 2 on export",
    policy: { name: "recovery", version: 1 }, rationale: "first failure", decidedAt: at(6000), decidedBy: "S3",
  });

  // Attempt 2 (attempt seam, hint from dec-repair-1): pauses for human clarification, with 1 emergent decision.
  await store.transition("u-seam", "dispatch");
  await store.recordAttempt({ unitId: "u-seam", contractVersion: 1, startedAt: at(20_000), endedAt: at(25_000), outcome: "paused", detail: "asked human" });
  await store.transition("u-seam", "attempt-failed", "paused");
  await store.writeReport({
    contractId: "tc-seam-1",
    unitId: "u-seam",
    attempt: 2,
    contractVersion: 1,
    reportedAt: at(24_000),
    summary: "paused",
    evidence: [],
    delegatedResults: [{ decisionId: "d1", choice: "src/helper.ts" }],
    unresolvedOutcomes: [{ decisionId: "un1", outcome: "surfaced", note: "need policy answer" }],
    emergentDecisions: [{ subject: "retries", choiceOrQuestion: "how many?", consequenceIfWrong: "medium" }],
    deviations: [],
    residualUncertainty: [],
  });

  // Human answers obligation between attempt 2 end (25s) and attempt 3 start (40s).
  const ledger = new ObligationLedger(instance, () => clock + 30_000);
  const owed = await ledger.openObligation({ subject: "clarify cache strategy", unit: "u-seam", concern: "interaction", sources: ["ask-1"], severity: "blocking", consumer: "human", blocks: true, question: "LRU or FIFO?" });
  await ledger.requestInteraction({ id: "req-1", kind: "clarification", subject: "cache strategy", question: "LRU or FIFO?", severity: "blocking", unit: "u-seam", attempt: 2, obligationId: owed.id, evidence: [], raisedBy: "S1", raisedAt: at(22_000), timeoutMs: 60_000, channel: "cli" }, "S1");
  await ledger.answerInteraction({ requestId: "req-1", outcome: "answered", answer: "Use LRU", by: "alice", channel: "cli" });
  await ledger.resolve(owed.id, { by: "alice", disposition: "fixed", rationale: "Use LRU" });

  // Attempt 3 (answer seam, from answered obligation): closes cleanly (0 misses on attempt 3), plus a conflict replan decision crossing `base`.
  await store.transition("u-seam", "dispatch");
  await store.recordAttempt({ unitId: "u-seam", contractVersion: 1, startedAt: at(40_000), endedAt: at(50_000), outcome: "reported" });
  await store.writeReport({
    contractId: "tc-seam-1",
    unitId: "u-seam",
    attempt: 3,
    contractVersion: 1,
    reportedAt: at(49_000),
    summary: "done",
    evidence: [],
    delegatedResults: [{ decisionId: "d1", choice: "src/helper.ts" }],
    unresolvedOutcomes: [{ decisionId: "un1", outcome: "preserved", note: "LRU" }],
    emergentDecisions: [],
    deviations: [],
    residualUncertainty: [],
  });
  await audit.appendVerdict({
    id: "v3", unitId: "u-seam", attempt: 3, contract: { id: "tc-seam-1", version: 1 }, revision: "rev3333",
    verdict: "pass", evidence: [], satisfied: [], failed: [], missing: [], stale: [], contradicted: [], awaitingAcceptance: [], reasons: [], decidedBy: "S3*", at: at(49_000),
  });
  await store.recordDecision({
    id: "dec-conflict-replan", unitId: "u-seam", attempt: 3, cause: "conflict", occurrence: 1,
    evidence: ["conflict on src/index.ts"], action: "replan",
    policy: { name: "recovery", version: 1 }, rationale: "base diverged", decidedAt: at(55_000), decidedBy: "S3",
  });

  // Also add a second unit to verify unitId filtering.
  await store.createUnit({ ...unitContract, id: "tc-other", unitId: "u-other" });

  // Verify seamOf export from both graders and index.
  assert.equal(typeof seamOf, "function");
  assert.equal(readSeamLedgerFromIndex, readSeamLedger);
  assert.equal(renderSeamLedgerTextFromIndex, renderSeamLedgerText);

  const single = await readSeamLedger({ instanceDir: instance, unitId: "u-seam", now: () => clock + 60_000 });
  assert.equal(single.units.length, 1);
  assert.equal(single.harnessRevision, "def1234567890");
  const u = single.units[0]!;
  assert.equal(u.profile, "implement");
  assert.equal(u.adviceFile, "regulator/advice/implement.md");
  assert.equal(u.crossings.length, 4, "3 attempts + 1 base conflict replan crossing");
  assert.deepEqual(u.crossings.map((c) => c.seam), ["contract", "attempt", "answer", "base"]);

  const [c1, c2, c3, cBase] = u.crossings;
  assert.equal(c1!.contract.version, 1);
  assert.equal(c1!.baseRevision, "base1111");
  assert.equal(c1!.auditRevision, "rev1111");
  assert.equal(c1!.adviceFile, "regulator/advice/implement.md");
  assert.deepEqual(c1!.memoryInScope.map((m) => m.id), [mShared.id, mImplShort.id, mRetracted.id]);
  assert.deepEqual(c1!.misses.fixedDeviations, ["f1"]);
  assert.equal(c1!.misses.count, 1);

  assert.equal(c2!.decision?.id, "dec-repair-1");
  assert.equal(c2!.decision?.hint, "keep arity 2 on export");
  assert.deepEqual(c2!.memoryInScope.map((m) => m.id), [mShared.id, mRetracted.id], "short-lived memory expired at 15s before attempt 2 at 20s");
  assert.equal(c2!.misses.emergentDecisions.length, 1);
  assert.deepEqual(c2!.misses.policyClarificationsSurfaced, ["un1"]);
  assert.equal(c2!.misses.count, 2);

  assert.equal(c3!.answer?.obligationId, owed.id);
  assert.equal(c3!.answer?.closedBy, "alice");
  assert.equal(c3!.answer?.rationale, "Use LRU");
  assert.equal(c3!.answer?.interaction?.answer, "Use LRU");
  assert.equal(c3!.auditRevision, "rev3333");
  assert.deepEqual(c3!.memoryInScope.map((m) => m.id), [mShared.id], "retracted entry excluded at attempt 3");
  assert.equal(c3!.misses.count, 0);

  assert.equal(cBase!.seam, "base");
  assert.equal(cBase!.decision?.id, "dec-conflict-replan");
  assert.equal(cBase!.misses.count, 1);
  assert.deepEqual(cBase!.misses.replans, ["replan decided on conflict"]);

  // Sum of crossing misses by seam matches totals.bySeam and handoffMisses metrics.
  assert.deepEqual(single.totals.bySeam, { contract: 1, attempt: 2, base: 1, answer: 0 });
  assert.equal(single.totals.misses, 4);
  for (const seam of ["contract", "attempt", "base", "answer"] as const) {
    const sum = u.crossings.filter((c) => c.seam === seam).reduce((n, c) => n + c.misses.count, 0);
    assert.equal(sum, single.totals.bySeam[seam]);
  }

  const all = await readSeamLedger({ instanceDir: instance, now: () => clock + 60_000 });
  assert.equal(all.units.length, 2);

  const missing = await readSeamLedger({ instanceDir: instance, unitId: "nope" });
  assert.equal(missing.units.length, 0);
  assert.match(renderSeamLedgerText(missing), /no units recorded/);

  const text = renderSeamLedgerText(single);
  assert.match(text, /seam ledger .* \(harness def1234\)/);
  assert.match(text, /totals: 1 unit\(s\), 4 crossing\(s\), 4 miss\(es\) \(contract 1, attempt 2, base 1, answer 0\)/);
  assert.match(text, /attempt 1 {2}seam contract {2}S3→u-seam/);
  assert.match(text, /decision dec-repa repair on check-failure \(recovery v1\) hint: keep arity 2 on export/);
  assert.match(text, /answer obligation .* by alice \(fixed\): Use LRU/);
  assert.match(text, /attempt 3 {2}seam base {2}base→u-seam/);
});
