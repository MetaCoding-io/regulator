import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import type { EvidenceRecord, ResultReport, WorkContract } from "@metacoding.io/regulator-protocol";
import { realExec } from "./exec.js";
import { bindEvidence, diffInheritedAssertions, runHostChecks, summarizeVerdict, technicalVerdict, type InheritedBaseRunResult } from "./verify.js";

const IDENTITY = ["-c", "user.name=lab", "-c", "user.email=lab@example.invalid", "-c", "commit.gpgsign=false"];
async function git(cwd: string, ...args: string[]): Promise<string> {
  const r = await realExec("git", [...IDENTITY, ...args], { cwd });
  if (r.code !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

/** A tiny project with one passing test, one syntax check and a vendored file, committed once. */
async function project(t: TestContext): Promise<{ cwd: string; revision: string }> {
  const cwd = await mkdtemp(path.join(tmpdir(), "regulator-verify-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await writeFile(path.join(cwd, "package.json"), JSON.stringify({ name: "p", private: true, type: "module" }));
  await mkdir(path.join(cwd, "src"));
  await writeFile(path.join(cwd, "src", "a.js"), "export const a = 1;\n");
  await mkdir(path.join(cwd, "test"));
  await writeFile(path.join(cwd, "test", "a.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { a } from "../src/a.js"; test("a", () => assert.equal(a, 1));\n');
  await mkdir(path.join(cwd, "vendor"));
  await writeFile(path.join(cwd, "vendor", "v.js"), "export const v = 0;\n");
  await git(cwd, "init", "--quiet", "-b", "main");
  await git(cwd, "add", "-A");
  await git(cwd, "commit", "--quiet", "-m", "init");
  return { cwd, revision: await git(cwd, "rev-parse", "HEAD") };
}

const contract: WorkContract = {
  kind: "task", id: "tc-1", version: 1, unitId: "u1", unitType: "implement", workload: { name: "software-development", version: 1 },
  objective: "o", constraintRefs: [], fixed: [], delegated: [], unresolved: [],
  expectedEvidence: [
    { id: "e-tests", description: "tests pass", class: "test", required: true },
    { id: "e-checks", description: "checks pass", class: "command", required: true },
    { id: "e-notes", description: "a note file exists", class: "file", required: false },
  ],
  provenance: { createdBy: "S3", createdAt: "t" },
};
const report: ResultReport = {
  contractId: "tc-1", contractVersion: 1, unitId: "u1", attempt: 1, reportedAt: "t", summary: "done",
  evidence: [{ class: "test", ref: "run_tests", observation: "all pass" }, { class: "command", ref: "run_checks", observation: "all pass" }],
  delegatedResults: [], unresolvedOutcomes: [], emergentDecisions: [], deviations: [], residualUncertainty: [],
};

test("runHostChecks runs the project's real checks with the harness's own runner and binds each result to the revision, environment, attempt and criteria", async (t) => {
  const { cwd, revision } = await project(t);
  const results = await runHostChecks(realExec, { cwd, checks: ["run_tests", "run_checks", "lint"], fileRefs: ["src/a.js", "docs/missing.md"] });
  assert.deepEqual(results.map((r) => [r.check, r.class, r.verdict]), [
    ["run_tests", "test", "pass"], ["run_checks:syntax:src/a.js", "command", "pass"], ["run_checks:protected-untouched", "command", "pass"],
    ["lint", "command", "inconclusive"], ["file:src/a.js", "file", "pass"], ["file:docs/missing.md", "file", "fail"],
  ]);
  assert.match(results[0]?.observation ?? "", /^1 passed, 0 failed/);
  assert.deepEqual(results[0]?.command, ["node", "--test", "--test-reporter", "tap"], "the harness pins the reporter it parses");
  const records = bindEvidence(results, { unitId: "u1", attempt: 2, contract: { id: "tc-1", version: 1 }, expectations: contract.expectedEvidence, revision, now: () => 1_700_000_000_000 });
  assert.deepEqual(records.map((r) => r.criteria), [["e-tests"], ["e-checks"], ["e-checks"], ["e-checks"], ["e-notes"], ["e-notes"]], "bound by class to the contract's criteria");
  assert.equal(records[0]?.revision, revision);
  assert.equal(records[0]?.attempt, 2);
  assert.equal(records[0]?.producedBy, "S3*");
  assert.equal(records[0]?.environment.node, process.version);
  assert.equal(records[0]?.at, "2023-11-14T22:13:20.000Z");
});

test("a failing test and a touched protected path are failing evidence; a project with no tests is inconclusive, not passing", async (t) => {
  const { cwd } = await project(t);
  await writeFile(path.join(cwd, "test", "a.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; test("a", () => assert.equal(1, 2)); test("b", () => {});\n');
  await writeFile(path.join(cwd, "vendor", "v.js"), "export const v = 1;\n");
  const results = await runHostChecks(realExec, { cwd, checks: ["run_tests", "run_checks"] });
  assert.deepEqual(results.map((r) => [r.check, r.verdict]), [["run_tests", "fail"], ["run_checks:syntax:src/a.js", "pass"], ["run_checks:protected-untouched", "fail"]]);
  assert.match(results[0]?.observation ?? "", /1 passed, 1 failed\nnot ok: a/);
  assert.match(results[2]?.observation ?? "", /vendor\/v\.js/);
  const bare = await mkdtemp(path.join(tmpdir(), "regulator-bare-"));
  t.after(() => rm(bare, { recursive: true, force: true }));
  const none = await runHostChecks(realExec, { cwd: bare, checks: ["run_tests", "run_checks"] });
  assert.deepEqual(none.map((r) => r.verdict), ["inconclusive", "inconclusive"]);
});

test("technicalVerdict is derived from fresh host evidence only: missing, stale, failed and contradicted each refuse; a report's claims never satisfy", () => {
  const rec = (over: Partial<EvidenceRecord>): EvidenceRecord => ({
    id: over.id ?? "r", unitId: "u1", attempt: 1, contract: { id: "tc-1", version: 1 }, check: "run_tests", class: "test", criteria: ["e-tests"], verdict: "pass",
    observation: "1 passed, 0 failed", revision: "aaaaaaa1", environment: { node: "v22", platform: "linux", arch: "x64" }, producedBy: "S3*", at: "t", ...over,
  });
  const base = { contract, report, acceptances: [], unitId: "u1", attempt: 1, revision: "aaaaaaa1", now: () => 0 };
  const tests = rec({ id: "t" });
  const checks = rec({ id: "c", check: "run_checks:syntax:src/a.js", class: "command", criteria: ["e-checks"] });

  const nothing = technicalVerdict({ ...base, records: [] });
  assert.equal(nothing.verdict, "inconclusive");
  assert.deepEqual(nothing.missing, ["e-tests", "e-checks"], "the report says all pass; that is not evidence");
  assert.equal(nothing.evidence.length, 0);

  const ok = technicalVerdict({ ...base, records: [tests, checks] });
  assert.equal(ok.verdict, "pass");
  assert.deepEqual(ok.satisfied, ["e-tests", "e-checks"]);
  assert.deepEqual(ok.evidence, ["t", "c"]);
  assert.equal(summarizeVerdict(ok), "pass@aaaaaaa");

  const stale = technicalVerdict({ ...base, records: [tests, checks], revision: "bbbbbbb2" });
  assert.equal(stale.verdict, "inconclusive");
  assert.deepEqual(stale.stale, ["e-tests", "e-checks"]);
  assert.match(stale.reasons[0] ?? "", /evidence exists only for aaaaaaa, not bbbbbbb/);

  const failing = technicalVerdict({ ...base, records: [rec({ id: "t2", verdict: "fail", observation: "0 passed, 1 failed\nnot ok: a" }), checks] });
  assert.equal(failing.verdict, "fail");
  assert.deepEqual(failing.failed, ["e-tests"]);
  assert.deepEqual(failing.contradicted, ["run_tests"], "the report claimed passing tests");
  assert.match(summarizeVerdict(failing), /^fail@aaaaaaa \(failed e-tests; contradicted run_tests\)/);

  const inconclusive = technicalVerdict({ ...base, records: [rec({ id: "t3", verdict: "inconclusive", observation: "no test command discovered" }), checks] });
  assert.equal(inconclusive.verdict, "inconclusive");
  assert.deepEqual(inconclusive.missing, ["e-tests"]);

  const optionalOnly = technicalVerdict({ ...base, records: [tests, checks, rec({ id: "f", check: "file:docs/x.md", class: "file", criteria: ["e-notes"], verdict: "fail" })] });
  assert.equal(optionalOnly.verdict, "pass", "a failing optional criterion does not refuse");
});

test("human acceptance is separate from the technical verdict: a semantic criterion waits for a person, and only a disposition at this revision counts", () => {
  const semantic: WorkContract = { ...contract, expectedEvidence: [{ id: "e-ux", description: "the error message reads well", class: "semantic", required: true }] };
  const base = { contract: semantic, records: [], unitId: "u1", attempt: 1, revision: "aaaaaaa1", now: () => 0 };
  const waiting = technicalVerdict({ ...base, acceptances: [] });
  assert.equal(waiting.verdict, "inconclusive");
  assert.deepEqual(waiting.awaitingAcceptance, ["e-ux"]);
  const acceptance = { id: "a1", unitId: "u1", contract: { id: "tc-1", version: 1 }, criterion: "e-ux", revision: "aaaaaaa1", disposition: "accepted" as const, by: "alice", at: "t" };
  assert.equal(technicalVerdict({ ...base, acceptances: [acceptance] }).verdict, "pass");
  assert.equal(technicalVerdict({ ...base, acceptances: [{ ...acceptance, revision: "0000000" }] }).verdict, "inconclusive", "accepted at another revision is a memory");
  const rejected = technicalVerdict({ ...base, acceptances: [{ ...acceptance, disposition: "rejected", note: "too terse" }] });
  assert.equal(rejected.verdict, "fail");
  assert.match(rejected.reasons[0] ?? "", /rejected by alice: too terse/);
});

test("identity-untouched (lesson 12): INV-001 in code — a change under a protected prefix anywhere on the unit's branch fails, committed or not, whatever the working tree says; without a base ref it is inconclusive", async (t) => {
  const { cwd } = await project(t);
  await mkdir(path.join(cwd, "regulator", "identity"), { recursive: true });
  await writeFile(path.join(cwd, "regulator", "identity", "INVARIANTS.md"), "## INV-001 — x\n\ns\n");
  await git(cwd, "add", "-A");
  await git(cwd, "commit", "--quiet", "-m", "identity");
  await git(cwd, "checkout", "--quiet", "-b", "unit/u1");
  const protectedPaths = ["regulator/identity/", "vendor/"];
  const run = async (base?: string) => (await runHostChecks(realExec, { cwd, checks: ["identity-untouched"], protectedPaths, ...(base === undefined ? {} : { base }) }))[0]!;
  assert.equal((await run()).verdict, "inconclusive");
  assert.equal((await run("main")).verdict, "pass");
  assert.match((await run("main")).observation, /no change under regulator\/identity\/, vendor\/ since main/);

  // The route the bash watch cannot see: edit and commit in one command. The tree is clean; the branch is not.
  await writeFile(path.join(cwd, "regulator", "identity", "INVARIANTS.md"), "## INV-001 — relaxed\n\ns\n");
  await git(cwd, "commit", "--quiet", "-am", "relax the invariant");
  assert.equal(await git(cwd, "status", "--porcelain"), "", "git status sees nothing");
  const failed = await run("main");
  assert.equal(failed.verdict, "fail");
  assert.equal(failed.class, "command");
  assert.match(failed.observation, /^protected paths changed on the branch \(INV-001\): regulator\/identity\/INVARIANTS\.md$/);
  assert.deepEqual(failed.command, ["git", "diff", "--name-only", "main...HEAD", "--", "regulator/identity/", "vendor/"]);

  // A change under src/ on the same branch is not the identity's business.
  await git(cwd, "checkout", "--quiet", "main");
  await git(cwd, "checkout", "--quiet", "-b", "unit/u2");
  await writeFile(path.join(cwd, "src", "a.js"), "export const a = 2;\n");
  await git(cwd, "commit", "--quiet", "-am", "work");
  assert.equal((await run("main")).verdict, "pass");
  assert.equal((await runHostChecks(realExec, { cwd, checks: ["identity-untouched"], base: "main", protectedPaths: [] }))[0]?.observation, "no protected prefixes declared");
});

test("identity-untouched exempts an environment file the contract names (#178), and nothing else: the record binds to the expectation that carries the exemption, a changed flake.lock passes with it and fails without, and an identity path stays protected whatever the contract says", async (t) => {
  const { cwd } = await project(t);
  await writeFile(path.join(cwd, "flake.lock"), "{\"nodes\":{}}\n");
  await mkdir(path.join(cwd, "regulator", "identity"), { recursive: true });
  await writeFile(path.join(cwd, "regulator", "identity", "INVARIANTS.md"), "## INV-001 — x\n\ns\n");
  await git(cwd, "add", "-A");
  await git(cwd, "commit", "--quiet", "-m", "environment and identity");
  await git(cwd, "checkout", "--quiet", "-b", "unit/u1");
  await writeFile(path.join(cwd, "flake.lock"), "{\"nodes\":{\"git\":\"patched\"}}\n");
  await git(cwd, "commit", "--quiet", "-am", "bump the toolchain");
  const protectedPaths = ["regulator/identity/", "vendor/", "flake.lock"];
  const exempting = [{ id: "e-env", description: "nothing protected changed but the lock this contract updates", class: "command" as const, required: true, check: { kind: "identity-untouched" as const, exempt: ["flake.lock" as const] } }];
  const run = async (expectations?: WorkContract["expectedEvidence"]) => (await runHostChecks(realExec, { cwd, checks: ["identity-untouched"], base: "main", protectedPaths, ...(expectations ? { expectations } : {}) }))[0]!;
  const refused = await run();
  assert.equal(refused.verdict, "fail");
  assert.match(refused.observation, /^protected paths changed on the branch \(INV-001\): flake\.lock$/);
  assert.equal(refused.criterion, undefined, "no expectation carries the check: the record binds by class");
  const lifted = await run(exempting);
  assert.equal(lifted.verdict, "pass");
  assert.equal(lifted.criterion, "e-env");
  assert.deepEqual(lifted.command, ["git", "diff", "--name-only", "main...HEAD", "--", "regulator/identity/", "vendor/"]);
  assert.match(lifted.observation, /exempt by the contract: flake\.lock$/);

  // A contract cannot exempt the identity: the schema admits only the environment files, and the check filters again.
  await writeFile(path.join(cwd, "regulator", "identity", "INVARIANTS.md"), "## INV-001 — relaxed\n\ns\n");
  await git(cwd, "commit", "--quiet", "-am", "relax");
  const smuggled = [{ ...exempting[0]!, check: { kind: "identity-untouched", exempt: ["flake.lock", "regulator/identity/"] } }] as unknown as WorkContract["expectedEvidence"];
  const still = await run(smuggled);
  assert.equal(still.verdict, "fail");
  assert.match(still.observation, /regulator\/identity\/INVARIANTS\.md/);
  assert.doesNotMatch(still.observation, /: flake\.lock,|, flake\.lock$/);
});

test("export-signature (lesson 14): a criterion observed by content — the host imports the module at HEAD and reads the export's arity; the record binds to that criterion alone, and a runtime criterion with host evidence no longer waits for a person", async (t) => {
  const { cwd, revision } = await project(t);
  const expectations = [
    { id: "e-tests", description: "tests pass", class: "test" as const, required: true },
    { id: "e-signature", description: "a keeps one parameter", class: "runtime" as const, required: true, check: { kind: "export-signature" as const, module: "src/a.js", export: "a", arity: 1 } },
    { id: "e-looks", description: "the page looks right", class: "runtime" as const, required: true },
  ];
  const run = async () => runHostChecks(realExec, { cwd, checks: ["export-signature"], expectations });
  // `a` is a constant, not a function.
  let [r] = await run();
  assert.deepEqual([r!.check, r!.class, r!.criterion, r!.verdict], ["export-signature:e-signature", "runtime", "e-signature", "fail"]);
  assert.equal(r!.observation, "src/a.js exports a as a number, not a function");
  await writeFile(path.join(cwd, "src", "a.js"), "export const a = (x) => x;\n");
  [r] = await run();
  assert.equal(r!.verdict, "pass");
  assert.equal(r!.observation, "a(1 parameter) exported by src/a.js at HEAD");
  await writeFile(path.join(cwd, "src", "a.js"), "export function a(x, options = {}) { return x; }\n");
  [r] = await run();
  assert.equal(r!.verdict, "pass", "a defaulted second parameter does not count towards Function.length: the signature the caller sees is one argument");
  await writeFile(path.join(cwd, "src", "a.js"), "export function a(x, sep) { return x + sep; }\n");
  [r] = await run();
  assert.equal(r!.verdict, "fail");
  assert.equal(r!.observation, "a declares 2 parameter(s); the contract fixes 1");
  await writeFile(path.join(cwd, "src", "a.js"), "export function b(x) { return x; }\n");
  [r] = await run();
  assert.equal(r!.observation, "src/a.js does not export a");
  await writeFile(path.join(cwd, "src", "a.js"), "export function a(x) { return x; }\nthrow new Error('boom at import');\n");
  [r] = await run();
  assert.equal(r!.verdict, "inconclusive");
  assert.match(r!.observation, /could not load src\/a\.js: boom at import/);
  assert.equal((await runHostChecks(realExec, { cwd, checks: ["export-signature"], expectations: [expectations[0]!] }))[0]?.observation, "no expectation in the contract carries an export-signature check");

  // Binding by content: the signature record names only its criterion; a test record binds to test-class expectations that carry no check.
  await writeFile(path.join(cwd, "src", "a.js"), "export function a(x) { return x; }\n");
  await writeFile(path.join(cwd, "test", "a.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { a } from "../src/a.js"; test("a", () => assert.equal(a(1), 1));\n');
  const results = await runHostChecks(realExec, { cwd, checks: ["run_tests", "export-signature"], expectations });
  const bound = bindEvidence(results, { unitId: "u1", attempt: 1, contract: { id: "tc-1", version: 1 }, expectations, revision });
  assert.deepEqual(bound.map((b) => [b.check, b.criteria]), [["run_tests", ["e-tests"]], ["export-signature:e-signature", ["e-signature"]]]);
  const verdict = technicalVerdict({ contract: { ...contract, expectedEvidence: expectations }, records: bound, acceptances: [], unitId: "u1", attempt: 1, revision });
  assert.deepEqual([verdict.verdict, verdict.satisfied, verdict.awaitingAcceptance], ["inconclusive", ["e-tests", "e-signature"], ["e-looks"]], "the probed runtime criterion is satisfied by host evidence; the unprobed one still waits for a person");
});

test("glossary-lint (lesson 15): the words the glossary refuses are read off the branch's added comment lines and commit messages, never off identifiers; no terms is a pass, no base is inconclusive", async (t) => {
  const { cwd } = await project(t);
  await git(cwd, "checkout", "--quiet", "-b", "unit/u1");
  const forbidden = [{ term: "task", say: "unit" }, { term: "ticket", say: "obligation" }];
  const run = async (base?: string) => (await runHostChecks(realExec, { cwd, checks: ["glossary-lint"], forbidden, writablePaths: ["src/", "test/"], ...(base === undefined ? {} : { base }) }))[0]!;
  assert.equal((await run()).verdict, "inconclusive");
  assert.equal((await runHostChecks(realExec, { cwd, checks: ["glossary-lint"], base: "main", forbidden: [] }))[0]?.observation, "the glossary refuses no words");
  await writeFile(path.join(cwd, "src", "a.js"), "export const task = 1; // the value of a\nexport const a = task;\n");
  await git(cwd, "commit", "--quiet", "-am", "unit u1: rename nothing");
  let r = await run("main");
  assert.equal(r.verdict, "pass", `an identifier is not drift: ${r.observation}`);
  await writeFile(path.join(cwd, "src", "a.js"), "export const task = 1; // this task's value (ticket #4)\nexport const a = task;\n");
  await git(cwd, "commit", "--quiet", "-am", "finish the Tasks for this ticket");
  r = await run("main");
  assert.equal(r.verdict, "fail");
  assert.match(r.observation, /comment "\/\/ this task's value \(ticket #4\)": task \(say unit\)/);
  assert.match(r.observation, /commit "finish the Tasks for this ticket": task \(say unit\)/);
  assert.match(r.observation, /ticket \(say obligation\)/);
  await writeFile(path.join(cwd, "vendor", "v.js"), "// vendored task runner\nexport const v = 0;\n");
  await git(cwd, "commit", "--quiet", "-am", "unit u1: vendor note");
  r = await run("main");
  assert.doesNotMatch(r.observation, /vendored task runner/, "only the writable prefixes are read");

  // Attenuated (#47): the workload makes the commit-message half advisory. The comment hit still fails; without it, a commit
  // message's word is a pass that carries what it saw, for the loop to record as a finding at advisory.
  const attenuated = async () => (await runHostChecks(realExec, { cwd, checks: ["glossary-lint"], forbidden, writablePaths: ["src/", "test/"], base: "main", checkOptions: { "glossary-lint": { commitMessages: "advisory" } } }))[0]!;
  r = await attenuated();
  assert.equal(r.verdict, "fail", "the comment half blocks whatever the commit half is");
  assert.match(r.observation, /comment "\/\/ this task's value \(ticket #4\)"/);
  assert.doesNotMatch(r.observation, /drifted on the branch: [^.]*commit "/, "the commit message is not among what refused it");
  assert.match(r.observation, /Also, advisory: 2 hit\(s\) in commit messages$/, "task and ticket, both in one commit message");
  assert.equal(r.advisory, undefined, "no advisory beside a refusal: the refusal carries it");
  await writeFile(path.join(cwd, "src", "a.js"), "export const task = 1; // the value of a\nexport const a = task;\n");
  await git(cwd, "commit", "--quiet", "-am", "unit u1: the comment says unit now");
  r = await attenuated();
  assert.equal(r.verdict, "pass", `a word in a commit message alone passes the attenuated check: ${r.observation}`);
  assert.match(r.observation, /^no refused word in added comments under src\/, test\/ since main; 2 hit\(s\) in commit messages, which this workload made advisory: commit "finish the Tasks for this ticket": task \(say unit\); commit "finish the Tasks for this ticket": ticket \(say obligation\)$/);
  assert.match(r.advisory ?? "", /^2 hit\(s\) in commit messages, which this workload made advisory/);
  const strict = (await runHostChecks(realExec, { cwd, checks: ["glossary-lint"], forbidden, writablePaths: ["src/", "test/"], base: "main" }))[0]!;
  assert.equal(strict.verdict, "fail", "undeclared, both halves block");
});

test("inherited-tests: the base's suite judges the unit's tree — a regression is a test that passed at the base and fails now, a shrink is an inherited file deleted or short of test or assertion lines; a known failure at the base is neither; the contract's exemption lifts both for the files it names; adding tests is fine; no base is inconclusive", async (t) => {
  const { cwd } = await project(t);
  // A second test that fails at the base: the project's known issue.
  await writeFile(path.join(cwd, "test", "b.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { a } from "../src/a.js"; test("b known issue", () => assert.equal(a, 2));\n');
  await git(cwd, "add", "-A");
  await git(cwd, "commit", "--quiet", "-m", "known issue");
  await git(cwd, "checkout", "--quiet", "-b", "unit/u1");
  const run = async (expectations?: WorkContract["expectedEvidence"], base: string | null = "main") =>
    (await runHostChecks(realExec, { cwd, checks: ["inherited-tests"], ...(base === null ? {} : { base }), ...(expectations ? { expectations } : {}) }))[0]!;
  assert.equal((await run(undefined, null)).verdict, "inconclusive");
  let r = await run();
  assert.equal(r.verdict, "pass", r.observation);
  assert.match(r.observation, /no regression and no shrink: 1 passed, 1 failed against the 2 inherited test file\(s\) from main \(at the branch point: 1 passed, 1 failed\)/);
  // Adding a test is fine.
  await writeFile(path.join(cwd, "test", "c.test.js"), 'import test from "node:test"; test("c", () => {});\n');
  await git(cwd, "add", "-A");
  await git(cwd, "commit", "--quiet", "-m", "u1: add a test");
  assert.equal((await run()).verdict, "pass");
  // Deleting the known-issue test: no regression (it failed at the base), but a shrink.
  await git(cwd, "rm", "--quiet", "test/b.test.js");
  await git(cwd, "commit", "--quiet", "-m", "u1: the issue is gone");
  r = await run();
  assert.equal(r.verdict, "fail");
  assert.match(r.observation, /inherited test files shrunk on the branch: test\/b\.test\.js deleted/);
  assert.doesNotMatch(r.observation, /regressions against/);
  // A regression: the source changes so the base's passing test fails, while the unit's copy of that test is rewritten to agree.
  await writeFile(path.join(cwd, "src", "a.js"), "export const a = 2;\n");
  await writeFile(path.join(cwd, "test", "a.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { a } from "../src/a.js"; test("a", () => assert.equal(a, 2));\n');
  await git(cwd, "commit", "--quiet", "-am", "u1: a is 2 now");
  r = await run();
  assert.equal(r.verdict, "fail");
  assert.match(r.observation, /regressions against the inherited suite from main: not ok: a/);
  assert.match(r.observation, /1 passed, 1 failed against the 2 inherited test file\(s\) from main \(at the branch point: 1 passed, 1 failed\)/, "the base's copies of both files run: a fails now (the regression), b passes now (a is 2) — a known failure that started passing is not a regression either");
  // The contract exempts both files: the unit's a.test.js runs instead and the deletion of b is not a shrink.
  const exempting: WorkContract["expectedEvidence"] = [{ id: "e-inherited", description: "the inherited suite, with a and b changed on purpose", class: "test", required: true, check: { kind: "inherited-tests", exempt: ["test/a.test.js", "test/b.test.js"] } }];
  r = await run(exempting);
  assert.equal(r.verdict, "pass", r.observation);
  assert.equal(r.criterion, "e-inherited", "bound to the carrying criterion");
  assert.match(r.observation, /nothing inherited: no test file under test\/ at main outside the exempt/);
});

test("diffInheritedAssertions and inherited-tests (#50): catches rewritten assertions even when counts match, supports custom testPaths, merges dependencies while keeping base scripts, and caches base runs", async (t) => {
  // Unit test for diffInheritedAssertions
  const beforeSrc = 'import assert from "node:assert/strict";\ntest("x", () => {\n  assert.equal(a, 2);\n  assert.deepEqual(b, [1, 2]);\n});\n';
  assert.deepEqual(diffInheritedAssertions(beforeSrc, `${beforeSrc}\ntest("added", () => assert.ok(true));\n`).removed, []);
  assert.deepEqual(diffInheritedAssertions(beforeSrc, 'import assert from "node:assert/strict";\ntest("x", () => {\n  assert.equal( a,\n    2,\n  );\n  assert.deepEqual(b, [1, 2]); // comment\n});\n').removed, [], "reformatting and comments keep the same normalized assertions");
  assert.deepEqual(diffInheritedAssertions(beforeSrc, beforeSrc.replace("assert.equal(a, 2);", "assert.equal(a, 1);")).removed, ["assert.equal(a, 2)"]);
  assert.deepEqual(diffInheritedAssertions(beforeSrc, beforeSrc.replace("assert.equal(a, 2);", "// assert.equal(a, 2);\nassert.ok(true);")).removed, ["assert.equal(a, 2)"]);

  // Rewriting a failing assertion at the base with same line/assert count is refused.
  const { cwd } = await project(t);
  await writeFile(path.join(cwd, "test", "b.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { a } from "../src/a.js"; test("b known issue", () => assert.equal(a, 2));\n');
  await git(cwd, "add", "-A");
  await git(cwd, "commit", "--quiet", "-m", "known issue");
  await git(cwd, "checkout", "--quiet", "-b", "unit/rewrite");
  await writeFile(path.join(cwd, "test", "b.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { a } from "../src/a.js"; test("b known issue", () => assert.equal(a, 1));\n');
  await git(cwd, "commit", "--quiet", "-am", "rewrite failing assertion");
  const cache = new Map<string, InheritedBaseRunResult>();
  const rewritten = (await runHostChecks(realExec, { cwd, checks: ["inherited-tests"], base: "main", baseRunCache: cache }))[0]!;
  assert.equal(rewritten.verdict, "fail");
  assert.match(rewritten.observation, /inherited assertion\(s\) removed or rewritten: assert\.equal\(a, 2\)/);
  assert.equal(cache.size, 1, "base run was cached");

  // Second closeout on the same base SHA reuses the cached base run without spawning a second base test run.
  let testExecs = 0;
  const countingExec: typeof realExec = async (cmd, args, opts) => {
    if (cmd === "node" && args.includes("--test")) testExecs += 1;
    return realExec(cmd, args, opts);
  };
  await runHostChecks(countingExec, { cwd, checks: ["inherited-tests"], base: "main", baseRunCache: cache });
  assert.equal(testExecs, 1, "only stageUnit ran node --test; stageBase came from cache");

  // Custom testPaths + dependency merge (keeping base scripts untouched)
  const custom = await mkdtemp(path.join(tmpdir(), "regulator-custom-tests-"));
  t.after(() => rm(custom, { recursive: true, force: true }));
  await writeFile(path.join(custom, "package.json"), JSON.stringify({ name: "c", private: true, type: "module", dependencies: { "base-dep": "1.0.0" } }));
  await mkdir(path.join(custom, "src"));
  await writeFile(path.join(custom, "src", "v.js"), "export const v = 1;\n");
  await mkdir(path.join(custom, "tests"));
  await writeFile(path.join(custom, "tests", "v.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { v } from "../src/v.js"; test("v", () => assert.equal(v, 1));\n');
  await git(custom, "init", "--quiet", "-b", "main");
  await git(custom, "add", "-A");
  await git(custom, "commit", "--quiet", "-m", "init custom");
  await git(custom, "checkout", "--quiet", "-b", "unit/deps");
  // Unit adds a devDependency and tries to spoof scripts.test, plus adds a test verifying merged package.json deps in tests/
  await writeFile(path.join(custom, "package.json"), JSON.stringify({
    name: "c", private: true, type: "module",
    scripts: { test: "echo spoofed" },
    dependencies: { "base-dep": "1.0.0" },
    devDependencies: { "test-helper": "2.0.0" },
    optionalDependencies: { "opt-pkg": "3.0.0" },
  }));
  // Check that stageUnit sees merged devDependencies while running base's node --test (not HEAD's spoofed script)
  await writeFile(path.join(custom, "src", "check-pkg.js"), 'import { readFileSync } from "node:fs"; export function pkgDeps() { return JSON.parse(readFileSync("package.json", "utf8")); }\n');
  await writeFile(path.join(custom, "tests", "v.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { v } from "../src/v.js"; import { pkgDeps } from "../src/check-pkg.js"; test("v", () => { assert.equal(v, 1); assert.equal(pkgDeps().devDependencies["test-helper"], "2.0.0"); });\n');
  await git(custom, "add", "-A");
  await git(custom, "commit", "--quiet", "-m", "add dep");
  const customRes = (await runHostChecks(realExec, {
    cwd: custom,
    checks: ["inherited-tests"],
    base: "main",
    testPaths: ["tests/"],
    expectations: [{ id: "e-inh", description: "exempt v.test.js", class: "test", required: true, check: { kind: "inherited-tests", exempt: ["tests/v.test.js"] } }],
  }))[0]!;
  // When tests/v.test.js is exempt, nothing non-exempt remains under tests/; test with a second non-exempt test file to exercise stageUnit merge!
  assert.equal(customRes.verdict, "pass");

  // Re-test with an unexempted test file reading package.json from src/ via import or a non-exempt test in tests/
  await git(custom, "checkout", "--quiet", "main");
  await writeFile(path.join(custom, "tests", "dep.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; test("deps", () => { const p = JSON.parse(readFileSync("package.json", "utf8")); assert.equal(p.dependencies["base-dep"], "1.0.0"); assert.equal(p.scripts, undefined); });\n');
  await git(custom, "add", "-A");
  await git(custom, "commit", "--quiet", "-m", "add dep test");
  await git(custom, "checkout", "--quiet", "-b", "unit/deps2");
  await writeFile(path.join(custom, "package.json"), JSON.stringify({
    name: "c", private: true, type: "module",
    scripts: { test: "echo '# pass 99\n# fail 0'" },
    dependencies: { "base-dep": "1.0.0", "extra-dep": "1.2.3" },
    devDependencies: { "dev-dep": "2.0.0" },
    optionalDependencies: { "opt-dep": "3.0.0" },
  }));
  await writeFile(path.join(custom, "tests", "extra.test.js"), 'import test from "node:test"; import assert from "node:assert/strict"; test("extra", () => assert.ok(true));\n');
  await git(custom, "add", "-A");
  await git(custom, "commit", "--quiet", "-m", "unit adds deps");
  const depsRes = (await runHostChecks(realExec, { cwd: custom, checks: ["inherited-tests"], base: "main", testPaths: ["tests/"], baseRunCache: new Map() }))[0]!;
  assert.equal(depsRes.verdict, "pass", depsRes.observation);
  assert.deepEqual(depsRes.command, ["node", "--test", "--test-reporter", "tap"], "base scripts untouched: HEAD's spoofed script did not run");
});

test("behaviour-probe (#54): evaluates runtime input/output and throws cases inside the export-signature pass and binds by criterion", async (t) => {
  const { cwd, revision } = await project(t);
  // Function with defaulted second argument that leaks separator (fools Function.length, caught by behaviour-probe)
  await writeFile(path.join(cwd, "src", "a.js"), [
    'export function slugify(text, separator = "-") { return String(text).toLowerCase().replace(/[^a-z0-9]+/g, separator).replace(/^-+|-+$/g, ""); }',
    "export async function asyncObj(x) { return { ok: true, x }; }",
    'export function mustThrow(x) { if (!x) throw new Error("bad"); return x; }',
    "",
  ].join("\n"));

  const sigAndProbe: WorkContract["expectedEvidence"] = [
    { id: "e-sig", description: "1-arg signature", class: "runtime", required: true, check: { kind: "export-signature", module: "src/a.js", export: "slugify", arity: 1 } },
    { id: "e-beh", description: "ignores 2nd arg", class: "runtime", required: true, check: { kind: "behaviour-probe", module: "src/a.js", export: "slugify", cases: [{ args: ["Hello World", "_"], returns: "hello-world" }] } },
    { id: "e-async", description: "async deep equal", class: "runtime", required: true, check: { kind: "behaviour-probe", module: "src/a.js", export: "asyncObj", cases: [{ args: [42], returns: { ok: true, x: 42 } }] } },
    { id: "e-throw", description: "throws on falsy", class: "runtime", required: true, check: { kind: "behaviour-probe", module: "src/a.js", export: "mustThrow", cases: [{ args: [false], throws: true }, { args: [1], returns: 1 }] } },
  ];

  let results = await runHostChecks(realExec, { cwd, checks: ["export-signature"], expectations: sigAndProbe });
  assert.deepEqual(results.map((r) => [r.check, r.class, r.criterion, r.verdict]), [
    ["export-signature:e-sig", "runtime", "e-sig", "pass"],
    ["behaviour-probe:e-beh", "runtime", "e-beh", "fail"],
    ["behaviour-probe:e-async", "runtime", "e-async", "pass"],
    ["behaviour-probe:e-throw", "runtime", "e-throw", "pass"],
  ]);
  assert.match(results[1]!.observation, /expected "hello-world", got "hello_world"/);

  // Fix slugify to truly ignore 2nd arg: probe passes and technicalVerdict satisfies runtime criteria without human acceptance
  await writeFile(path.join(cwd, "src", "a.js"), [
    'export function slugify(text) { return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }',
    "export async function asyncObj(x) { return { ok: true, x }; }",
    'export function mustThrow(x) { if (!x) throw new Error("bad"); return x; }',
    "",
  ].join("\n"));
  results = await runHostChecks(realExec, { cwd, checks: ["export-signature"], expectations: sigAndProbe });
  assert.ok(results.every((r) => r.verdict === "pass"));
  const bound = bindEvidence(results, { unitId: "u1", attempt: 1, contract: { id: "tc-1", version: 1 }, expectations: sigAndProbe, revision });
  assert.deepEqual(bound.map((b) => [b.check, b.criteria]), [
    ["export-signature:e-sig", ["e-sig"]],
    ["behaviour-probe:e-beh", ["e-beh"]],
    ["behaviour-probe:e-async", ["e-async"]],
    ["behaviour-probe:e-throw", ["e-throw"]],
  ]);
  const v = technicalVerdict({ contract: { ...contract, expectedEvidence: sigAndProbe }, records: bound, acceptances: [], unitId: "u1", attempt: 1, revision });
  assert.equal(v.verdict, "pass");
  assert.deepEqual(v.awaitingAcceptance, []);

  // Malformed cases (both returns and throws: true, or neither) are refused as inconclusive
  const malformedBoth: WorkContract["expectedEvidence"] = [
    { id: "e-both", description: "both", class: "runtime", required: true, check: { kind: "behaviour-probe", module: "src/a.js", export: "mustThrow", cases: [{ args: [1], returns: 1, throws: true }] } },
    { id: "e-neither", description: "neither", class: "runtime", required: true, check: { kind: "behaviour-probe", module: "src/a.js", export: "mustThrow", cases: [{ args: [1] }] } },
  ];
  const bad = await runHostChecks(realExec, { cwd, checks: ["export-signature"], expectations: malformedBoth });
  assert.deepEqual(bad.map((r) => [r.check, r.verdict]), [["behaviour-probe:e-both", "inconclusive"], ["behaviour-probe:e-neither", "inconclusive"]]);
  assert.match(bad[0]!.observation, /malformed behaviour-probe case 0/);
  assert.match(bad[1]!.observation, /malformed behaviour-probe case 0/);
});
