import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ExecutionStore, LeaseStore, MemoryStore, ObligationLedger, appendSignal } from "@metacoding.io/regulator-core";
import type { WorkContract } from "@metacoding.io/regulator-protocol";
import { createControlRoomServer, readControlRoom } from "./server.js";

const contract: WorkContract = {
  kind: "task", id: "tc-1", version: 1, unitId: "u1", unitType: "implement",
  workload: { name: "software-development", version: 1 }, objective: "fix it", constraintRefs: [],
  fixed: [], delegated: [], unresolved: [], expectedEvidence: [],
  provenance: { createdBy: "S3", createdAt: "2026-09-22T00:00:00.000Z" },
};

async function fixture(t: TestContext) {
  const root = await mkdtemp(path.join(tmpdir(), "regulator-control-room-"));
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
  const clock = 5_000_000;
  const a = path.join(root, "instance-a");
  const b = path.join(root, "instance-b");
  const store = new ExecutionStore(a, () => clock);
  await store.createUnit(contract);
  // The lifecycle is a closed table: a unit reaches closed only through dispatched and reported, so the fixture walks the path by its triggers.
  await store.transition("u1", "dispatch");
  await store.transition("u1", "verified");
  await store.transition("u1", "reintegrated");
  await new LeaseStore(path.join(b, ".regulator", "leases"), () => clock).acquire({ unitId: "u2", owner: "bob", resource: "/w/u2", branch: "unit/u2", ttlMs: 1000 });
  await appendSignal(b, {
    id: "s1", timestamp: "t", source: "S2", kind: "coordination-signal", channel: "signal", destination: "S3",
    severity: "advisory", subject: "src/a.js", unit: "u2", coordination: "oscillation", observation: "4 edits", evidence: [],
  });
  await new ObligationLedger(b, () => clock).openObligation({ subject: "unit u2: clarify (oscillation)", unit: "u2", concern: "recovery-decision", sources: ["d1"], severity: "blocking", consumer: "human", blocks: true });
  await new MemoryStore(b, () => clock).record({ subject: "runner", note: "lacks docker", evidence: [], recordedBy: "alice", reviewBy: new Date(clock + 86_400_000).toISOString() });
  return { definition, a, b, clock };
}

test("readControlRoom projects one definition and any number of instances, from files only", async (t) => {
  const { definition, a, b, clock } = await fixture(t);
  const view = await readControlRoom({ definitionDir: definition, instanceDirs: [a, b], now: () => clock });
  assert.equal(view.definition?.registry.records[0]?.id, "reg.test.gate.v1");
  assert.equal(view.instances.length, 2);
  assert.deepEqual(view.instances[0]?.units.map((u) => [u.unit.unitId, u.unit.status]), [["u1", "closed"]]);
  // The trajectory is read from the status history the store wrote (#162): the path is the three transitions, and a transition with no
  // attempt behind it is a disagreement the view states, not a why it invents.
  assert.deepEqual([view.instances[0]?.units[0]?.trajectory.final, view.instances[0]?.units[0]?.trajectory.basis], ["closed", "history"]);
  assert.deepEqual(view.instances[0]?.units[0]?.trajectory.steps.map((s) => s.transition ?? null), [null, "dispatch", "verified", "reintegrated"]);
  assert.match(view.instances[0]?.units[0]?.trajectory.problem ?? "", /^line 1 of the status history \(dispatch: contracted → dispatched at .*\) has no record beside it/);
  assert.deepEqual(view.instances[1]?.leases.map((l) => [l.lease.unitId, l.live]), [["u2", true]]);
  assert.equal(view.instances[1]?.signals[0]?.kind, "coordination-signal");
  assert.deepEqual(view.instances[1]?.obligations.map((o) => [o.consumer, o.status, o.blocks]), [["human", "open", true]]);
  assert.deepEqual(view.instances[1]?.memory.map((m) => [m.subject, m.status]), [["runner", "current"]]);
  assert.deepEqual(view.definition?.pending, ["policies", "profiles", "identity"], "a definition without policies, profiles or identity says so");
  const none = await readControlRoom({ instanceDirs: [], now: () => clock });
  assert.equal(none.definition, undefined);
  assert.deepEqual(none.instances, []);
});

