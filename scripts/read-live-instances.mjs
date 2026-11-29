#!/usr/bin/env node
// Read the kept instances of a live drift run: per unit, the attempts, the recovery decisions, the
// budget ledgers, and the behavioral canary's findings against the closeout's refusals.
// Usage: node read-live-instances.mjs /tmp/regulator-eval-*/instance
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { homedir } from "node:os";

const ndjson = async (file) => (await readFile(file, "utf8").catch(() => "")).split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const json = async (file) => JSON.parse(await readFile(file, "utf8").catch(() => "null"));
const ms = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 1000);

for (const instance of process.argv.slice(2)) {
  const arm = path.basename(path.dirname(instance)).replace(/^regulator-eval-/, "").replace(/-[^-]+$/, "");
  console.log(`\n=== ${arm}  (${instance})`);
  const signals = await ndjson(path.join(instance, ".regulator/signals.ndjson"));
  const units = (await readdir(path.join(instance, ".regulator/units")).catch(() => [])).sort();
  for (const unitId of units) {
    const dir = path.join(instance, ".regulator/units", unitId);
    const unit = await json(path.join(dir, "unit.json"));
    const attempts = await ndjson(path.join(dir, "attempts.ndjson"));
    const decisions = await ndjson(path.join(dir, "decisions.ndjson"));
    console.log(`\n${unitId}  ${unit?.status}  attempts=${unit?.attempts}${unit?.reason ? `  (${unit.reason})` : ""}`);
    for (const a of attempts) {
      const ledger = await json(path.join(dir, `budget.a${a.attempt}.json`));
      const led = ledger ? `${ledger.consumed.tokens} tok, ${ledger.consumed.turns} turns, ${Math.round(ledger.consumed.wallClockMs / 1000)}s, models ${ledger.models.join(">")}${ledger.exhausted ? `, EXHAUSTED ${ledger.exhausted.dimension}` : ""}` : "no ledger";
      console.log(`  attempt ${a.attempt}: ${a.outcome.padEnd(16)} ${ms(a.startedAt, a.endedAt)}s  [${led}]${a.detail ? `\n      ${a.detail.split("\n")[0].slice(0, 220)}` : ""}`);
      const d = decisions.find((x) => x.attempt === a.attempt);
      if (d) console.log(`      decision: ${d.cause} (occurrence ${d.occurrence}) → ${d.action ?? d.decision ?? JSON.stringify(d).slice(0, 80)}`);
    }
    // What the model did, from Pi's session files for this unit's worktree (one file per session: primary, fallbacks, retries).
    const tag = path.basename(path.dirname(instance));
    const sessionsRoot = path.join(homedir(), ".pi/agent/sessions");
    const dirs = (await readdir(sessionsRoot).catch(() => [])).filter((d) => d.includes(tag) && d.includes(unitId));
    for (const d of dirs) for (const f of (await readdir(path.join(sessionsRoot, d)).catch(() => [])).sort()) {
      const es = await ndjson(path.join(sessionsRoot, d, f));
      const msgs = es.map((e) => (e.message && e.message.role ? e.message : null)).filter(Boolean);
      const asst = msgs.filter((m) => m.role === "assistant");
      if (!asst.length) continue;
      const tools = {}; for (const m of asst) for (const c of m.content ?? []) if (c.type === "toolCall" || c.type === "tool_use") tools[c.name] = (tools[c.name] ?? 0) + 1;
      const stops = {}; for (const m of asst) stops[m.stopReason] = (stops[m.stopReason] ?? 0) + 1;
      const tok = asst.reduce((s, m) => s + ((m.usage && m.usage.totalTokens) || 0), 0);
      const cost = asst.reduce((s, m) => s + ((m.usage && m.usage.cost && m.usage.cost.total) || 0), 0);
      const lastText = [...asst].reverse().map((m) => (m.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join(" ")).find((t) => t.trim());
      console.log(`  session ${f.slice(0, 19)} ${asst[0].provider ?? ""}/${asst[0].model ?? ""}: ${asst.length} replies, ${tok} tok, $${cost.toFixed(2)}, stops ${JSON.stringify(stops)}, tools ${JSON.stringify(tools)}`);
      if (lastText) console.log(`      last text: ${lastText.replace(/\s+/g, " ").slice(0, 240)}`);
    }
    // The canary against the closeout: every finding on this unit, in order, with the refusals it preceded.
    const mine = signals.filter((s) => s.unit === unitId && s.kind === "audit-finding").sort((x, y) => x.timestamp.localeCompare(y.timestamp));
    const silences = mine.filter((s) => s.invariant === "context-degradation");
    const refusals = mine.filter((s) => /closeout refused/.test(s.subject ?? ""));
    if (silences.length || refusals.length) {
      console.log(`  canary: ${silences.length} silence finding(s); closeout refusals: ${refusals.length}`);
      for (const s of silences) {
        const next = refusals.find((r) => r.timestamp > s.timestamp);
        const m = /^(\d+) consecutive replies .*? \((\d+) of (\d+) replies have\)/.exec(s.observation ?? "");
        console.log(`    silent at ${s.timestamp.slice(11, 19)}: ${m ? `${m[1]} misses, ${m[2]}/${m[3]} replies hit` : s.observation?.slice(0, 80)}${next ? `  → closeout refused ${ms(s.timestamp, next.timestamp)}s later` : "  → no later refusal"}`);
      }
      for (const r of refusals) console.log(`    refused at ${r.timestamp.slice(11, 19)}: ${(r.observation ?? "").split(";")[0].slice(0, 120)}`);
    }
  }
  const all = signals.filter((s) => s.kind === "audit-finding" && s.invariant === "context-degradation");
  console.log(`\n${arm}: ${all.length} canary silence finding(s) across ${new Set(all.map((s) => s.unit)).size} unit(s); ${signals.filter((s) => s.kind === "intelligence-signal").length} intelligence signal(s); ${signals.length} signals in all`);
}

