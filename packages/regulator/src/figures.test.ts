import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { DEFINITION_WRITERS, ENFORCEMENT_POINTS, INSTANCE_STORES, MechanismLevelSchema, UNIT_TRANSITIONS, UnitStatusSchema } from "@metacoding.io/regulator-protocol";
import { checkDefinition, unitTrajectory } from "@metacoding.io/regulator-core";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIGURES, MECHANISM_LEVELS, instanceMapFragment, lifecycleEdges, lifecycleFragment, mechanismLevelLegend, renderInstanceMapFigure, renderLifecycleFigure, renderSequenceFigure, sequenceFragment } from "./figures.js";
import { readDefinition, readStatus } from "./status.js";

/** The lab's own definition: this package's directory. */
const LAB = fileURLToPath(new URL("../", import.meta.url));

const statuses = UnitStatusSchema.anyOf.map((s) => s.const as string);

test("the lifecycle figure is drawn from UNIT_TRANSITIONS: one node per status, one numbered edge per pair, waiting edges dashed", () => {
  const svg = renderLifecycleFigure();
  for (const s of statuses) {
    assert.match(svg, new RegExp(`<g class="state[^"]*"[^>]*data-state="${s}"`), `a node for ${s}`);
    assert.match(svg, new RegExp(`data-count="units:${s}"`), `a count line for ${s}`);
  }
  const pairs = new Set(UNIT_TRANSITIONS.map((t) => `${t.from}->${t.to}`));
  assert.equal((svg.match(/<g class="edge/g) ?? []).length, pairs.size, "one edge per pair the table joins");
  for (const t of UNIT_TRANSITIONS) assert.match(svg, new RegExp(`data-from="${t.from}" data-to="${t.to}" data-on="[^"]*\\b${t.on}\\b`), `an edge carries ${t.on}`);
  const edges = lifecycleEdges();
  assert.deepEqual(edges.map((e) => e.number), UNIT_TRANSITIONS.map((_, i) => i + 1), "numbered in table order");
  const selfLoop = /<g class="edge[^"]*"[^>]*data-from="blocked" data-to="blocked"[^>]*data-numbers="([^"]+)"/.exec(svg);
  assert.ok(selfLoop, "the self-loop on blocked");
  assert.equal(selfLoop[1]!.split(" ").length, UNIT_TRANSITIONS.filter((t) => t.from === "blocked" && t.to === "blocked").length, "every row on the pair is numbered on the one edge");
  assert.match(svg, /class="edge waits[^"]*"[^>]*data-from="blocked" data-to="reported"/, "a re-audit waits on something outside the loop");
  assert.match(svg, /class="edge gl fig-hot level-type"[^>]*data-from="dispatched" data-to="reported"/, "verification is the loop's own");
  assert.doesNotMatch(svg, /<script/, "a figure is a picture");
});

test("the figure is its fragment, wrapped: a <g> with the figure's id, its own defs under that prefix, and a viewBox a frame can scale by", () => {
  const fragment = lifecycleFragment();
  assert.equal(fragment.id, "unit-lifecycle");
  assert.ok(fragment.markup.startsWith(`<g id="unit-lifecycle" class="lifecycle-fragment" data-viewbox="0 0 800 480">`), "the fragment is one group, naming its coordinate space");
  assert.ok(fragment.markup.endsWith("</g>"));
  assert.deepEqual(fragment.viewBox, { width: 800, height: 480 });
  assert.match(fragment.markup, /<defs><marker id="unit-lifecycle-arrow"/, "the marker lives inside the fragment, under its prefix");
  assert.doesNotMatch(fragment.markup, /url\(#(?!unit-lifecycle-)/, "every reference inside the fragment is to a prefixed id");
  assert.doesNotMatch(fragment.markup, /<svg/, "a fragment is not a document");
  const svg = renderLifecycleFigure();
  assert.ok(svg.includes(fragment.markup), "the whole figure embeds the fragment unchanged");
  assert.match(svg, /^<svg class="lifecycle" viewBox="0 0 800 480" role="img" aria-label="[^"]+" xmlns="http:\/\/www\.w3\.org\/2000\/svg">/);
  const other = lifecycleFragment({ id: "frame-instance" });
  assert.match(other.markup, /^<g id="frame-instance"/, "a frame may rename the fragment");
  assert.match(other.markup, /marker id="frame-instance-arrow"/, "and every id inside follows, so two fragments share a page without colliding");
  assert.doesNotMatch(other.markup, /unit-lifecycle/);
});

test("ids are stable because they come from the definition: a status per node, a pair of the table per edge, nothing from position or order", () => {
  const first = lifecycleFragment();
  const second = lifecycleFragment();
  assert.deepEqual(first.ids, second.ids, "two renders agree on every id");
  assert.equal(new Set(first.ids).size, first.ids.length, "no id is used twice");
  const pairs = new Set(UNIT_TRANSITIONS.map((t) => `${t.from}-${t.to}`));
  const stateIds = first.ids.filter((id) => id.startsWith("unit-lifecycle-state-")).map((id) => id.slice("unit-lifecycle-state-".length));
  const edgeIds = first.ids.filter((id) => id.startsWith("unit-lifecycle-edge-")).map((id) => id.slice("unit-lifecycle-edge-".length));
  assert.equal(stateIds.length + edgeIds.length, first.ids.length, "every id is a state or an edge");
  assert.deepEqual(new Set(stateIds), new Set(statuses), "the node ids are exactly the statuses");
  assert.deepEqual(new Set(edgeIds), pairs, "the edge ids are exactly the pairs the table joins");
  for (const id of first.ids) assert.match(first.markup, new RegExp(`id="${id}"`), `${id} is on an element`);
  assert.doesNotMatch(first.markup, /id="[^"]*\d{2,}[^"]*"/, "no id carries a coordinate or a counter");
});

test("every node and edge is a hotspot whose card is the table's own words", async () => {
  const definition = await readDefinition(LAB);
  const { markup } = lifecycleFragment({ docsBase: "https://docs.example", definition });
  const hotspots = markup.match(/<g class="(?:state|edge[^"]*) gl fig-hot level-[a-z-]+"[^>]*>/g) ?? [];
  assert.equal(hotspots.length, statuses.length + new Set(UNIT_TRANSITIONS.map((t) => `${t.from}->${t.to}`)).size, "one hotspot per node and per edge");
  for (const h of hotspots) {
    assert.match(h, /tabindex="0" role="button"/, "focusable, so the keyboard opens the card");
    assert.match(h, /data-label="[^"]+"/);
    assert.match(h, /data-def="[^"]*Level: type\./);
    assert.match(h, /data-href="https:\/\/docs\.example\/guide\/control-room#views"/, "the link goes to the page that states the mechanism, under the base the host asked for");
  }
  for (const t of UNIT_TRANSITIONS) {
    const edge = hotspots.find((h) => h.includes(`data-from="${t.from}" data-to="${t.to}"`))!;
    assert.ok(edge, `an edge for ${t.from} → ${t.to}`);
    const def = /data-def="([^"]*)"/.exec(edge)![1]!.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    assert.ok(def.includes(t.description), `the edge's card carries the row's description: ${t.on}`);
    assert.ok(def.includes(`by the loop's ${t.by}`), "and the loop step that takes it");
    if (!t.automatic) assert.ok(def.includes("after a decision outside the loop"), `${t.on} says it waits`);
  }
  const blocked = hotspots.find((h) => h.includes('data-state="blocked"'))!;
  const def = /data-def="([^"]*)"/.exec(blocked)![1]!;
  for (const t of UNIT_TRANSITIONS.filter((t) => t.to === "blocked")) assert.ok(def.includes(t.on), `the node's card names what enters it: ${t.on}`);
  assert.match(def, /Left by/, "and what leaves it");
  assert.match(def, /Limitation:/, "carries the first limitation when definition is provided");
  assert.match(markup, /class="fig-legend"/, "carries the shared mechanism level legend");
  assert.match(markup, /class="limitation-mark"/, "carries the limitation mark");
  assert.match(lifecycleFragment().markup, /data-href="\/guide\/control-room#views"/, "with no base the link is site-relative");
});

