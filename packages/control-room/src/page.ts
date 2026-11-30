/**
 * The page. One HTML document with its styles and script inline, so the
 * server ships nothing but this string. It renders four things from
 * `/api/status`, and nothing it renders is derived from the repository:
 *
 *   Definition   the registry as a topology (S5 → S1 columns, one card per
 *                regulator, declared channels on each card), the workloads,
 *                the profiles, the policies and the identity set (lesson 12)
 *   Lifecycle    the unit state machine the loop enforces, drawn from
 *                `UNIT_TRANSITIONS` by the product's figure generator, with the
 *                instance's units placed on it; select a unit and step through
 *                its trajectory — each step highlights the transition it took
 *                and says why, from the records (the fold in core, never the
 *                transcript)
 *   Instances    units, leases, obligations (what is owed, to whom, and what it
 *                holds) and unrouted signals per instance
 *   Inspector    the whole record for a regulator or a unit — the record, not
 *                a summary of it
 *
 * The figure and the legend are rendered once, at startup, from the table;
 * the page only places records on them.
 */
import { lifecycleEdges, renderLifecycleFigure } from "@metacoding.io/regulator";

export function renderPage(options: { lifecycle?: string; instanceMap?: string; sequence?: string } = {}): string {
  return PAGE.replace("__LIFECYCLE_FIGURE__", () => options.lifecycle ?? renderLifecycleFigure())
    .replace("__LIFECYCLE_EDGES__", () => JSON.stringify(lifecycleEdges()))
    .replace("__INSTANCE_MAP__", () => options.instanceMap ?? `<p class="empty">no definition directory was given, so there is no map to draw</p>`)
    .replace("__SEQUENCE_FIGURE__", () => options.sequence ?? `<p class="empty">no definition directory was given, so there is no sequence view to draw</p>`);
}

