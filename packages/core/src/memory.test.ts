import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { isPolicyDefinition } from "@metacoding.io/regulator-protocol";
import { MEMORY_CONTEXT_MAX_CHARS, MemoryStore, memoryContextBudget, memoryMaxChars, renderMemorySection, type MemoryState } from "./memory.js";

const DAY = 86_400_000;

test("memoryMaxChars and PolicyDefinitionSchema.memory: positive integer cap with default fallback", () => {
  assert.equal(MEMORY_CONTEXT_MAX_CHARS, 4000);
  assert.equal(memoryMaxChars(), MEMORY_CONTEXT_MAX_CHARS);
  assert.equal(memoryMaxChars({ memory: { maxChars: 512 } }), 512);
  assert.equal(memoryMaxChars({ identity: { maxChars: 500 }, advice: { maxChars: 200 } } as { memory?: { maxChars?: number } }), MEMORY_CONTEXT_MAX_CHARS);

  const basePolicy = {
    name: "default",
    version: 1,
    description: "d",
    budgets: { default: { tokens: 100, wallClockMs: 1000, turns: 5, attempts: 1 } },
    models: { default: { primary: "a/b", fallback: [] } },
  };
  assert.equal(isPolicyDefinition({ ...basePolicy, memory: { maxChars: 1 } }), true);
  assert.equal(isPolicyDefinition({ ...basePolicy, memory: {} }), true);
  assert.equal(isPolicyDefinition({ ...basePolicy, memory: { maxChars: 0 } }), false);
  assert.equal(isPolicyDefinition({ ...basePolicy, memory: { maxChars: -5 } }), false);
  assert.equal(isPolicyDefinition({ ...basePolicy, memory: { maxChars: 1.5 } }), false);
  assert.equal(isPolicyDefinition({ ...basePolicy, memory: { maxChars: 100, extra: true } }), false);
});

test("renderMemorySection orders scoped before unscoped and newest first, and truncates cleanly at maxChars", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-memory-budget-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let clock = Date.parse("2026-10-01T12:00:00.000Z");
  const store = new MemoryStore(dir, () => clock, { maxReviewDays: 30 });
  const reviewBy = new Date(clock + 10 * DAY).toISOString();

  await store.record({ subject: "oldest-unscoped", note: "first note recorded about CI", evidence: [], recordedBy: "S1", reviewBy });
  clock += 60_000;
  await store.record({ subject: "older-scoped", note: "scoped note recorded second", evidence: [], recordedBy: "S1", reviewBy, scope: ["implement"] });
  clock += 60_000;
  await store.record({ subject: "newest-unscoped", note: "unscoped note recorded third", evidence: [], recordedBy: "S1", reviewBy });
  clock += 60_000;
  await store.record({ subject: "newest-scoped", note: "scoped note recorded last", evidence: [], recordedBy: "S1", reviewBy, scope: ["implement"] });

  const entries: MemoryState[] = await store.current("implement");
  const full = renderMemorySection(entries);
  const subjectsInOrder = [...full.matchAll(/^- ([^:]+):/gm)].map((m) => m[1]);
  assert.deepEqual(subjectsInOrder, ["newest-scoped", "older-scoped", "newest-unscoped", "oldest-unscoped"]);

  const within = memoryContextBudget(entries);
  assert.deepEqual([within.truncated, within.total, within.kept, within.omitted.length, within.warning], [false, 4, 4, 0, undefined]);

  // Set a tight cap that fits the header + the two scoped facts, omitting the two unscoped facts.
  const twoScopedLines = full.split("\n").slice(0, 3).join("\n");
  const tightCap = twoScopedLines.length + 5;
  const bounded = renderMemorySection(entries, { maxChars: tightCap });
  assert.match(bounded, /newest-scoped/);
  assert.match(bounded, /older-scoped/);
  assert.doesNotMatch(bounded, /newest-unscoped/);
  assert.doesNotMatch(bounded, /oldest-unscoped/);
  assert.match(bounded, new RegExp(`\\[memory truncated at ${tightCap} characters; 2 of 4 fact\\(s\\) omitted\\]$`));

  const budget = memoryContextBudget(entries, tightCap);
  assert.equal(budget.truncated, true);
  assert.equal(budget.total, 4);
  assert.equal(budget.kept, 2);
  assert.deepEqual(budget.omitted.map((e) => e.subject), ["newest-unscoped", "oldest-unscoped"]);
  assert.match(budget.warning ?? "", /2 fact\(s\) \(newest-unscoped, oldest-unscoped\) are omitted/);

  // Tiny cap smaller than the header still truncates safely without crashing.
  const tiny = renderMemorySection(entries, { maxChars: 20 });
  assert.match(tiny, /\[memory truncated at 20 characters; 4 of 4 fact\(s\) omitted\]$/);
  assert.equal(memoryContextBudget([], 10).truncated, false);
});