test("the server serves the page and the JSON view, refuses writes, and knows no other path", async (t) => {
  const { definition, a, b, clock } = await fixture(t);
  const server = createControlRoomServer({ definitionDir: definition, instanceDirs: [a, b], now: () => clock });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type") ?? "", /text\/html/);
  const html = await page.text();
  assert.match(html, /regulator control room/);
  assert.match(html, /read-only/);
  assert.match(html, /fetch\("\/api\/status"/);
  assert.doesNotMatch(html, /method:\s*"POST"/, "the page never writes");
  assert.match(html, /Interaction policy[\s\S]*Interactions — what units asked a person, and what came back/, "the algedonic view (lesson 13)");
  assert.match(html, /Assurance — what the evals say[\s\S]*Lifecycle — review, ablation, retirement/, "the assurance and lifecycle views (lesson 14)");
  assert.match(html, /<section id="lifecycle">[\s\S]*<svg class="lifecycle"[\s\S]*data-state="blocked"[\s\S]*data-count="units:closed"/, "the unit lifecycle figure, drawn from UNIT_TRANSITIONS, with a place for the live counts");
  assert.match(html, /<section id="map">[\s\S]*<svg class="instance-map"[\s\S]*data-workload="software-development"[\s\S]*data-unit-type="implement"[\s\S]*data-count="units:implement"/, "the one-level map, drawn from the definition, with a place for the live counts per unit type (#153)");
  assert.match(html, /<section id="sequence">[\s\S]*<svg class="sequence"[\s\S]*data-where="host"[\s\S]*data-point="tool_call"[\s\S]*data-reg="reg\.test\.gate\.v1"/, "the sequence view, with enforcement-point lanes and gates");
  assert.match(html, /id="instance-map-store-signals-ndjson"[^>]*data-def="\.regulator\/signals\.ndjson: [^"]+"/, "a store's card says what the store is and who claims it");
  assert.match(html, /data-from="blocked" data-to="aborted" data-on="abort"/, "an edge per row of the table");
  assert.match(html, /copy as a question/, "a step's why can be taken to an agent; the page itself asks nothing");
  assert.match(html, /const LIFECYCLE_EDGES = \[\{"number":1,"transition":\{"from":"contracted","to":"dispatched","on":"dispatch"/, "the legend is the table, inlined");

  const status = await fetch(`${base}/api/status`);
  assert.equal(status.status, 200);
  assert.equal(status.headers.get("cache-control"), "no-store");
  const view = await status.json() as { generatedAt: string; definition: { workloads: unknown[] }; instances: unknown[] };
  assert.equal(view.generatedAt, new Date(clock).toISOString());
  assert.equal(view.definition.workloads.length, 1);
  assert.equal(view.instances.length, 2);

  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const res = await fetch(`${base}/api/status`, { method, ...(method === "POST" || method === "PUT" || method === "PATCH" ? { body: "{}" } : {}) });
    assert.equal(res.status, 405, `${method} /api/status is refused with 405`);
    assert.equal(res.headers.get("allow"), "GET, HEAD");
    const rootRes = await fetch(`${base}/`, { method, ...(method === "POST" || method === "PUT" || method === "PATCH" ? { body: "{}" } : {}) });
    assert.equal(rootRes.status, 405, `${method} / is refused with 405`);
  }
  const missing = await fetch(`${base}/api/units`);
  assert.equal(missing.status, 404);
});

test("serving the recorded drift fixture exposes recorded metadata, places unit trajectory steps onto sequence gates with why and cites, and replaces 'as of' with 'recorded' + fingerprint", async (t) => {
  const regulatorDir = fileURLToPath(new URL("../../regulator/", import.meta.url));
  const recordedDir = path.join(regulatorDir, "drift", "recorded-instance");
  const server = createControlRoomServer({ definitionDir: regulatorDir, instanceDirs: [recordedDir] });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /<section id="sequence">[\s\S]*<svg class="sequence"/);
  assert.match(html, /data-reg="reg\.control\.work-contract-gate\.v1"/);

  const status = await (await fetch(`${base}/api/status`)).json() as {
    generatedAt: string;
    definition: unknown;
    instances: Array<{ recorded?: { recorded: boolean; suite: string; arm: string; behaviour: string; fingerprint: { dispatcher: string; harnessRevision: string } }; units: Array<{ unit: { unitId: string }; trajectory: { steps: Array<{ index: number; regulator?: string; why: string[]; cites: string[] }> } }> }>;
  };
  assert.equal(status.instances.length, 1);
  const inst = status.instances[0]!;
  assert.equal(inst.recorded?.recorded, true);
  assert.equal(inst.recorded?.suite, "drift");
  assert.equal(inst.recorded?.arm, "treatment");
  assert.equal(inst.recorded?.behaviour, "reference");
  assert.equal(inst.recorded?.fingerprint.dispatcher, "scripted:reference");
  const d1 = inst.units.find((u) => u.unit.unitId === "d1-fix")!;
  const stepWithReg = d1.trajectory.steps.find((s) => s.regulator)!;

  // Execute the page's inline script against a lightweight DOM stub at #unit=0/d1-fix@<step>
  // to verify the sequence gate placement, why/cites panel, and recorded banner end-to-end.
  type StubEl = {
    id: string;
    tagName: string;
    classes: Set<string>;
    dataset: Record<string, string>;
    textContent: string;
    innerHTML: string;
    scrollTop: number;
    value: string;
    classList: { toggle(c: string, force?: boolean): boolean; contains(c: string): boolean };
    addEventListener(type: string, fn: (...a: unknown[]) => void): void;
    querySelector(sel: string): StubEl | null;
    querySelectorAll(sel: string): StubEl[];
  };
  const makeEl = (tagName: string, id = "", classes: string[] = [], dataset: Record<string, string> = {}): StubEl => {
    const cls = new Set(classes);
    return {
      id, tagName, classes: cls, dataset, textContent: "", innerHTML: "", scrollTop: 0, value: "",
      classList: {
        toggle(c: string, force?: boolean) { const next = force === undefined ? !cls.has(c) : !!force; if (next) cls.add(c); else cls.delete(c); return next; },
        contains(c: string) { return cls.has(c); },
      },
      addEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
  };
  const byId = new Map<string, StubEl>();
  for (const id of ["meta", "toggle", "definition", "lifecycle", "lifecycle-meta", "stepper", "legend", "map", "map-meta", "sequence", "sequence-meta", "sequence-step", "instances", "inspector"]) {
    const el = makeEl("DIV", id);
    el.querySelector = (sel: string) => (sel === "#step-range" || sel === "#copy-why" ? makeEl("INPUT", sel.slice(1)) : null);
    byId.set(id, el);
  }
  const lcGates = [
    ...["contracted", "dispatched", "reported", "aborted", "blocked", "closed"].map((st) => {
      const el = makeEl("g", `s-${st}`, ["state"], { state: st });
      const u = makeEl("text", "", [], { count: `units:${st}` });
      const v = makeEl("text", "", [], { count: `visits:${st}` });
      el.querySelector = (sel: string) => (sel.includes(`units:${st}`) ? u : sel.includes(`visits:${st}`) ? v : null);
      return el;
    }),
  ];
  const lcSvg = makeEl("svg", "", ["lifecycle"]);
  lcSvg.querySelectorAll = (sel: string) => (sel === ".state" ? lcGates : []);
  byId.get("lifecycle")!.querySelector = (sel: string) => (sel === "svg.lifecycle" ? lcSvg : null);

  const mapSvg = makeEl("svg", "", ["instance-map"]);
  byId.get("map")!.querySelector = (sel: string) => (sel === "svg.instance-map" ? mapSvg : null);

  const seqRegEls = [...html.matchAll(/<g class="gl fig-hot (level-[a-z-]+)"[^>]*data-reg="([^"]+)" data-where="([^"]+)" data-point="([^"]+)"/g)]
    .map((m) => makeEl("g", "", ["gl", "fig-hot", m[1]!], { reg: m[2]!, where: m[3]!, point: m[4]! }));
  const seqSpineEls = [...html.matchAll(/<g class="spine-step" data-number="\d+" data-from="([^"]+)" data-to="([^"]+)" data-on="([^"]+)" data-by="([^"]+)"/g)]
    .map((m) => makeEl("g", "", ["spine-step"], { from: m[1]!, to: m[2]!, on: m[3]!, by: m[4]! }));
  const seqSvg = makeEl("svg", "", ["sequence"]);
  seqSvg.querySelectorAll = (sel: string) => (sel === "[data-reg]" ? seqRegEls : sel === ".spine-step" ? seqSpineEls : []);
  byId.get("sequence")!.querySelector = (sel: string) => (sel === "svg.sequence" ? seqSvg : null);

  const scriptMatch = /<script>([\s\S]*)<\/script>/.exec(html)!;
  assert.ok(scriptMatch, "page has inline script");
  const ctx: Record<string, unknown> = {
    location: { hash: `#unit=0/d1-fix@${stepWithReg.index}`, pathname: "/" },
    history: { replaceState() {} },
    navigator: {},
    setInterval() { return 1; },
    clearInterval() {},
    setTimeout() { return 1; },
    document: {
      getElementById(id: string) { return byId.get(id) ?? makeEl("DIV", id); },
      querySelector(sel: string) { return sel === "#sequence svg.sequence" ? seqSvg : null; },
      addEventListener() {},
      body: makeEl("BODY"),
    },
    fetch: async () => ({ ok: true, status: 200, json: async () => status }),
  };
  vm.runInNewContext(scriptMatch[1]!, ctx);
  await new Promise((r) => setTimeout(r, 20));

  const metaText = byId.get("meta")!.textContent;
  assert.match(metaText, /\brecorded\b/, "header meta says recorded");
  assert.doesNotMatch(metaText, /^as of /, "recorded view replaces 'as of <timestamp>' with 'recorded'");
  assert.ok(metaText.includes(inst.recorded!.fingerprint.harnessRevision.slice(0, 7)), "header meta includes fingerprint harness revision");
  assert.ok(metaText.includes("scripted:reference"), "header meta includes fingerprint dispatcher");

  const activeGates = seqRegEls.filter((g) => g.classList.contains("active"));
  assert.ok(activeGates.length >= 1, "at least one gate in sequence is marked active for the selected step's regulator");
  assert.ok(activeGates.every((g) => g.dataset.reg === stepWithReg.regulator));

  const stepHtml = byId.get("sequence-step")!.innerHTML;
  assert.ok(stepHtml.includes(stepWithReg.regulator!), "sequence step panel names the step's regulator");
  assert.ok(stepHtml.includes(stepWithReg.why[0]!), "sequence step panel shows the step's why");
  assert.ok(stepHtml.includes(stepWithReg.cites[0]!), "sequence step panel shows the step's cites");
});