test("docs --write files every figure under the name the FIGURES list gives it", async () => {
  assert.deepEqual(FIGURES.map((f) => f.name), ["unit-lifecycle", "instance-map", "sequence"]);
  const definition = await readDefinition(LAB);
  assert.equal(FIGURES[0]!.render(definition), renderLifecycleFigure({ definition }));
  assert.equal(FIGURES[1]!.render(definition), renderInstanceMapFigure(definition));
  assert.equal(FIGURES[2]!.render(definition), renderSequenceFigure(definition));
});

test("the one-level map is drawn from the definition: a node per unit type of the workload, the carried files, the loop's steps, the checks the workload names, every store, and nothing hand-placed but the grid", async () => {
  const definition = await readDefinition(LAB);
  const fragment = instanceMapFragment(definition);
  const workload = definition.workloads.find((w) => w.name === "software-development")!;
  assert.match(fragment.markup, /^<g id="instance-map" class="instance-map-fragment" data-viewbox="0 0 720 432" data-workload="software-development">/);
  for (const u of workload.unitTypes) {
    assert.ok(fragment.ids.includes(`instance-map-unit-${u.name}`), `a node for ${u.name}`);
    const profile = definition.profiles.find((p) => p.name === u.profile)!;
    const node = new RegExp(`<g class="unit-type (s1|s4) gl fig-hot level-[a-z-]+" id="instance-map-unit-${u.name}"[^>]*data-unit-type="${u.name}"`).exec(fragment.markup);
    assert.ok(node, `${u.name} is drawn`);
    assert.equal(node![1], profile.tools.includes("report_intelligence") ? "s4" : "s1", `${u.name} is S4 iff its profile reports intelligence`);
    assert.match(fragment.markup, new RegExp(`data-count="units:${u.name}"`), `a count line for ${u.name}, for the control room`);
  }
  for (const store of INSTANCE_STORES) assert.ok(fragment.ids.some((id) => id.startsWith("instance-map-store-") && fragment.markup.includes(`>${store.name}<`)), `a hotspot for ${store.name}`);
  assert.equal(fragment.ids.filter((id) => id.startsWith("instance-map-store-")).length, INSTANCE_STORES.length, "one store hotspot per entry of the closed list");
  const s3 = /<g class="s3 gl fig-hot level-type" id="instance-map-s3"[^>]*data-def="([^"]*)"/.exec(fragment.markup)!;
  for (const step of ENFORCEMENT_POINTS.loop) assert.ok(s3[1]!.includes(step), `the loop's card names ${step}`);
  assert.match(s3[1]!, /Level: type\./);
  assert.match(s3[1]!, /Limitation:/);
  const checks = new Set(workload.unitTypes.flatMap((u) => u.checks.map((c) => (typeof c === "string" ? c : c.name))));
  const s3star = /<g class="s3star gl fig-hot level-deterministic-gate" id="instance-map-s3star"[^>]*data-def="([^"]*)"/.exec(fragment.markup)!;
  for (const c of checks) assert.ok(s3star[1]!.includes(c), `S3*'s card names ${c}`);
  const s5 = /<g class="s5 gl fig-hot level-[a-z-]+" id="instance-map-s5"[^>]*data-def="([^"]*)"/.exec(fragment.markup)!;
  for (const w of DEFINITION_WRITERS.filter((w) => w.instance)) assert.ok(s5[1]!.includes(w.instance!), `S5's card names ${w.instance}`);
  assert.match(fragment.markup, /id="instance-map-edge-report-intelligence"/, "the research unit's signal edge");
  assert.match(fragment.markup, /id="instance-map-edge-remember"/, "the remember edge");
  assert.match(fragment.markup, /class="fig-legend"/, "carries the shared mechanism level legend");
  assert.doesNotMatch(fragment.markup, /<script/);
});

