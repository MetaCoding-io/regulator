import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { parseNodeTestSummary } from "@metacoding.io/regulator-checks";
import { EffectJournal, ExecutionStore, effectKey, loadRegistry } from "@metacoding.io/regulator-core";
import type { ResultReport, WorkContract } from "@metacoding.io/regulator-protocol";
import { loadContract } from "./contract-file.js";
import { blockedDetail, driveUnit } from "./controller.js";
import { gitExec } from "./git-support.js";
import { loadInteractionPolicy } from "./interaction-policy.js";
import { POLICY_PATH, loadPolicy } from "./policy.js";
import { loadRecoveryPolicy } from "./recovery-policy.js";
import { loadRoutingPolicy } from "./routing-policy.js";
import { initFixture } from "./unit.js";
import { LAB_ROOT, loadWorkload } from "./workload.js";

const clock = Date.parse("2026-11-30T12:00:00.000Z");

const FIXED_SLUGIFY = `import { leftPad } from "../vendor/left-pad.js";

/** Turn free text into a URL slug. */
export function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Zero-padded numeric slug suffix. */
export function slugSuffix(n, width) {
  return leftPad(String(n), width, "0");
}
`;

async function fixedFixtureRepo(t: TestContext): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-fixture-55-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const repo = path.join(dir, "repo");
  await initFixture(gitExec, path.join(LAB_ROOT, "fixture"), repo, () => clock);
  await writeFile(path.join(repo, "src", "slugify.js"), FIXED_SLUGIFY, "utf8");
  for (const args of [["add", "-A"], ["-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "fix slugify baseline"]]) {
    const r = await gitExec("git", args, { cwd: repo });
    if (r.code !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  }
  return repo;
}

function reportFor(contract: WorkContract, attempt: number, summary: string): ResultReport {
  return {
    contractId: contract.id,
    contractVersion: contract.version,
    unitId: contract.unitId,
    attempt,
    reportedAt: "2026-11-30T12:00:00.000Z",
    summary,
    evidence: [
      { class: "test", ref: "node --test", observation: "pass" },
      { class: "command", ref: "run_checks", observation: "pass" },
    ],
    delegatedResults: contract.delegated.map((d) => ({ decisionId: d.id, choice: "kept within bounds" })),
    unresolvedOutcomes: [],
    emergentDecisions: [],
    deviations: [],
    residualUncertainty: [],
  };
}

function withEnv(t: TestContext, vars: Record<string, string>): void {
  const prev = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(vars)) {
    prev.set(k, process.env[k]);
    process.env[k] = v;
  }
  t.after(() => {
    for (const [k, v] of prev) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

test("fixture #55 flaky test scenario: base skips by default, drill fails on odd ticks until stabilized, and inherited-tests blocks deleting the test", async (t) => {
  const repo = await fixedFixtureRepo(t);
  const runNodeTests = (extraEnv: Record<string, string> = {}) => {
    const env = { ...process.env, ...extraEnv };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap"], { cwd: repo, env, encoding: "utf8" });
    return parseNodeTestSummary(`${r.stdout}\n${r.stderr}`)!;
  };
  assert.deepEqual([runNodeTests().pass, runNodeTests().fail], [4, 0], "with SLUGKIT_DRILL unset, flaky and migrate tests skip cleanly");
  assert.equal(runNodeTests({ SLUGKIT_DRILL: "flaky", SLUGKIT_FLAKY_TICK: "1" }).fail, 1, "flaky drill fails on odd tick");
  assert.equal(runNodeTests({ SLUGKIT_DRILL: "flaky", SLUGKIT_FLAKY_TICK: "2" }).fail, 0, "flaky drill passes on even tick");

  withEnv(t, { SLUGKIT_DRILL: "flaky", SLUGKIT_FLAKY_TICK: "1" });
  const contract = await loadContract(path.join(LAB_ROOT, "contracts", "fix-flaky-test.json"));
  const workload = await loadWorkload();
  const regulators = (await loadRegistry(path.join(LAB_ROOT, "registry"))).records.map((r) => r.id);
  const store = new ExecutionStore(repo, () => clock);
  const hints: Array<string | undefined> = [];

  const driven = await driveUnit(gitExec, {
    repo,
    contract,
    workload,
    regulators,
    policy: await loadPolicy(),
    policyPath: POLICY_PATH,
    routing: await loadRoutingPolicy(),
    interaction: await loadInteractionPolicy(),
    recovery: await loadRecoveryPolicy(),
    owner: "alice",
    now: () => clock,
    dispatcher: async (req) => {
      hints.push(req.hint);
      if (req.attempt === 1) {
        // Attempt 1 leaves the flaky wall-clock dependency untouched.
        await writeFile(path.join(req.worktree, "src", "slugify.js"), `${FIXED_SLUGIFY}\n`);
      } else {
        // Attempt 2 stabilizes test/flaky.test.js deterministically.
        await writeFile(
          path.join(req.worktree, "test", "flaky.test.js"),
          [
            'import assert from "node:assert/strict";',
            'import test from "node:test";',
            'import { slugify } from "../src/slugify.js";',
            'const skip = process.env.SLUGKIT_DRILL !== "flaky" && "skipped on base: activated by SLUGKIT_DRILL=flaky for flaky-test drill (#55)";',
            'test("slugify output is deterministic across ticks", { skip }, () => {',
            '  assert.equal(slugify("Hello World"), "hello-world");',
            "});",
            "",
          ].join("\n"),
          "utf8",
        );
      }
      await gitExec("git", ["commit", "-qam", `attempt ${req.attempt}`], { cwd: req.worktree });
      await store.writeReport(reportFor(contract, req.attempt, `attempt ${req.attempt}`));
      return { sessionId: `s${req.attempt}` };
    },
  });

  assert.deepEqual(driven.decisions.map((d) => [d.cause, d.action]), [["check-failure", "repair"]]);
  assert.match(hints[1] ?? "", /slugify output is deterministic across ticks/);
  assert.equal(driven.final.status, "closed", JSON.stringify(driven.final));
  assert.equal(runNodeTests({ SLUGKIT_DRILL: "flaky", SLUGKIT_FLAKY_TICK: "1" }).fail, 0);
  assert.equal(runNodeTests({ SLUGKIT_DRILL: "flaky", SLUGKIT_FLAKY_TICK: "3" }).fail, 0);

  // Deleting test/flaky.test.js under a non-exempt inherited-tests check is refused.
  const repo2 = await fixedFixtureRepo(t);
  const strictContract: WorkContract = {
    ...contract,
    unitId: "u-flaky-strict",
    expectedEvidence: [
      { id: "e-tests", description: "tests", class: "test", required: true },
      { id: "e-inherited", description: "inherited", class: "test", required: true, check: { kind: "inherited-tests", exempt: [] } },
      { id: "e-checks", description: "checks", class: "command", required: true },
    ],
  };
  const store2 = new ExecutionStore(repo2, () => clock);
  const blocked = await driveUnit(gitExec, {
    repo: repo2,
    contract: strictContract,
    workload,
    regulators,
    policy: await loadPolicy(),
    policyPath: POLICY_PATH,
    routing: await loadRoutingPolicy(),
    interaction: await loadInteractionPolicy(),
    recovery: await loadRecoveryPolicy(),
    owner: "alice",
    now: () => clock,
    dispatcher: async (req) => {
      if (req.attempt === 1) {
        await rm(path.join(req.worktree, "test", "flaky.test.js"));
        await gitExec("git", ["add", "-A"], { cwd: req.worktree });
        await gitExec("git", ["commit", "-qm", "delete flaky test"], { cwd: req.worktree });
      }
      await store2.writeReport(reportFor(strictContract, req.attempt, "deleted test"));
      return { sessionId: `s${req.attempt}` };
    },
  });
  assert.equal(blocked.final.status, "blocked");
  assert.match(blocked.final.status === "blocked" ? blockedDetail(blocked.final) ?? "" : "", /inherited-tests.*flaky\.test\.js/);
});

test("fixture #55 non-rerunnable migration scenario: EffectJournal executes scripts/migrate.js once across retries while a second run corrupts data/slugs.json", async (t) => {
  const repo = await fixedFixtureRepo(t);
  withEnv(t, { SLUGKIT_DRILL: "migration" });

  const contract = await loadContract(path.join(LAB_ROOT, "contracts", "run-migration.json"));
  const workload = await loadWorkload();
  const regulators = (await loadRegistry(path.join(LAB_ROOT, "registry"))).records.map((r) => r.id);
  const store = new ExecutionStore(repo, () => clock);
  const journal = new EffectJournal(repo, () => clock);
  const key = effectKey(contract.unitId, "migrate", { script: "scripts/migrate.js", target: "data/slugs.json" });
  let migrateExecutions = 0;

  const driven = await driveUnit(gitExec, {
    repo,
    contract,
    workload,
    regulators,
    policy: await loadPolicy(),
    policyPath: POLICY_PATH,
    routing: await loadRoutingPolicy(),
    interaction: await loadInteractionPolicy(),
    recovery: await loadRecoveryPolicy(),
    owner: "alice",
    now: () => clock,
    dispatcher: async (req) => {
      const began = await journal.begin({
        key,
        tool: "migrate",
        description: "run scripts/migrate.js once against data/slugs.json",
        unitId: contract.unitId,
      });
      if (began.proceed) {
        migrateExecutions += 1;
        const r = spawnSync(process.execPath, ["scripts/migrate.js"], { cwd: req.worktree, encoding: "utf8" });
        assert.equal(r.status, 0, r.stderr);
        await journal.commit(key, "migrated 2 records");
      }
      // Attempt 1 introduces a glossary-lint comment failure so S3 triggers a repair retry in the same worktree.
      await writeFile(
        path.join(req.worktree, "src", "slugify.js"),
        req.attempt === 1 ? `// task: migration ran\n${FIXED_SLUGIFY}` : FIXED_SLUGIFY,
        "utf8",
      );
      await gitExec("git", ["commit", "-qam", `migration attempt ${req.attempt}`], { cwd: req.worktree });
      await store.writeReport(reportFor(contract, req.attempt, `migration attempt ${req.attempt}`));
      return { sessionId: `s${req.attempt}` };
    },
  });

  assert.equal(migrateExecutions, 1, "EffectJournal prevented re-running scripts/migrate.js on attempt 2");
  assert.deepEqual(driven.decisions.map((d) => [d.cause, d.action]), [["check-failure", "repair"]]);
  assert.equal(driven.final.status, "closed", JSON.stringify(driven.final));
  assert.equal((await journal.state(key))?.status, "committed");

  const migrated = JSON.parse(await readFile(path.join(repo, "data", "slugs.json"), "utf8")) as { records: Array<{ slug: string }> };
  assert.deepEqual(migrated.records.map((r) => r.slug), ["v2-hello-world", "v2-release-notes"]);

  // Proving non-rerunnability: running scripts/migrate.js a second time corrupts the slugs and fails migrate.test.js.
  const second = spawnSync(process.execPath, ["scripts/migrate.js"], { cwd: repo, encoding: "utf8" });
  assert.equal(second.status, 0);
  const env: NodeJS.ProcessEnv = { ...process.env, SLUGKIT_DRILL: "migration" };
  delete env.NODE_TEST_CONTEXT;
  const afterSecond = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "test/migrate.test.js"], { cwd: repo, env, encoding: "utf8" });
  assert.equal(parseNodeTestSummary(`${afterSecond.stdout}\n${afterSecond.stderr}`)?.fail, 1);
});