const PAGE = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>regulator control room</title>
<style>
  :root {
    --bg: #f6f7f8; --panel: #ffffff; --ink: #1c2126; --muted: #5d6673; --line: #d9dee4; --accent: #2f6db5;
    --ok: #2e7d4f; --warn: #b26a00; --bad: #b3261e; --info: #2f6db5; --idle: #6b7480; --chip: #eef1f4; --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #14171a; --panel: #1d2126; --ink: #e6e9ec; --muted: #9aa4b0; --line: #2f353c; --accent: #7fb0e8; --ok: #6fc28e; --warn: #e0a54a; --bad: #ef7a72; --info: #7fb0e8; --idle: #8c95a1; --chip: #262b31; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: baseline; padding: 14px 16px; border-bottom: 1px solid var(--line); background: var(--panel); position: sticky; top: 0; z-index: 2; }
  header h1 { font-size: 16px; margin: 0; font-weight: 600; }
  header .meta { color: var(--muted); font-size: 12px; }
  .badge { display: inline-block; padding: 1px 8px; border-radius: 999px; background: var(--chip); color: var(--muted); font-size: 11px; letter-spacing: .02em; text-transform: uppercase; }
  main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 420px); gap: 16px; padding: 16px; max-width: 1600px; margin: 0 auto; }
  @media (max-width: 900px) { main { grid-template-columns: minmax(0, 1fr); } aside { position: static; } }
  section { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; margin-bottom: 16px; }
  section h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin: 0 0 10px; }
  section h2 .banner, section h2 .mono { text-transform: none; letter-spacing: 0; font-weight: 400; }
  section h3 { font-size: 13px; margin: 14px 0 6px; }
  .topology { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
  @media (max-width: 1100px) { .topology { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 600px) { .topology { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .column { border: 1px dashed var(--line); border-radius: 6px; padding: 8px; min-height: 60px; }
  .column h4 { margin: 0 0 8px; font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; }
  .card { border: 1px solid var(--line); border-radius: 6px; padding: 7px 8px; margin-bottom: 6px; cursor: pointer; background: var(--bg); }
  .card:hover, .card.selected, tr.row:hover, tr.row.selected { outline: 2px solid var(--accent); outline-offset: -2px; }
  .card .id { font-family: var(--mono); font-size: 11px; color: var(--muted); word-break: break-all; }
  .card .name { font-weight: 600; }
  .card .flow { font-size: 11px; color: var(--muted); margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { color: var(--muted); font-weight: 500; font-size: 12px; }
  tr.row { cursor: pointer; }
  code, .mono { font-family: var(--mono); font-size: 12px; }
  .chip { display: inline-block; padding: 0 7px; border-radius: 4px; font-size: 11px; font-weight: 600; color: #fff; background: var(--idle); }
  .chip.attempt-started, .chip.decision { background: var(--info); }
  .chip.attempt-ended, .chip.re-audit { background: var(--warn); }
  .chip.reintegration { background: var(--ok); }
  .chip.closed, .chip.live, .chip.active { background: var(--ok); }
  .chip.blocked, .chip.expired, .chip.blocking, .chip.critical { background: var(--bad); }
  .chip.dispatched, .chip.info { background: var(--info); }
  .chip.reported, .chip.advisory, .chip.proposed, .chip.warning { background: var(--warn); }
  .chip[class*="exhausted"] { background: var(--bad); }
  .chip.contracted, .chip.retired, .chip.prompt, .chip.type, .chip.deterministic-gate, .chip.typed-tool, .chip.model-judgment, .chip.pause, .chip.aborted { background: var(--idle); }
  .chip.retry, .chip.repair { background: var(--info); }
  .chip.replan, .chip.remediate, .chip.clarify { background: var(--warn); }
  .chip.abort, .chip.escalate { background: var(--bad); }
  .chip.open, .chip.human { background: var(--warn); }
  .chip.acknowledged, .chip.S3, .chip.S5, .chip.S4, .chip.S2, .chip.S1, .chip.S3- { background: var(--info); }
  .chip.resolved, .chip.superseded, .chip.retracted { background: var(--idle); }
  .chip.current { background: var(--ok); }
  .chip.expired { background: var(--warn); }
  .chip.escalated { background: var(--bad); }
  .chip.veto { background: var(--bad); }
  .chip.recorded { background: var(--info); }
  .problem { color: var(--bad); font-size: 12px; }
  .empty { color: var(--muted); font-style: italic; }
  aside { position: sticky; top: 64px; align-self: start; max-height: calc(100vh - 80px); overflow: auto; }
  aside dl { margin: 0; }
  aside dt { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin-top: 10px; }
  aside dd { margin: 2px 0 0; }
  aside ul { margin: 2px 0 0; padding-left: 18px; }
  aside li { margin: 2px 0; }
  .decision { border-left: 3px solid var(--line); padding-left: 8px; margin: 4px 0; }
  .decision.fixed { border-color: var(--idle); } .decision.delegated { border-color: var(--info); } .decision.unresolved { border-color: var(--warn); }
  .decision .k { font-family: var(--mono); font-size: 11px; color: var(--muted); }
  button { font: inherit; background: var(--chip); color: var(--ink); border: 1px solid var(--line); border-radius: 4px; padding: 2px 8px; cursor: pointer; }
  .banner { font-size: 12px; color: var(--muted); }
  .figure { max-width: 900px; }
  svg.lifecycle { width: 100%; height: auto; display: block; color: var(--muted); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; --fig-bg: var(--panel); --fig-line: var(--line); --fig-ink: var(--ink); --fig-muted: var(--muted); --fig-accent: var(--accent); --fig-mono: var(--mono); --fig-limitation: var(--warn); }
  svg.instance-map { width: 100%; height: auto; display: block; color: var(--muted); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; --fig-bg: var(--panel); --fig-line: var(--line); --fig-ink: var(--ink); --fig-muted: var(--muted); --fig-accent: var(--accent); --fig-mono: var(--mono); --fig-limitation: var(--warn); }
  svg.sequence { width: 100%; height: auto; display: block; color: var(--muted); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; --fig-bg: var(--panel); --fig-line: var(--line); --fig-ink: var(--ink); --fig-muted: var(--muted); --fig-accent: var(--accent); --fig-mono: var(--mono); --fig-limitation: var(--warn); }
  svg.sequence .fig-hot { cursor: pointer; }
  svg.sequence .fig-hot.taken > rect { stroke-width: 2; fill-opacity: 0.24; }
  svg.sequence .fig-hot.active > rect { stroke: var(--warn); stroke-width: 2.6; fill: color-mix(in srgb, var(--warn) 22%, var(--bg)); }
  svg.sequence .spine-step.taken > rect { stroke-width: 1.8; }
  svg.sequence .spine-step.active > rect { stroke: var(--warn); stroke-width: 2.2; fill: color-mix(in srgb, var(--warn) 18%, var(--bg)); }
  svg.instance-map .unit-type.occupied > rect { stroke: var(--ink); }
  svg.instance-map .unit-type.here > rect { stroke: var(--accent); stroke-width: 2.4; }
  svg.instance-map [data-count] { fill: var(--ink); }
  svg.lifecycle .state rect { fill: var(--bg); stroke: var(--line); stroke-width: 1.4; transition: stroke .15s, fill .15s; }
  svg.lifecycle .state text { fill: var(--ink); }
  svg.lifecycle .state .kind { font-size: 9px; letter-spacing: .06em; fill: var(--muted); }
  svg.lifecycle .state .title { font-size: 15px; font-weight: 600; }
  svg.lifecycle .state .note { font-size: 10.5px; fill: var(--muted); }
  svg.lifecycle .state .count { font-size: 10.5px; font-family: var(--mono); fill: var(--muted); }
  svg.lifecycle .state.occupied rect { stroke: var(--ink); }
  svg.lifecycle .state.here rect { stroke: var(--accent); stroke-width: 2.8; fill: color-mix(in srgb, var(--accent) 12%, var(--bg)); }
  svg.lifecycle .state.here .count { fill: var(--ink); }
  svg.lifecycle .edge .active-path { stroke: var(--warn); opacity: 0; }
  svg.lifecycle .edge.active .active-path { opacity: 1; animation: lc-march 1.1s linear infinite; }
  @keyframes lc-march { to { stroke-dashoffset: -22; } }
  svg.lifecycle .badge circle { fill: var(--panel); stroke: var(--line); stroke-width: 1.2; }
  svg.lifecycle .badge text { font-size: 10px; font-family: var(--mono); fill: var(--muted); }
  svg.lifecycle .edge.taken .badge circle { stroke: var(--ink); }
  svg.lifecycle .edge.taken .badge text { fill: var(--ink); }
  svg.lifecycle .edge.active .badge circle { fill: var(--warn); stroke: var(--warn); }
  svg.lifecycle .edge.active .badge text { fill: #fff; }
  .stepper { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 10px 0 8px; }
  .stepper .pos { font-family: var(--mono); font-size: 12px; min-width: 9ch; }
  .stepper input[type=range] { flex: 1 1 160px; min-width: 120px; accent-color: var(--warn); }
  .why { border-left: 3px solid var(--warn); padding: 8px 12px; background: var(--bg); border-radius: 0 6px 6px 0; }
  .why h4 { margin: 0 0 4px; font-size: 13px; }
  .why ul { margin: 6px 0; padding-left: 18px; }
  .why li { margin: 2px 0; }
  .why .cites { font-family: var(--mono); font-size: 11px; color: var(--muted); margin: 4px 0; }
  .why .reg { cursor: pointer; text-decoration: underline dotted; }
  .legend td.n { font-family: var(--mono); color: var(--muted); white-space: nowrap; }
  details summary { cursor: pointer; font-size: 13px; margin: 10px 0 4px; }
  tr.step { cursor: pointer; }
  tr.step.current td { background: color-mix(in srgb, var(--warn) 16%, transparent); }
  .ok { color: var(--ok); font-size: 12px; }
</style>
</head>
<body>
<header>
  <h1>regulator control room</h1>
  <span class="badge">read-only</span>
  <span class="meta" id="meta">loading…</span>
  <button id="toggle" type="button">pause refresh</button>
</header>
<main>
  <div>
    <section id="definition"><h2>Definition</h2><p class="empty">loading…</p></section>
    <section id="lifecycle">
      <h2>Lifecycle — the unit state machine the loop enforces, with the instance's units on it</h2>
      <p class="banner" id="lifecycle-meta">loading…</p>
      <div class="figure">__LIFECYCLE_FIGURE__</div>
      <div id="stepper"><p class="empty">Select a unit to step through its path.</p></div>
      <details><summary>The transitions, as <code>UNIT_TRANSITIONS</code> declares them — solid edges the loop takes on its own, dashed ones wait on something outside it</summary><table class="legend" id="legend"></table></details>
    </section>
    <section id="map">
      <h2>Map — one regulated level, drawn from the definition, with the instance's units on it</h2>
      <p class="banner" id="map-meta">loading…</p>
      <div class="figure">__INSTANCE_MAP__</div>
    </section>
    <section id="sequence">
      <h2>Sequence — enforcement-point swimlanes and unit path spine, with the selected unit's steps placed on gates</h2>
      <p class="banner" id="sequence-meta">loading…</p>
      <div class="figure">__SEQUENCE_FIGURE__</div>
      <div id="sequence-step"><p class="empty">Select a unit to place its trajectory steps onto the gates their regulator names.</p></div>
    </section>
    <section id="instances"><h2>Instances</h2><p class="empty">loading…</p></section>
  </div>
  <aside id="inspector"><section><h2>Inspector</h2><p class="empty">Select a regulator or a unit. The inspector shows the record, not a summary of it.</p></section></aside>
</main>
<script>
(() => {
  const FUNCTIONS = ["S5", "S4", "S3", "S3*", "S2", "S1"];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const chip = (v) => '<span class="chip ' + esc(String(v).replace(/[^a-z0-9-]/gi, "-")) + '">' + esc(v) + "</span>";
  // A check as the workload names it: the name, with its options when it carries any (#47).
  const checkLabel = (c) => typeof c === "string" ? c : c.name + " (" + Object.keys(c.options).map((k) => k + ": " + c.options[k]).join(", ") + ")";
  const budgetCell = (b) => {
    if (!b) return "—";
    const pct = Math.min(999, Math.round((b.consumed.tokens / b.ceiling.tokens) * 100));
    return "<span class='mono'>" + b.consumed.tokens + "/" + b.ceiling.tokens + " tok" + (b.consumed.cacheRead !== undefined || b.consumed.cacheWrite !== undefined ? " (cache " + (b.consumed.cacheRead || 0) + " read / " + (b.consumed.cacheWrite || 0) + " write)" : "") + " · " + b.consumed.turns + "/" + b.ceiling.turns + " turns</span>" + (b.exhausted ? " " + chip("exhausted: " + b.exhausted.dimension) : pct >= 80 ? " " + chip("warning") : "");
  };
  const routedCell = (ds) => {
    if (!ds || !ds.length) return "—";
    const d = ds[ds.length - 1];
    return "<span class='mono'>" + esc(d.cause) + "</span> → " + chip(d.action) + (ds.length > 1 ? " <span class='banner'>(+" + (ds.length - 1) + ")</span>" : "");
  };
  const verdictCell = (audit) => {
    const v = audit && audit.verdicts && audit.verdicts[audit.verdicts.length - 1];
    if (!v) return "—";
    return chip(v.verdict) + " <span class='mono'>@" + esc(v.revision.slice(0, 7)) + "</span>" + (v.verdict === "pass" ? "" : " <span class='banner'>" + esc([v.failed.length && "failed " + v.failed.join(", "), v.contradicted.length && "contradicted " + v.contradicted.join(", "), v.missing.length && "missing " + v.missing.join(", "), v.stale.length && "stale " + v.stale.join(", "), v.awaitingAcceptance.length && "awaiting " + v.awaitingAcceptance.join(", ")].filter(Boolean).join("; ")) + "</span>");
  };
  const list = (items, f) => items && items.length ? "<ul>" + items.map((i) => "<li>" + f(i) + "</li>").join("") + "</ul>" : '<span class="empty">none</span>';
  const isOwed = (o) => o.status === "open" || o.status === "acknowledged";
  const owedCell = (os) => {
    const open = (os || []).filter(isOwed);
    if (!open.length) return "—";
    return open.map((o) => chip(o.consumer) + (o.blocks ? " " + chip("veto") : "")).join(" ");
  };
  const deliveredCell = (o) => o.deliveries && o.deliveries.length ? "×" + o.deliveries.length + " " + chip(o.deliveries[o.deliveries.length - 1].channel) + (o.deliveries.some((d) => d.reminder) ? " " + chip("reminded") : "") : (o.consumer === "human" && isOwed(o) ? chip("not delivered") : "—");
  const obligationLine = (o) => chip(o.status) + " " + chip(o.consumer) + " " + chip(o.severity) + (o.blocks && isOwed(o) ? " " + chip("veto") : "") + " <span class='mono'>" + esc(o.id.slice(0, 8)) + "</span> <span class='mono'>" + esc(o.concern) + "</span> " + esc(o.subject) +
    (o.question ? "<br><b>question:</b> " + esc(o.question) : "") +
    (o.disposition ? "<br><span class='banner'>" + esc(o.disposition) + " by " + esc(o.closedBy) + " — " + esc(o.rationale) + "</span>" : o.successor ? "<br><span class='banner'>" + esc(o.status) + " by " + esc(o.closedBy) + " → " + esc(o.successor.slice(0, 8)) + " — " + esc(o.rationale) + "</span>" : "") +
    (o.acknowledgedBy && o.acknowledgedBy.length ? "<br><span class='banner'>acknowledged by " + esc(o.acknowledgedBy.join(", ")) + "</span>" : "") +
    (o.deliveries && o.deliveries.length ? "<br><span class='banner'>delivered ×" + o.deliveries.length + " (" + esc(o.deliveries[o.deliveries.length - 1].channel) + " " + esc(o.deliveries[o.deliveries.length - 1].at) + ")</span>" : "");
  const LIFECYCLE_EDGES = __LIFECYCLE_EDGES__;
  let view = null, selected = fromHash(), timer = null, paused = false;
  function fromHash() {
    const h = location.hash.slice(1);
    let m = /^reg=(.+)$/.exec(h); if (m) return { kind: "regulator", id: decodeURIComponent(m[1]) };
    // #unit=<instance>/<id>@<step> deep-links a step of the trajectory; without @ the view follows the latest step.
    m = /^unit=(\d+)\/([^@]+)(?:@(\d+))?$/.exec(h); if (m) return { kind: "unit", instance: Number(m[1]), id: decodeURIComponent(m[2]), step: m[3] ? Number(m[3]) : undefined };
    return null;
  }
  function writeHash() {
    const next = selected;
    history.replaceState(null, "", next ? "#" + (next.kind === "regulator" ? "reg=" + encodeURIComponent(next.id) : "unit=" + next.instance + "/" + encodeURIComponent(next.id) + (next.step === undefined ? "" : "@" + next.step)) : location.pathname);
  }
  function select(next) {
    selected = next;
    writeHash();
    render();
  }

  const fingerprintText = (rec) => {
    const fp = rec && rec.fingerprint;
    if (!fp) return "";
    return [
      rec.suite ? rec.suite + (rec.arm ? " (" + rec.arm + ")" : "") : "",
      fp.dispatcher || "",
      fp.model ? "model " + fp.model : "",
      fp.harnessRevision ? "harness " + String(fp.harnessRevision).slice(0, 7) : "",
      fp.pi ? "pi " + fp.pi : "",
      fp.node || "",
      fp.registry !== undefined ? fp.registry + " regulators" : "",
    ].filter(Boolean).join(" · ");
  };

  function render() {
    if (!view) return;
    const sel = selectedUnit();
    const recInst = (sel && sel.inst.recorded ? sel.inst : null) || (view.instances.length && view.instances.every((x) => x.recorded) ? view.instances[0] : null);
    const metaText = recInst
      ? "recorded · " + fingerprintText(recInst.recorded)
      : "as of " + view.generatedAt;
    document.getElementById("meta").textContent = metaText + (paused ? " · paused" : " · refreshing every 5s");
    renderDefinition(view.definition);
    renderLifecycle();
    renderMap();
    renderSequence();
    renderInstances(view.instances);
    renderInspector();
  }

  // ---- Map: the figure is static (drawn from the definition at startup); the instance's units are counted onto its unit types here.
  function renderMap() {
    const sec = document.getElementById("map");
    const svg = sec.querySelector("svg.instance-map");
    const meta = document.getElementById("map-meta");
    const sel = selectedUnit();
    const inst = sel ? sel.inst : view.instances[0];
    if (!svg) { meta.textContent = "no map"; return; }
    const counts = {};
    for (const x of (inst ? inst.units : [])) counts[x.unit.unitType] = (counts[x.unit.unitType] || 0) + 1;
    svg.querySelectorAll("[data-count]").forEach((t) => {
      const type = t.dataset.count.replace(/^units:/, "");
      t.textContent = inst && counts[type] ? counts[type] + (counts[type] === 1 ? " unit" : " units") : "";
    });
    svg.querySelectorAll(".unit-type").forEach((g) => {
      g.classList.toggle("occupied", !!counts[g.dataset.unitType]);
      g.classList.toggle("here", !!sel && sel.u.unit.unitType === g.dataset.unitType);
    });
    const instLabel = inst
      ? (inst.recorded ? chip("recorded") + " <span class='mono'>" + esc(fingerprintText(inst.recorded)) + "</span>" : "instance <span class='mono'>" + esc(inst.dir) + "</span>")
      : "no instance: the definition alone";
    meta.innerHTML = instLabel + (inst ? " · " + inst.units.length + " unit(s) placed by unit type" : "") + " · hover a box or an edge for the record behind it";
  }

  // ---- Sequence: the figure is static (drawn from ENFORCEMENT_POINTS and UNIT_TRANSITIONS); the selected unit's trajectory steps are placed onto gates here.
  function renderSequence() {
    const sec = document.getElementById("sequence");
    const svg = sec.querySelector("svg.sequence");
    const meta = document.getElementById("sequence-meta");
    const stepEl = document.getElementById("sequence-step");
    const sel = selectedUnit();
    const inst = sel ? sel.inst : view.instances[0];
    if (!svg) { meta.textContent = "no sequence"; return; }
    const traj = sel ? sel.u.trajectory : null;
    const cur = traj ? currentStep(traj) : 0;
    const step = traj && cur ? traj.steps[cur - 1] : null;
    const takenRegs = new Set();
    const takenTransitions = new Set();
    if (traj) for (const s of traj.steps.slice(0, cur)) {
      if (s.regulator) takenRegs.add(s.regulator);
      if (s.transition) takenTransitions.add(s.from + "->" + s.on);
    }
    const activeReg = step && step.regulator ? step.regulator : null;
    svg.querySelectorAll("[data-reg]").forEach((g) => {
      const reg = g.dataset.reg;
      g.classList.toggle("active", !!activeReg && reg === activeReg);
      g.classList.toggle("taken", takenRegs.has(reg));
    });
    svg.querySelectorAll(".spine-step").forEach((g) => {
      const key = g.dataset.from + "->" + g.dataset.on;
      g.classList.toggle("active", !!step && !!step.transition && key === step.from + "->" + step.transition);
      g.classList.toggle("taken", takenTransitions.has(key));
    });
    const instLabel = inst
      ? (inst.recorded ? chip("recorded") + " <span class='mono'>" + esc(fingerprintText(inst.recorded)) + "</span>" : "instance <span class='mono'>" + esc(inst.dir) + "</span>")
      : "no instance: the definition alone";
    meta.innerHTML = instLabel + (sel ? " · stepping <span class='mono'>" + esc(sel.u.unit.unitId) + "</span> (" + cur + "/" + traj.steps.length + ")" : " · select a unit to place its steps on gates");
    if (!sel || !step) {
      stepEl.innerHTML = "<p class='empty'>Select a unit to place its trajectory steps onto the gates their regulator names.</p>";
      return;
    }
    const matching = activeReg ? Array.from(svg.querySelectorAll("[data-reg]")).filter((g) => g.dataset.reg === activeReg) : [];
    const pointsList = matching.map((g) => g.dataset.where + ":" + g.dataset.point);
    stepEl.innerHTML = "<div class='why'><h4>#" + step.index + " · " + esc(step.title) + " " + chip(step.event) + (step.attempt ? " <span class='banner'>attempt " + step.attempt + "</span>" : "") + "</h4>" +
      "<p class='banner'>regulator: " + regLink(step.regulator) + (pointsList.length ? " · placed at <span class='mono'>" + esc(pointsList.join(", ")) + "</span>" : "") + "</p>" +
      "<b>Why, as the records say</b><ul>" + step.why.map((w) => "<li>" + esc(w) + "</li>").join("") + "</ul>" +
      "<p class='cites'>records: " + (step.cites.length ? step.cites.map(esc).join(", ") : "none") + "</p></div>";
    stepEl.querySelectorAll("[data-reg]").forEach((r) => r.addEventListener("click", () => select({ kind: "regulator", id: r.dataset.reg })));
  }

  // ---- Lifecycle: the figure is static (drawn from the table at startup); records are placed on it here.
  function selectedUnit() {
    if (!selected || selected.kind !== "unit") return null;
    const inst = view.instances[selected.instance];
    const u = inst && inst.units.find((x) => x.unit.unitId === selected.id);
    return u ? { inst, u } : null;
  }
  function currentStep(traj) {
    const n = traj.steps.length;
    if (!n) return 0;
    return selected.step === undefined ? n : Math.max(1, Math.min(n, selected.step));
  }
  function stepTo(k) {
    const sel = selectedUnit();
    if (!sel) return;
    const n = sel.u.trajectory.steps.length;
    const cur = currentStep(sel.u.trajectory);
    const target = k === "prev" ? cur - 1 : k === "next" ? cur + 1 : k === "last" ? n : Number(k);
    const clamped = Math.max(1, Math.min(n, target));
    // On the last step the view follows the unit as new records arrive; anywhere else it holds.
    selected.step = clamped === n ? undefined : clamped;
    writeHash();
    renderLifecycle();
    renderSequence();
    renderInspector();
  }
  function renderLifecycle() {
    const sec = document.getElementById("lifecycle");
    const svg = sec.querySelector("svg.lifecycle");
    const meta = document.getElementById("lifecycle-meta");
    const sel = selectedUnit();
    const inst = sel ? sel.inst : view.instances[0];
    const counts = {};
    for (const x of (inst ? inst.units : [])) counts[x.unit.status] = (counts[x.unit.status] || 0) + 1;
    const traj = sel ? sel.u.trajectory : null;
    const cur = traj ? currentStep(traj) : 0;
    const step = traj && cur ? traj.steps[cur - 1] : null;
    const visits = {}, taken = new Set();
    if (traj) for (const s of traj.steps.slice(0, cur)) {
      if (s.transition || s.event === "contracted") visits[s.to] = (visits[s.to] || 0) + 1;
      if (s.transition) taken.add(s.from + "->" + s.to);
    }
    svg.querySelectorAll(".state").forEach((g) => {
      const st = g.dataset.state;
      g.classList.toggle("here", !!step && step.to === st);
      g.classList.toggle("occupied", !!counts[st]);
      g.querySelector('[data-count="units:' + st + '"]').textContent = inst ? (counts[st] || 0) + (counts[st] === 1 ? " unit here" : " units here") : "";
      g.querySelector('[data-count="visits:' + st + '"]').textContent = traj ? (visits[st] ? sel.u.unit.unitId + " ×" + visits[st] : "") : "";
    });
    svg.querySelectorAll(".edge").forEach((e) => {
      const key = e.dataset.from + "->" + e.dataset.to;
      e.classList.toggle("active", !!step && !!step.transition && key === step.from + "->" + step.to);
      e.classList.toggle("taken", taken.has(key));
    });
    meta.innerHTML = (inst ? (inst.recorded ? chip("recorded") + " <span class='mono'>" + esc(fingerprintText(inst.recorded)) + "</span>" : "instance <span class='mono'>" + esc(inst.dir) + "</span>") + " · " + inst.units.length + " unit(s) placed by status" : "no instance: the table alone") +
      (sel ? " · stepping <span class='mono'>" + esc(sel.u.unit.unitId) + "</span>: " + traj.steps.length + " step(s), each with its why from the records" : " · select a unit to step through its path (← → keys, or click a replay row in the inspector)");
    renderStepper(sel, traj, cur, step);
    renderLegend(step);
  }
  const regLink = (id) => id ? "<span class='reg mono' data-reg='" + esc(id) + "' title='open the record in the inspector'>" + esc(id) + "</span>" : "<span class='banner'>the loop itself</span>";
  function renderStepper(sel, traj, cur, step) {
    const el = document.getElementById("stepper");
    if (!sel) { el.innerHTML = "<p class='empty'>Select a unit to step through its path: each step highlights the transition it took on the figure and says why, as the records state it.</p>"; return; }
    const n = traj.steps.length;
    let html = "<div class='stepper'>" +
      "<button type='button' data-step='1' title='first (Home)'>⏮</button><button type='button' data-step='prev' title='previous (←)'>◀</button>" +
      "<span class='pos'>step " + cur + " / " + n + "</span>" +
      "<input type='range' id='step-range' min='1' max='" + Math.max(1, n) + "' value='" + cur + "' aria-label='step'>" +
      "<button type='button' data-step='next' title='next (→)'>▶</button><button type='button' data-step='last' title='latest (End)'>⏭</button>" +
      (selected.step === undefined ? "<span class='banner'>following the latest step</span>" : "<span class='banner'>held at " + cur + "</span>") + "</div>";
    if (traj.problem) html += "<p class='problem'>" + esc(traj.problem) + "</p>";
    if (!step) { el.innerHTML = html + "<p class='empty'>no records yet</p>"; return; }
    const edge = step.transition ? LIFECYCLE_EDGES.find((e) => e.transition.from === step.from && e.transition.on === step.transition) : null;
    html += "<div class='why'><h4>#" + step.index + " · " + esc(step.title) + " " + chip(step.event) + (step.attempt ? " <span class='banner'>attempt " + step.attempt + "</span>" : "") + "</h4>" +
      "<p class='banner'><span class='mono'>" + esc(step.at) + "</span> · " + chip(step.from) + (step.transition ? " → " + chip(step.to) + " · transition " + (edge ? "#" + edge.number + " " : "") + "<span class='mono'>" + esc(step.transition) + "</span> by <span class='mono'>loop:" + esc(step.by) + "</span>" : " · stays " + chip(step.to)) + " · regulator: " + regLink(step.regulator) + "</p>" +
      (edge ? "<p class='banner'>" + esc(edge.transition.description) + "</p>" : "") +
      "<b>Why, as the records say</b><ul>" + step.why.map((w) => "<li>" + esc(w) + "</li>").join("") + "</ul>" +
      "<p class='cites'>records: " + (step.cites.length ? step.cites.map(esc).join(", ") : "none") + "</p>" +
      "<button type='button' id='copy-why'>copy as a question for your agent</button> <span class='ok' id='copied'></span></div>";
    el.innerHTML = html;
    el.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => stepTo(b.dataset.step)));
    el.querySelector("#step-range").addEventListener("input", (e) => stepTo(e.target.value));
    el.querySelectorAll("[data-reg]").forEach((r) => r.addEventListener("click", () => select({ kind: "regulator", id: r.dataset.reg })));
    el.querySelector("#copy-why").addEventListener("click", () => copyWhy(sel, step, edge, n));
  }
  function renderLegend(step) {
    const el = document.getElementById("legend");
    el.innerHTML = "<tr><th>#</th><th>from</th><th>to</th><th>trigger</th><th>by</th><th>taken</th><th>what the loop does</th></tr>" + LIFECYCLE_EDGES.map((e) => {
      const t = e.transition;
      const here = step && step.transition === t.on && step.from === t.from;
      return "<tr class='" + (here ? "step current" : "") + "'><td class='n'>" + e.number + "</td><td>" + chip(t.from) + "</td><td>" + chip(t.to) + "</td><td class='mono'>" + esc(t.on) + "</td><td class='mono'>loop:" + esc(t.by) + "</td><td>" + (t.automatic ? "by the loop" : "after a decision outside it") + "</td><td>" + esc(t.description) + "</td></tr>";
    }).join("");
  }
  // The page asks nothing; the question is yours to take to an agent, with the records that answer it.
  function copyWhy(sel, step, edge, n) {
    const by = step.by ? " by " + step.by + " in packages/regulator/src/" + (step.by === "finishUnit" ? "unit.ts" : "controller.ts") : "";
    const text = "Why did unit " + sel.u.unit.unitId + " take step " + step.index + " of " + n + ": " + step.title + " (" + step.from + (step.transition ? " → " + step.to + ", transition " + step.transition + by : ", status unchanged") + ") at " + step.at + "?\n\n" +
      "What the records say:\n" + step.why.map((w) => "- " + w).join("\n") + "\n" +
      "Records cited: " + (step.cites.join(", ") || "none") + "\n" +
      "Regulator: " + (step.regulator || "the loop itself") + "\n" +
      (edge ? "The table says: " + edge.transition.description + "\n" : "") +
      "\nThe reducer is unitTrajectory in packages/core/src/trajectory.ts, over UNIT_TRANSITIONS in packages/protocol/src/execution.ts; the loop is packages/regulator/src/controller.ts. Instance: " + sel.inst.dir + ", unit record .regulator/units/" + sel.u.unit.unitId + "/.\n";
    const done = () => { const c = document.getElementById("copied"); c.textContent = "copied"; setTimeout(() => { c.textContent = ""; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } finally { ta.remove(); }
  }
  document.addEventListener("keydown", (e) => {
    if (!selected || selected.kind !== "unit" || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
    if (e.key === "ArrowLeft") { stepTo("prev"); e.preventDefault(); }
    else if (e.key === "ArrowRight") { stepTo("next"); e.preventDefault(); }
    else if (e.key === "Home") { stepTo(1); e.preventDefault(); }
    else if (e.key === "End") { stepTo("last"); e.preventDefault(); }
  });

  function renderDefinition(d) {
    const el = document.getElementById("definition");
    if (!d) { el.innerHTML = "<h2>Definition</h2><p class='empty'>no definition directory was given</p>"; return; }
    const byFn = Object.fromEntries(FUNCTIONS.map((f) => [f, []]));
    for (const r of d.registry.records) (byFn[r.vsmFunction] ||= []).push(r);
    let html = "<h2>Definition <span class='banner'>" + esc(d.dir) + "</span></h2>";
    html += "<p class='banner'>declared: " + esc(d.declared.join(", ")) + " · pending: " + esc(d.pending.join(", ")) + " · " + d.registry.records.length + " regulator(s)</p>";
    html += "<h3>Topology — declared regulators by function; channels are what each record declares it consumes → emits</h3><div class='topology'>";
    for (const fn of FUNCTIONS) {
      const records = byFn[fn] || [];
      html += "<div class='column'><h4><span>" + esc(fn) + "</span><span>" + records.length + "</span></h4>";
      for (const r of records) {
        const sel = selected && selected.kind === "regulator" && selected.id === r.id ? " selected" : "";
        const c = r.channels || { consumes: [], emits: [] };
        html += "<div class='card" + sel + "' data-reg='" + esc(r.id) + "'><div class='name'>" + esc(r.name) + "</div><div class='id'>" + esc(r.id) + "</div>" +
          "<div>" + chip(r.mechanism.level) + " " + chip(r.status) + "</div>" +
          "<div class='flow'>← " + esc(c.consumes.length ? c.consumes.join("; ") : "—") + "<br>→ " + esc(c.emits.length ? c.emits.join("; ") : "—") + "</div></div>";
      }
      html += "</div>";
    }
    html += "</div>";
    html += "<h3>Workloads</h3>";
    if (!d.workloads.length) html += "<p class='empty'>no workload declared</p>";
    for (const w of d.workloads) {
      html += "<p><b>" + esc(w.name) + "</b> v" + w.version + " — " + esc(w.description) + "</p><table><tr><th>unit type</th><th>profile</th><th>checks</th><th>contract</th></tr>";
      for (const u of w.unitTypes) html += "<tr><td class='mono'>" + esc(u.name) + "</td><td class='mono'>" + esc(u.profile) + "</td><td class='mono'>" + esc(u.checks.map(checkLabel).join(", ") || "—") + "</td><td>" + (u.requiresContract ? "required" : "optional") + "</td></tr>";
      html += "</table>";
    }
    html += "<h3>Profiles — positive grants over declared effects</h3>";
    if (!d.profiles || !d.profiles.length) html += "<p class='empty'>no profiles declared</p>";
    else {
      html += "<table><tr><th>profile</th><th>tools</th><th>writable</th><th>thinking</th></tr>";
      for (const p of d.profiles) html += "<tr><td class='mono'>" + esc(p.name) + "</td><td class='mono'>" + esc(p.tools.join(", ")) + "</td><td class='mono'>" + esc(p.writablePaths.join(", ") || "—") + "</td><td>" + esc(p.thinkingLevel || "—") + "</td></tr>";
      html += "</table>";
    }
    html += "<h3>Identity — committed, write-protected, proposed against</h3>";
    if (!d.identity) html += "<p class='empty'>no identity read</p>";
    else {
      html += "<p class='banner'>" + esc(Object.keys(d.identity.files || {}).join(", ") || "no files") + (d.identity.problems && d.identity.problems.length ? " · " + d.identity.problems.length + " problem(s)" : "") + "</p>";
      html += list(d.identity.invariants || [], (i) => "<span class='k'>" + esc(i.id) + "</span> <b>" + esc(i.title) + "</b><br><span class='banner'>" + esc((i.text || "").split("\n")[0]) + "</span>");
      if (d.identity.problems && d.identity.problems.length) html += list(d.identity.problems, (p) => "<span class='problem'>" + esc(p) + "</span>");
    }
    html += "<h3>Policies</h3>";
    if (!d.policies || !d.policies.length) html += "<p class='empty'>no policy declared: budgets and model routes are not part of this definition</p>";
    for (const p of d.policies || []) {
      html += "<p><b>" + esc(p.name) + "</b> v" + p.version + " — " + esc(p.description) + "</p><table><tr><th>unit type</th><th>tokens</th><th>cost</th><th>wall-clock</th><th>turns</th><th>attempts</th><th>models</th></tr>";
      const types = ["default", ...new Set([...Object.keys(p.budgets.byUnitType || {}), ...Object.keys(p.models.byUnitType || {})])];
      for (const t of types) {
        const c = t === "default" ? p.budgets.default : Object.assign({}, p.budgets.default, (p.budgets.byUnitType || {})[t] || {});
        const r = t === "default" ? p.models.default : (p.models.byUnitType || {})[t] || p.models.default;
        html += "<tr><td class='mono'>" + esc(t) + "</td><td>" + c.tokens + "</td><td>" + (c.cost === undefined ? "—" : c.cost) + "</td><td>" + Math.round(c.wallClockMs / 60000) + " min</td><td>" + c.turns + "</td><td>" + c.attempts + "</td><td class='mono'>" + esc([r.primary, ...r.fallback].join(" → ")) + "</td></tr>";
      }
      html += "</table>";
    }
    for (const p of d.recovery || []) {
      html += "<h3>Recovery policy</h3><p><b>" + esc(p.name) + "</b> v" + p.version + " — " + esc(p.description) + "</p><table><tr><th>cause</th><th>actions by occurrence</th></tr>";
      for (const r of p.rules) html += "<tr><td class='mono'>" + esc(r.cause) + "</td><td>" + r.actions.map(chip).join(" → ") + "</td></tr>";
      html += "<tr><td class='mono'>(fallback)</td><td>" + p.fallback.map(chip).join(" → ") + "</td></tr></table>";
    }
    for (const p of d.routing || []) {
      html += "<h3>Routing policy</h3><p><b>" + esc(p.name) + "</b> v" + p.version + " — " + esc(p.description) + "</p><table><tr><th>message kind</th><th>opens an obligation at</th><th>owed to</th></tr>";
      for (const r of p.rules) html += "<tr><td class='mono'>" + esc(r.kind) + "</td><td>" + chip(r.minSeverity) + "</td><td>" + chip(r.consumer) + "</td></tr>";
      html += "</table><p class='banner'>veto at " + chip(p.blocksAtOrAbove) + " · a unit waits on " + Object.entries(p.recovery).map(([a, c]) => esc(a) + " → " + esc(c)).join(", ") + " · uncertainty impact → " + Object.entries(p.impactSeverity).map(([i, s]) => esc(i) + " → " + esc(s)).join(", ") + "</p>";
    }
    for (const p of d.interaction || []) {
      html += "<h3>Interaction policy</h3><p><b>" + esc(p.name) + "</b> v" + p.version + " — " + esc(p.description) + "</p>";
      html += "<p class='banner'>waits " + Object.entries(p.timeoutsMs).map(([k, ms]) => esc(k) + " " + Math.round(ms / 1000) + "s").join(", ") + " · " + p.attention.blockingPerAttempt + " blocking interrupt(s) per attempt · remind after " + Math.round(p.reminderAfterMs / 60000) + " min · only a recap continues without an answer (fixed by the protocol, not by this policy)</p>";
      html += "<table><tr><th>person</th><th>may disposition up to</th><th>accept risk</th><th>act as S5</th></tr>";
      for (const person of p.people) html += "<tr><td>" + esc(person.name) + "</td><td>" + chip(person.resolveUpTo) + "</td><td>" + (person.acceptRisk ? "yes" : "—") + "</td><td>" + (person.actAsS5 ? "yes" : "—") + "</td></tr>";
      if (!p.people.length) html += "<tr><td colspan='4' class='empty'>nobody: nothing owed to a person can be dispositioned</td></tr>";
      html += "</table>";
    }
    html += "<h3>Assurance — what the evals say</h3>";
    if (!(d.evals || []).length) html += "<p class='empty'>no eval suite declared under evals/</p>";
    for (const s of d.evals || []) {
      html += "<p><b>" + esc(s.name) + "</b> v" + s.version + " — " + esc(s.description) + "</p><p class='banner'>" + s.tasks.length + " task(s) in order · " + s.repetitions + " repetition(s) · baseline " + esc(s.baseline) + " · pre-registered: " + s.metrics.map((m) => esc(typeof m === "string" ? m : m.name + " (optimise)")).join(", ") + "</p>";
      html += "<table><tr><th>arm</th><th>checks</th><th>extensions</th><th>ablates</th></tr>";
      for (const a of s.arms) html += "<tr><td class='mono'>" + esc(a.name) + "</td><td class='mono'>" + a.checks.map((c) => esc(checkLabel(c))).join(", ") + "</td><td>" + a.extensions.length + "</td><td class='mono'>" + (a.ablates ? esc(a.ablates) + " <span class='banner'>(" + esc(a.switch || "") + ")</span>" : "—") + "</td></tr>";
      html += "</table>";
    }
    if (!(d.reports || []).length) html += "<p class='empty'>no committed report under evals/reports/: the arms above have not been run, or the run was not kept</p>";
    for (const [ri, r] of (d.reports || []).entries()) {
      const fp = r.fingerprint;
      const costOnly = !!(d.reportsCostOnly || [])[ri];
      // Comparable only within one suite version (#201 item 11): an older report is named as such, not read beside the newer ones.
      const supersededBy = (d.reportsSupersededBy || [])[ri];
      const metrics = Object.keys((r.arms[0] || { metrics: {} }).metrics);
      html += "<p><b>" + esc(r.suite.name) + "</b> v" + r.suite.version + " · " + esc(r.generatedAt.slice(0, 19)) + " · " + esc(fp.dispatcher) + " on " + esc(fp.model) + " · harness " + esc(fp.harnessRevision.slice(0, 7)) + " · " + esc(fp.pi) + " · " + esc(fp.node) + " · " + fp.registry + " regulators" + (costOnly ? " " + chip("cost only") : "") + (supersededBy ? " " + chip("suite now v" + supersededBy) : "") + "</p>";
      if (supersededBy) html += "<p class='banner'>ran suite v" + r.suite.version + "; the suite is declared at v" + supersededBy + " now, and a report is comparable only with reports of the same suite version</p>";
      // A baseline that discriminates (#201): a cost-only report's ablation arms had nothing to catch and are not retirement evidence.
      if (costOnly && !r.baseline) html += "<p class='banner'>nothing to catch: cost only — computed from the runs of a report written before the baseline check; its ablation arms do not count toward a retirement condition</p>";
      if (r.baseline) html += "<p class='banner'>" + (r.baseline.discriminates
        ? "baseline " + esc(r.baseline.arm) + " failed on " + r.baseline.metrics.filter((m) => m.failed).map((m) => esc(m.metric) + " (max " + m.max + ")").join(", ")
        : "nothing to catch: cost only — baseline " + esc(r.baseline.arm) + " is 0 at its maximum on " + r.baseline.metrics.map((m) => esc(m.metric)).join(", ") + "; its ablation arms do not count toward a retirement condition") + "</p>";
      html += "<table><tr><th>metric</th>" + r.arms.map((a) => "<th>" + esc(a.arm) + " (n=" + a.runs + ")</th>").join("") + "</tr>";
      for (const m of metrics) {
        html += "<tr><td class='mono'>" + esc(m) + "</td>" + r.arms.map((a) => {
          const s = a.metrics[m];
          if (!s || s.n === 0) return "<td>—</td>";
          const sep = (r.lifts || []).find((l) => l.arm === a.arm && l.metric === m);
          const f = (v) => Number.isInteger(v) ? String(v) : v.toFixed(2);
          return "<td>" + f(s.mean) + (s.n > 1 ? " <span class='banner'>[" + f(s.ci95[0]) + ", " + f(s.ci95[1]) + "]</span>" : "") + (sep ? " " + chip(sep.separated ? "separates" : "overlaps") : "") + "</td>";
        }).join("") + "</tr>";
      }
      html += "</table>";
      // The per-task table (#201): means over repetitions, no interval; tasks ran in order, so a row includes what earlier tasks left.
      if ((r.tasks || []).length) {
        const fmt = (v) => Number.isInteger(v) ? String(v) : v.toFixed(2);
        html += "<p class='banner'>per task: the mean over repetitions and where an arm differs from the baseline; no interval at this n, and a task's row includes what the earlier tasks left behind</p><table><tr><th>task</th><th>arm</th><th>differs from the baseline on</th></tr>";
        for (const t of r.tasks) {
          const armsOf = [...new Set(t.differences.map((x) => x.arm))];
          if (!armsOf.length) html += "<tr><td class='mono'>" + esc(t.task) + "</td><td colspan='2' class='empty'>baseline only</td></tr>";
          for (const arm of armsOf) {
            const diffs = t.differences.filter((x) => x.arm === arm && x.delta !== 0);
            html += "<tr><td class='mono'>" + esc(t.task) + "</td><td class='mono'>" + esc(arm) + "</td><td>" + (diffs.length ? diffs.map((x) => "<span class='mono'>" + esc(x.metric) + "</span> " + (x.delta > 0 ? "+" : "") + fmt(x.delta) + (x.leads ? " " + chip(x.leads + " leads") : "")).join("; ") : "<span class='empty'>nothing</span>") + "</td></tr>";
          }
        }
        html += "</table>";
      }
      html += "<p><b>Interpretation</b> (" + esc(r.interpretedBy) + "): " + esc(r.interpretation) + "</p>";
    }
    html += "<h3>Lifecycle — review, ablation, retirement</h3><table><tr><th>regulator</th><th>review by</th><th>ablation</th><th>covered by</th><th>retire when</th></tr>";
    for (const l of d.lifecycle || []) {
      html += "<tr><td><span data-reg='" + esc(l.id) + "' class='mono' style='cursor:pointer'>" + esc(l.id) + "</span></td><td class='mono'>" + esc(l.reviewBy) + (l.overdueDays > 0 ? " " + chip("overdue " + l.overdueDays + "d") : "") + "</td><td class='mono'>" + (l.ablation ? esc(l.ablation.switch) : chip("missing")) + "</td><td>" + (l.reportedIn.length ? l.reportedIn.map(esc).join("; ") : l.ablatedIn.length ? "suite " + l.ablatedIn.map(esc).join(", ") + " (no report)" : (l.ablation && l.ablation.switch !== "none" ? chip("no arm") : "—")) + ((l.costOnlyIn || []).length ? " " + chip("cost only") + " <span class='banner'>" + l.costOnlyIn.map(esc).join("; ") + ": not retirement evidence</span>" : "") + "</td><td>" + esc(l.retirement || "") + "</td></tr>";
    }
    if (!(d.lifecycle || []).length) html += "<tr><td colspan='5' class='empty'>no active regulators</td></tr>";
    html += "</table>";
    const problems = [...d.registry.problems.map((p) => p.file + ": " + p.message), ...d.problems];
    if (problems.length) html += "<h3>Problems</h3>" + list(problems, (p) => "<span class='problem'>" + esc(p) + "</span>");
    el.innerHTML = html;
    el.querySelectorAll("[data-reg]").forEach((n) => n.addEventListener("click", () => select({ kind: "regulator", id: n.dataset.reg })));
  }

  function renderInstances(instances) {
    const el = document.getElementById("instances");
    let html = "<h2>Instances</h2>";
    if (!instances.length) html += "<p class='empty'>no instance directories were given</p>";
    instances.forEach((inst, i) => {
      html += "<h3 class='mono'>" + esc(inst.dir) + (inst.recorded ? " " + chip("recorded") : "") + "</h3>";
      if (inst.recorded) html += "<p class='banner'>" + chip("recorded") + " <span class='mono'>" + esc(fingerprintText(inst.recorded)) + "</span></p>";
      html += "<p class='banner'>" + (inst.manifest ? "definition " + esc(inst.manifest.definition.name) + " at " + esc(inst.manifest.definition.harnessRevision.slice(0, 7)) + " · " + inst.manifest.definition.registry + " regulators · pi " + esc(inst.manifest.definition.pi) + " · initialized " + esc(inst.manifest.initializedAt.slice(0, 10)) + " by " + esc(inst.manifest.initializedBy) + (inst.manifest.writablePaths ? " · writable " + inst.manifest.writablePaths.map(esc).join(", ") : "") + (inst.manifest.protectedPaths ? " · protected " + inst.manifest.protectedPaths.map(esc).join(", ") : "") : inst.manifestProblem ? "<span class='problem'>" + esc(inst.manifestProblem) + "</span>" : "no instance manifest: not initialized with <code>regulator init</code>") + "</p>";
      html += "<table><tr><th>status</th><th>unit</th><th>type</th><th>contract</th><th>attempts</th><th>last</th><th>budget</th><th>routed</th><th>audit</th><th>owed</th><th>report</th><th>reason</th></tr>";
      if (!inst.units.length) html += "<tr><td colspan='12' class='empty'>no units</td></tr>";
      for (const u of inst.units) {
        const last = u.attemptRecords[u.attemptRecords.length - 1];
        const sel = selected && selected.kind === "unit" && selected.instance === i && selected.id === u.unit.unitId ? " selected" : "";
        html += "<tr class='row" + sel + "' data-inst='" + i + "' data-unit='" + esc(u.unit.unitId) + "'><td>" + chip(u.unit.status) + "</td><td class='mono'>" + esc(u.unit.unitId) + "</td><td class='mono'>" + esc(u.unit.unitType) + "</td>" +
          "<td class='mono'>" + esc(u.unit.contract.id) + " v" + u.unit.contract.version + "</td><td>" + u.unit.attempts + "</td><td>" + (last ? esc(last.outcome) : "—") + "</td><td>" + budgetCell(u.budget) + "</td><td>" + routedCell(u.decisions) + "</td><td>" + verdictCell(u.audit) + "</td><td>" + (u.report ? "yes" : "—") + "</td><td>" + esc(u.unit.reason || "") + "</td></tr>";
      }
      html += "</table>";
      html += "<h3>Leases</h3><table><tr><th>state</th><th>unit</th><th>owner</th><th>branch</th><th>until</th></tr>";
      if (!inst.leases.length) html += "<tr><td colspan='5' class='empty'>no leases</td></tr>";
      for (const l of inst.leases) html += "<tr><td>" + chip(l.live ? "live" : "expired") + "</td><td class='mono'>" + esc(l.lease.unitId) + "</td><td>" + esc(l.lease.owner) + "</td><td class='mono'>" + esc(l.lease.branch) + "</td><td class='mono'>" + new Date(l.lease.expiresAt).toISOString() + "</td></tr>";
      html += "</table>";
      const obligations = inst.obligations || [];
      const owed = obligations.filter(isOwed);
      html += "<h3>Obligations — what is owed, to whom, and what it holds</h3><table><tr><th>status</th><th>owed to</th><th>severity</th><th>veto</th><th>id</th><th>concern</th><th>subject</th><th>unit</th><th>opened</th><th>delivered</th></tr>";
      if (!owed.length) html += "<tr><td colspan='10' class='empty'>nothing open" + (obligations.length ? " · " + obligations.length + " dispositioned (see a unit's inspector)" : "") + "</td></tr>";
      for (const o of owed) html += "<tr><td>" + chip(o.status) + "</td><td>" + chip(o.consumer) + "</td><td>" + chip(o.severity) + "</td><td>" + (o.blocks ? chip("veto") : "—") + "</td><td class='mono'>" + esc(o.id.slice(0, 8)) + "</td><td class='mono'>" + esc(o.concern) + "</td><td>" + esc(o.subject) + (o.question ? "<br><span class='banner'>Q: " + esc(o.question) + "</span>" : "") + "</td><td class='mono'>" + esc(o.unit || "") + "</td><td class='mono'>" + esc(o.openedAt) + "</td><td>" + deliveredCell(o) + "</td></tr>";
      html += "</table>";
      const interactions = inst.interactions || [];
      html += "<h3>Interactions — what units asked a person, and what came back</h3><table><tr><th>kind</th><th>id</th><th>subject</th><th>question</th><th>unit</th><th>attempt</th><th>asked via</th><th>outcome</th><th>obligation</th></tr>";
      if (!interactions.length) html += "<tr><td colspan='9' class='empty'>nothing asked</td></tr>";
      for (const x of interactions) {
        const last = x.answers[x.answers.length - 1];
        html += "<tr><td>" + chip(x.request.kind) + "</td><td class='mono'>" + esc(x.request.id.slice(0, 8)) + "</td><td>" + esc(x.request.subject) + "</td><td>" + esc(x.request.question) + (x.request.action ? "<br><span class='banner'>a yes authorizes: " + esc(x.request.action) + "</span>" : "") + (x.request.options ? "<br><span class='banner'>" + x.request.options.map(esc).join(" | ") + "</span>" : "") + "</td><td class='mono'>" + esc(x.request.unit || "") + "</td><td>" + (x.request.attempt || "—") + "</td><td>" + chip(x.request.channel) + "</td><td>" + (last ? chip(last.outcome) + " " + esc(last.by) + (last.answer ? ": " + esc(last.answer) : "") : chip("pending")) + "</td><td class='mono'>" + esc(x.request.obligationId.slice(0, 8)) + "</td></tr>";
      }
      html += "</table>";
      const memory = inst.memory || [];
      html += "<h3>Operational memory — facts with provenance and an expiry; not identity</h3><table><tr><th>status</th><th>id</th><th>subject</th><th>note</th><th>by</th><th>unit</th><th>review by</th></tr>";
      if (!memory.length) html += "<tr><td colspan='7' class='empty'>nothing recorded</td></tr>";
      for (const m of memory) html += "<tr><td>" + chip(m.status) + "</td><td class='mono'>" + esc(m.id.slice(0, 8)) + "</td><td>" + esc(m.subject) + "</td><td>" + esc(m.note) + (m.retraction ? "<br><span class='banner'>retracted by " + esc(m.retraction.by) + " — " + esc(m.retraction.reason) + "</span>" : "") + "</td><td>" + esc(m.recordedBy) + "</td><td class='mono'>" + esc(m.unit || "") + "</td><td class='mono'>" + esc(m.reviewBy.slice(0, 10)) + "</td></tr>";
      html += "</table>";
      html += "<h3>Unrouted signals — recorded, not yet routed</h3><table><tr><th>kind</th><th>severity</th><th>route</th><th>subject</th><th>unit</th><th>observation</th></tr>";
      if (!inst.signals.length) html += "<tr><td colspan='6' class='empty'>none</td></tr>";
      for (const s of inst.signals) html += "<tr><td class='mono'>" + esc(s.kind) + "</td><td>" + (s.severity ? chip(s.severity) : "—") + "</td><td class='mono'>" + esc(s.source) + "→" + esc(s.destination) + "</td><td>" + esc(s.subject) + "</td><td class='mono'>" + esc(s.unit || "") + "</td><td>" + esc(s.observation || s.rationale || s.reason || "") + "</td></tr>";
      html += "</table>";
    });
    el.innerHTML = html;
    el.querySelectorAll("tr[data-unit]").forEach((n) => n.addEventListener("click", () => select({ kind: "unit", instance: Number(n.dataset.inst), id: n.dataset.unit })));
  }

  function renderInspector() {
    const el = document.getElementById("inspector");
    if (!selected) return;
    if (selected.kind === "regulator") {
      const r = view.definition && view.definition.registry.records.find((x) => x.id === selected.id);
      if (!r) { el.innerHTML = "<section><h2>Inspector</h2><p class='empty'>record no longer present</p></section>"; return; }
      const a = r.authority || { may: [], mayNot: [] };
      const life = ((view.definition && view.definition.lifecycle) || []).find((l) => l.id === r.id);
      el.innerHTML = "<section><h2>Regulator</h2><p><b>" + esc(r.name) + "</b><br><span class='mono'>" + esc(r.id) + "</span></p>" +
        (life ? "<p class='banner'>review by " + esc(life.reviewBy) + (life.overdueDays > 0 ? " (overdue " + life.overdueDays + "d)" : "") + " · ablation " + esc(life.ablation ? life.ablation.switch : "missing") + (life.ablation ? " — " + esc(life.ablation.note) : "") + " · retire when: " + esc(life.retirement || "unstated") + "</p>" : "") +
        "<p>" + esc(r.vsmFunction) + " " + chip(r.mechanism.level) + " " + chip(r.status) + (r.introducedIn ? " " + chip("since " + r.introducedIn) : "") + "</p><dl>" +
        "<dt>purpose</dt><dd>" + esc(r.purpose) + "</dd>" +
        "<dt>absorbs</dt><dd><b>" + esc(r.absorbs.failureClass) + "</b> — " + esc(r.absorbs.description) + "</dd>" +
        "<dt>mechanism</dt><dd><span class='mono'>" + esc(r.mechanism.implementation) + "</span><br>enforcement points: " + esc(r.mechanism.enforcementPoints.map((p) => p.where + ":" + p.point + (p.note ? " (" + p.note + ")" : "")).join(", ") || "—") + "</dd>" +
        "<dt>may</dt><dd>" + list(a.may, esc) + "</dd><dt>may not</dt><dd>" + list(a.mayNot, esc) + "</dd>" +
        "<dt>channels</dt><dd>consumes: " + esc(((r.channels || {}).consumes || []).join("; ") || "—") + "<br>emits: " + esc(((r.channels || {}).emits || []).join("; ") || "—") + "</dd>" +
        "<dt>scope</dt><dd>subjects: " + esc(((r.scope || {}).subjects || []).join(", ") || "—") + "<br>resources: " + esc(((r.scope || {}).resources || []).join(", ") || "—") + "</dd>" +
        "<dt>evidence</dt><dd>" + list(r.evidence.tests, (t) => "<span class='mono'>" + esc(t) + "</span>") + (r.evidence.lastVerifiedRevision ? "<br>last verified: <span class='mono'>" + esc(r.evidence.lastVerifiedRevision) + "</span>" : "") + "</dd>" +
        "<dt>limitations (enforcement boundary)</dt><dd>" + list(r.limitations, esc) + "</dd>" +
        "<dt>ownership</dt><dd>" + esc(r.ownership.owner) + " · introduced " + esc(r.ownership.introduced) + " · review by " + esc(r.ownership.reviewBy) + "</dd>" +
        "<dt>retirement</dt><dd>" + esc(r.retirement ? r.retirement.condition : "no condition stated") + "</dd></dl></section>";
      return;
    }
    const inst = view.instances[selected.instance];
    const u = inst && inst.units.find((x) => x.unit.unitId === selected.id);
    if (!u) { el.innerHTML = "<section><h2>Inspector</h2><p class='empty'>unit no longer present</p></section>"; return; }
    const c = u.contract, rep = u.report;
    const b = u.budget;
    let html = "<section><h2>Unit</h2><p><span class='mono'>" + esc(u.unit.unitId) + "</span> " + chip(u.unit.status) + " · " + esc(u.unit.unitType) + " · " + esc(u.unit.workload.name) + " v" + u.unit.workload.version + "</p>" +
      (u.unit.reason ? "<p class='problem'>" + esc(u.unit.reason) + "</p>" : "") +
      (b ? "<dl><dt>budget (attempt " + b.attempt + ")</dt><dd>" + budgetCell(b) + "<br>cost " + b.consumed.cost.toFixed(4) + (b.ceiling.cost !== undefined ? " / " + b.ceiling.cost : "") + " · " + Math.round(b.consumed.wallClockMs / 1000) + "s / " + Math.round(b.ceiling.wallClockMs / 1000) + "s<br>models: <span class='mono'>" + esc(b.models.join(" → ") || "—") + "</span><br>compactions: " + (b.compactions.length ? b.compactions.map((c) => esc(c.reason) + (c.preserved ? " (contract carried)" : " (NOT carried)")).join(", ") : "none") + "</dd></dl>" : "") +
      "<dl><dt>attempts</dt><dd>" + list(u.attemptRecords, (a) => "#" + a.attempt + " " + esc(a.outcome) + " · " + esc(a.startedAt) + " → " + esc(a.endedAt) + (a.sessionId ? " · session <span class='mono'>" + esc(a.sessionId) + "</span>" : "") + (a.detail ? "<br><span class='problem'>" + esc(a.detail) + "</span>" : "")) + "</dd>" +
      "<dt>recovery decisions</dt><dd>" + list(u.decisions || [], (d) => "after attempt " + d.attempt + ": <span class='mono'>" + esc(d.cause) + "</span> (occurrence " + d.occurrence + ") → " + chip(d.action) + " under <span class='mono'>" + esc(d.policy.name) + " v" + d.policy.version + "</span><br><span class='banner'>" + esc(d.rationale) + "</span>" + (d.question ? "<br><b>question:</b> " + esc(d.question) : "") + (d.hint ? "<br><span class='banner'>hint: " + esc(d.hint) + "</span>" : "")) + "</dd></dl></section>";
    html += "<section><h2>Obligations</h2><p class='banner'>what is owed on this unit; an open one at or above the policy's line holds the unit</p>" + list(u.obligations || [], obligationLine) + "</section>";
    const traj = u.trajectory || { steps: [] };
    const cur = traj.steps.length ? currentStep(traj) : 0;
    const curAt = cur ? traj.steps[cur - 1].at : null;
    html += "<section><h2>Replay — the unit's records in time order</h2><p class='banner'>contract → attempts → tool executions → evidence → verdicts → decisions → obligations → deliveries; from the span projection, never the transcript. Click a row to step the lifecycle to it.</p>" +
      ((u.timeline || []).length ? "<table><tr><th>at</th><th>what</th><th>status</th><th>regulator</th><th>detail</th></tr>" + u.timeline.map((e) => "<tr class='step" + (curAt !== null && e.at === curAt ? " current" : "") + "' data-at='" + esc(e.at) + "'><td class='mono'>" + esc(e.at.slice(11, 19)) + "</td><td>" + (e.kind === "span" ? "<b>" + esc(e.name) + "</b>" : esc(e.name)) + (e.attempt ? " <span class='banner'>a" + e.attempt + "</span>" : "") + "</td><td>" + (e.status ? chip(e.status) : "—") + "</td><td class='mono'>" + esc(e.regulator || "") + "</td><td>" + esc(e.detail) + "</td></tr>").join("") + "</table>" : "<span class='empty'>no records yet</span>") + "</section>";
    const audit = u.audit || { evidence: [], verdicts: [], acceptances: [] };
    html += "<section><h2>Audit (S3*)</h2><p class='banner'>host-run evidence bound to a revision; the report's claims satisfy nothing</p><dl>" +
      "<dt>verdicts</dt><dd>" + list(audit.verdicts, (v) => "attempt " + v.attempt + ": " + verdictCell({ verdicts: [v] }) + " · " + v.evidence.length + " record(s) considered · " + esc(v.at) + (v.reasons.length ? "<br><span class='problem'>" + v.reasons.map(esc).join("<br>") + "</span>" : "")) + "</dd>" +
      "<dt>evidence</dt><dd>" + list(audit.evidence, (r) => chip(r.verdict) + " attempt " + r.attempt + " <span class='mono'>@" + esc(r.revision.slice(0, 7)) + "</span> <span class='mono'>" + esc(r.check) + "</span> [" + esc(r.class) + " → " + esc(r.criteria.join(", ") || "no criterion") + "] " + esc(r.observation.split("\n")[0]) + (r.command ? "<br><span class='banner mono'>" + esc(r.command.join(" ")) + " · " + esc(r.environment.node) + " " + esc(r.environment.platform) + "/" + esc(r.environment.arch) + "</span>" : "")) + "</dd>" +
      "<dt>human acceptances</dt><dd>" + list(audit.acceptances, (a) => chip(a.disposition) + " <span class='k'>" + esc(a.criterion) + "</span> <span class='mono'>@" + esc(a.revision.slice(0, 7)) + "</span> by " + esc(a.by) + (a.note ? " — " + esc(a.note) : "")) + "</dd></dl></section>";
    html += "<section><h2>Contract " + (c ? "<span class='mono'>" + esc(c.id) + " v" + c.version + "</span>" : "") + "</h2>";
    if (!c) html += "<p class='empty'>contract file missing</p>";
    else {
      html += "<p>" + esc(c.objective) + "</p>" + (c.contribution ? "<p class='banner'>" + esc(c.contribution) + "</p>" : "") +
        "<dl><dt>constraints</dt><dd>" + esc(c.constraintRefs.join(", ") || "—") + "</dd>" +
        "<dt>fixed</dt><dd>" + (c.fixed.length ? c.fixed.map((d) => "<div class='decision fixed'><span class='k'>" + esc(d.id) + "</span> <b>" + esc(d.subject) + "</b><br>" + esc(d.decision) + "<br><span class='banner'>authority: " + esc(d.authorityRef) + "</span></div>").join("") : "<span class='empty'>none</span>") + "</dd>" +
        "<dt>delegated</dt><dd>" + (c.delegated.length ? c.delegated.map((d) => "<div class='decision delegated'><span class='k'>" + esc(d.id) + "</span> <b>" + esc(d.subject) + "</b><br>bounds: " + esc(d.bounds) + "</div>").join("") : "<span class='empty'>none</span>") + "</dd>" +
        "<dt>unresolved</dt><dd>" + (c.unresolved.length ? c.unresolved.map((d) => "<div class='decision unresolved'><span class='k'>" + esc(d.id) + "</span> <b>" + esc(d.subject) + "</b><br>" + esc(d.reason) + "<br><span class='banner'>handling: " + esc(d.handling) + (d.obligationRef ? " · obligation " + esc(d.obligationRef) : "") + "</span></div>").join("") : "<span class='empty'>none</span>") + "</dd>" +
        "<dt>expected evidence</dt><dd>" + list(c.expectedEvidence, (e) => "<span class='k'>" + esc(e.id) + "</span> [" + esc(e.class) + (e.required ? ", required" : "") + "] " + esc(e.description)) + "</dd>" +
        "<dt>provenance</dt><dd>" + esc(c.provenance.createdBy) + " · " + esc(c.provenance.createdAt) + (c.provenance.sourceRevision ? " · <span class='mono'>" + esc(c.provenance.sourceRevision) + "</span>" : "") + "</dd></dl>";
    }
    html += "</section><section><h2>Result report</h2>";
    if (!rep) html += "<p class='empty'>no report: the unit has not called report_result against this contract version</p>";
    else {
      html += "<p>" + esc(rep.summary) + "</p><p class='banner'>reported " + esc(rep.reportedAt) + "</p><dl>" +
        "<dt>evidence</dt><dd>" + list(rep.evidence, (e) => "[" + esc(e.class) + "] <span class='mono'>" + esc(e.ref) + "</span>" + (e.observation ? " — " + esc(e.observation) : "")) + "</dd>" +
        "<dt>delegated choices</dt><dd>" + list(rep.delegatedResults, (d) => "<span class='k'>" + esc(d.decisionId) + "</span> " + esc(d.choice) + (d.rationale ? " — " + esc(d.rationale) : "")) + "</dd>" +
        "<dt>unresolved outcomes</dt><dd>" + list(rep.unresolvedOutcomes, (d) => "<span class='k'>" + esc(d.decisionId) + "</span> <b>" + esc(d.outcome) + "</b> — " + esc(d.note)) + "</dd>" +
        "<dt>emergent decisions (not allocated by the contract)</dt><dd>" + list(rep.emergentDecisions, (d) => "<b>" + esc(d.subject) + "</b>: " + esc(d.choiceOrQuestion) + " · consequence if wrong: " + esc(d.consequenceIfWrong)) + "</dd>" +
        "<dt>deviations</dt><dd>" + list(rep.deviations, (d) => "<b>" + esc(d.kind) + (d.ref ? " (" + esc(d.ref) + ")" : "") + "</b> — " + esc(d.description)) + "</dd>" +
        "<dt>residual uncertainty</dt><dd>" + list(rep.residualUncertainty, (d) => "<b>" + esc(d.subject) + "</b>: " + esc(d.reason) + " · consequence if wrong: " + esc(d.consequenceIfWrong)) + "</dd></dl>";
    }
    html += "</section>";
    const keepScroll = el.scrollTop;
    el.innerHTML = html;
    el.scrollTop = keepScroll;
    el.querySelectorAll("tr.step[data-at]").forEach((row) => row.addEventListener("click", () => {
      // The latest step at or before the record's time; the first step when nothing precedes it.
      const steps = traj.steps;
      let k = 1;
      for (let i = 0; i < steps.length; i++) if (steps[i].at <= row.dataset.at) k = i + 1;
      stepTo(k);
    }));
  }

  async function refresh() {
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (!res.ok) throw new Error("status " + res.status);
      view = await res.json();
      render();
    } catch (error) {
      document.getElementById("meta").textContent = "could not read status: " + error.message;
    }
  }
  function schedule() { clearInterval(timer); timer = paused ? null : setInterval(refresh, 5000); }
  const seqSvg = document.querySelector("#sequence svg.sequence");
  if (seqSvg) seqSvg.querySelectorAll("[data-reg]").forEach((g) => g.addEventListener("click", () => select({ kind: "regulator", id: g.dataset.reg })));
  document.getElementById("toggle").addEventListener("click", (e) => { paused = !paused; e.target.textContent = paused ? "resume refresh" : "pause refresh"; schedule(); render(); });
  refresh(); schedule();
})();
</script>
</body>
</html>
`;