test("the map's ids are stable and from the definition, every node and edge carries its card, and a workload the definition does not declare is refused", async () => {
  const definition = await readDefinition(LAB);
  const a = instanceMapFragment(definition);
  const b = instanceMapFragment(definition);
  assert.deepEqual(a.ids, b.ids);
  assert.equal(new Set(a.ids).size, a.ids.length);
  assert.doesNotMatch(a.markup, /id="[^"]*\d{2,}[^"]*"/, "no id carries a coordinate or a counter");
  const hotspots = a.markup.match(/<g class="[^"]*\bfig-hot\b[^"]*"[^>]*>/g) ?? [];
  assert.equal(hotspots.length, a.ids.length, "every id is a hotspot");
  for (const h of hotspots) {
    assert.match(h, /tabindex="0" role="button"/);
    assert.match(h, /data-label="[^"]+"/);
    assert.match(h, /data-def="[^"]*Level: [a-z-]+/);
    assert.match(h, /data-href="\/[a-z]/, "a site-relative link by default");
  }
  const other = instanceMapFragment(definition, { id: "frame-instance", docsBase: "https://docs.example", workload: "personal-finance" });
  assert.match(other.markup, /^<g id="frame-instance"[^>]*data-workload="personal-finance"/);
  assert.doesNotMatch(other.markup, /id="instance-map|url\(#instance-map/, "every id and reference follows the frame's prefix");
  assert.match(other.markup, /data-href="https:\/\/docs\.example\/concepts\/identity"/);
  assert.throws(() => instanceMapFragment(definition, { workload: "no-such-workload" }), /declares no workload "no-such-workload"/);
  const svg = renderInstanceMapFigure(definition);
  assert.ok(svg.startsWith(`<svg class="instance-map" viewBox="0 0 720 432" role="img"`));
  assert.ok(svg.includes(a.markup), "the figure is the fragment, wrapped");
});

test("mechanismLevelLegend renders all levels directly from MechanismLevelSchema plus a limitation mark indicator", () => {
  const schemaLevels = (MechanismLevelSchema.anyOf as ReadonlyArray<{ const: string }>).map((s) => s.const);
  assert.deepEqual(MECHANISM_LEVELS, schemaLevels);
  const legend = mechanismLevelLegend();
  assert.match(legend, /^<g class="fig-legend"/);
  for (const lvl of schemaLevels) {
    assert.match(legend, new RegExp(`class="legend-item level-${lvl}"`), `legend item for ${lvl}`);
    assert.ok(legend.includes(`>${lvl}</text>`), `legend label for ${lvl}`);
  }
  assert.match(legend, /class="legend-limitation"[\s\S]*class="limitation-mark"[\s\S]*limitation stated/);
});

test("sequenceFragment draws lanes from ENFORCEMENT_POINTS, points in order, UNIT_TRANSITIONS spine, active gates with level classes and limitation marks, and refuses unplaced points", async () => {
  const definition = await readDefinition(LAB);
  const a = sequenceFragment(definition);
  const b = sequenceFragment(definition);
  assert.equal(a.id, "unit-sequence");
  assert.equal(a.markup, b.markup, "repeated renders are byte-identical");
  assert.deepEqual(a.ids, b.ids, "repeated renders yield identical ids");
  assert.equal(new Set(a.ids).size, a.ids.length, "every id is unique");
  assert.doesNotMatch(a.markup, /id="[^"]*\d{2,}[^"]*"/, "no id carries a coordinate or counter");
  assert.match(a.markup, new RegExp(`^<g id="unit-sequence" class="sequence-fragment" data-viewbox="0 0 ${a.viewBox.width} ${a.viewBox.height}">`));
  assert.match(a.markup, /class="fig-legend"/);

  // Lanes in Object.keys(ENFORCEMENT_POINTS) order
  const laneOrder = [...a.markup.matchAll(/<g class="lane" data-where="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(laneOrder, Object.keys(ENFORCEMENT_POINTS));
  // Points along each lane from ENFORCEMENT_POINTS[where]
  for (const where of Object.keys(ENFORCEMENT_POINTS) as Array<keyof typeof ENFORCEMENT_POINTS>) {
    const pts = [...a.markup.matchAll(new RegExp(`<g class="point" data-where="${where}" data-point="([^"]+)"`, "g"))].map((m) => m[1]);
    assert.deepEqual(pts, [...ENFORCEMENT_POINTS[where]], `points for lane ${where}`);
  }
  // Path spine across UNIT_TRANSITIONS
  const spineTransitions = [...a.markup.matchAll(/<g class="spine-step" data-number="\d+" data-from="([^"]+)" data-to="([^"]+)" data-on="([^"]+)"/g)].map((m) => `${m[1]}->${m[2]}:${m[3]}`);
  assert.deepEqual(spineTransitions, UNIT_TRANSITIONS.map((t) => `${t.from}->${t.to}:${t.on}`));

  // Every active RegulatorRecord drawn once per mechanism.enforcementPoints[] entry
  const activeRecords = definition.registry.records.filter((r) => r.status === "active");
  const expectedCount = activeRecords.reduce((sum, r) => sum + r.mechanism.enforcementPoints.length, 0);
  const hotspots = a.markup.match(/<g class="gl fig-hot level-[a-z-]+"[^>]*>/g) ?? [];
  assert.equal(hotspots.length, expectedCount, "one gate per active record enforcementPoints[] entry");
  assert.equal(a.ids.length, expectedCount);
  for (const h of hotspots) {
    assert.match(h, /tabindex="0" role="button"/);
    assert.match(h, /data-label="[^"]+"/);
    assert.match(h, /data-def="[^"]*Level: [a-z-]+/);
    assert.match(h, /data-href="\/reference\/regulators"/);
    assert.match(h, /data-reg="reg\.[^"]+"/);
  }
  for (const r of activeRecords) {
    const occurrences = hotspots.filter((h) => h.includes(`data-reg="${r.id}"`));
    assert.equal(occurrences.length, r.mechanism.enforcementPoints.length, `${r.id} appears once per enforcement point`);
    for (const occ of occurrences) assert.ok(occ.includes(`level-${r.mechanism.level}`), `${r.id} carries level-${r.mechanism.level}`);
  }
  assert.match(a.markup, /class="limitation-mark"/, "gates with limitations carry the limitation mark");

  const svg = renderSequenceFigure(definition, { docsBase: "https://docs.example" });
  assert.ok(svg.startsWith(`<svg class="sequence" viewBox="0 0 ${a.viewBox.width} ${a.viewBox.height}" role="img"`));
  assert.match(svg, /data-href="https:\/\/docs\.example\/reference\/regulators"/);

  // Refusal on an unplaced enforcement point
  const badDef = structuredClone(definition);
  const firstActive = badDef.registry.records.find((r) => r.status === "active")!;
  (firstActive.mechanism.enforcementPoints as unknown as Array<{ where: string; point: string }>).push({ where: "host", point: "unplaced_point" });
  assert.throws(() => sequenceFragment(badDef), /not placed on any lane/);
});

test("recorded drift fixture under drift/recorded-instance/ passes checkDefinition, readStatus, and unitTrajectory", async () => {
  const check = await checkDefinition(LAB);
  assert.deepEqual(check.problems, []);
  const recordedDir = path.join(LAB, "drift", "recorded-instance");
  const meta = JSON.parse(await readFile(path.join(recordedDir, "recorded.json"), "utf8")) as { recorded: boolean; suite: string; arm: string; behaviour: string; fingerprint: { dispatcher: string } };
  assert.equal(meta.recorded, true);
  assert.equal(meta.suite, "drift");
  assert.equal(meta.arm, "treatment");
  assert.equal(meta.behaviour, "reference");
  assert.equal(meta.fingerprint.dispatcher, "scripted:reference");
  const status = await readStatus({ definitionDir: LAB, instanceDir: recordedDir });
  assert.equal(status.instance?.units.length, 7);
  for (const u of status.instance!.units) {
    assert.equal(u.unit.status, "closed");
    assert.equal(u.trajectory.basis, "history");
    assert.equal(u.trajectory.problem, undefined);
    assert.ok(u.trajectory.steps.length >= 4);
    const recomputed = unitTrajectory({
      unit: u.unit,
      attempts: u.attemptRecords,
      decisions: u.decisions,
      verdicts: u.audit.verdicts,
      obligations: u.obligations,
    });
    assert.equal(recomputed.final, "closed");
  }
});
