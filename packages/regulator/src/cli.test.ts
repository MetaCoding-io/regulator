import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { promisify } from "node:util";
import { MemoryStore, ObligationLedger, appendSignal, routeMessages } from "@metacoding.io/regulator-core";
import { gitExec, initRepo } from "./git-support.js";
import { loadRoutingPolicy } from "./routing-policy.js";
import { LAB_ROOT } from "./workload.js";

const run = promisify(execFile);
const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));

/** `regulator …` in an instance, as a person would run it. */
async function regulator(cwd: string, ...args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const r = await run(process.execPath, [CLI, ...args], { cwd, env: { ...process.env, GIT_AUTHOR_NAME: "lab", GIT_AUTHOR_EMAIL: "lab@example.invalid", GIT_COMMITTER_NAME: "lab", GIT_COMMITTER_EMAIL: "lab@example.invalid" } });
    return { code: 0, stdout: r.stdout, stderr: r.stderr };
  } catch (error) {
    const e = error as { code?: number; stdout?: string; stderr?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

test("the S5 decision path: `identity accept` is the only writer of an identity file — it needs a proposal owed to S5, writes under S5 authority, refuses an invalid set, commits citing the obligation and resolves it as accepted; `identity reject` changes nothing", async (t) => {
  const repo = await initRepo(t);
  const ledger = new ObligationLedger(repo);
  await appendSignal(repo, { id: "p1", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "advisory", subject: "INV-005: no network from units", unit: "u1", rationale: "the fixture calls out", requestedChange: "add INV-005", evidence: [] });
  await appendSignal(repo, { id: "p2", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "info", subject: "rename src/", unit: "u1", rationale: "r", requestedChange: "x", evidence: [] });
  await appendSignal(repo, { id: "f1", timestamp: "t", source: "S3*", kind: "audit-finding", channel: "audit", destination: "S3", severity: "blocking", subject: "x", unit: "u1", observation: "o", evidence: [] });
  await routeMessages(ledger, { policy: await loadRoutingPolicy() });
  const [accept, reject, finding] = (await ledger.obligations()).map((o) => o.id);
  assert.equal((await ledger.get(accept!))?.severity, "blocking", "the proposal names an invariant: the routing floor raises it");

  // The proposed file lives outside the instance: an identity decision is committed on its own, and an untracked file in the base checkout would stop it.
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const outside = await mkdtemp(path.join(tmpdir(), "regulator-proposal-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  const proposed = path.join(outside, "proposed-INVARIANTS.md");
  const current = await readFile(path.join(repo, "regulator/identity/INVARIANTS.md"), "utf8");
  const before = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();

  // Not a proposal: refused.
  let r = await regulator(repo, "identity", "accept", finding!.slice(0, 8), "--by", "alice", "--file", "INVARIANTS.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /is audit-finding owed to S3; `identity accept\|reject` decides proposals owed to S5/);

  // An invalid result is reverted, and the obligation stays open.
  await writeFile(proposed, "# nothing here\n");
  r = await regulator(repo, "identity", "accept", accept!.slice(0, 8), "--by", "alice", "--file", "INVARIANTS.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /leaves the identity set invalid \(INVARIANTS\.md declares no invariant/);
  assert.equal(await readFile(path.join(repo, "regulator/identity/INVARIANTS.md"), "utf8"), current, "reverted");
  assert.equal((await ledger.get(accept!))?.status, "open");

  // The wrong file name is refused before anything is written.
  r = await regulator(repo, "identity", "accept", accept!.slice(0, 8), "--by", "alice", "--file", "AGENTS.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 2);
  assert.match(r.stderr, /--file must be one of IDENTITY\.md, INVARIANTS\.md, GLOSSARY\.md, BOUNDARIES\.md/);

  // The decision: a new invariant, committed on main, the obligation resolved as accepted with the commit.
  await writeFile(proposed, `${current}\n## INV-005 — Units do not reach the network\n\nNo unit opens a network connection; the fixture's publish step is a person's.\n\nChecked by: nothing yet — see docs/DEBT.md row 19.\n`);
  r = await regulator(repo, "identity", "accept", accept!.slice(0, 8), "--by", "alice", "--file", "INVARIANTS.md", "--from", proposed, "--rationale", "the fixture calls out and nothing should");
  assert.equal(r.code, 0, r.stderr);
  const after = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  assert.notEqual(after, before);
  assert.match(r.stdout, new RegExp(`^proposal ${accept!.slice(0, 8)} accepted by alice \\(S5\\): regulator/identity/INVARIANTS\\.md committed as ${after.slice(0, 7)} on main; the obligation is resolved as accepted`));
  const log = (await gitExec("git", ["log", "-1", "--format=%B"], { cwd: repo })).stdout;
  assert.match(log, new RegExp(`^S5: accept proposal ${accept!.slice(0, 8)} into regulator/identity/INVARIANTS\\.md\\n\\nDecided by alice under S5 authority\\. Obligation ${accept}\\.`));
  assert.match(await readFile(path.join(repo, "regulator/identity/INVARIANTS.md"), "utf8"), /## INV-005 — Units do not reach the network/);
  const state = await ledger.get(accept!);
  assert.equal(state?.status, "resolved");
  assert.equal(state?.disposition, "accepted");
  assert.match(state?.rationale ?? "", new RegExp(`regulator/identity/INVARIANTS\\.md changed in ${after.slice(0, 7)} on main under S5 authority`));
  assert.equal((await gitExec("git", ["status", "--porcelain"], { cwd: repo })).stdout.trim(), "", "committed, not left in the tree");

  r = await regulator(repo, "identity", "reject", reject!.slice(0, 8), "--by", "alice", "--rationale", "src/ is fine");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /rejected by alice \(S5\): src\/ is fine; identity unchanged/);
  assert.equal((await ledger.get(reject!))?.disposition, "rejected");
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim(), after, "a rejection commits nothing");
});

test("memory from the outside: `memory` lists current facts, `--all` shows expired and retracted ones, and a retraction is by name with a reason", async (t) => {
  const repo = await initRepo(t);
  const clock = Date.now();
  const store = new MemoryStore(repo, () => clock);
  const a = await store.record({ subject: "runner", note: "lacks docker", evidence: [], recordedBy: "alice", reviewBy: new Date(clock + 5 * 86_400_000).toISOString() });
  await store.record({ subject: "tests", note: "need FOO=1", evidence: [], recordedBy: "S1", unit: "u0", reviewBy: new Date(clock + 2 * 86_400_000).toISOString() });
  let r = await regulator(repo, "memory");
  assert.match(r.stdout, /^current {3}\w{8} {2}runner: lacks docker {2}\(by alice, \d{4}-\d{2}-\d{2} → review \d{4}-\d{2}-\d{2}\)\ncurrent {3}\w{8} {2}tests: need FOO=1 {2}\(by S1 in u0, /);
  r = await regulator(repo, "memory", "retract", a.id.slice(0, 8), "--by", "bob", "--reason", "docker arrived");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /retracted by bob: docker arrived/);
  r = await regulator(repo, "memory");
  assert.match(r.stdout, /^current {3}\w{8} {2}tests: need FOO=1[\s\S]*1 shown of 2/, "the retracted entry is gone from the current view");
  r = await regulator(repo, "memory", "--all");
  assert.match(r.stdout, /retracted \w{8} {2}runner[\s\S]*retracted by bob: docker arrived[\s\S]*2 shown of 2/);
  r = await regulator(repo, "memory", "retract", "nope", "--by", "bob", "--reason", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /no memory entry "nope"/);
});

test("the algedonic path from the outside (lesson 13): `answer` records a person's answer as the disposition and refuses an option the question did not offer; `remind` delivers what is due; every `--by` is checked against the interaction policy's people before anything is written", async (t) => {
  const repo = await initRepo(t);
  const ledger = new ObligationLedger(repo);
  const consent = await ledger.openObligation({ subject: "consent: force-push", unit: "u1", concern: "interaction", sources: ["ask:1"], severity: "blocking", consumer: "human", blocks: true, question: "May I force-push?", openedBy: "S1" });
  const choice = await ledger.openObligation({ subject: "choice: database", unit: "u1", concern: "interaction", sources: ["ask:2"], severity: "blocking", consumer: "human", blocks: true, question: "Which?", openedBy: "S1" });
  const critical = await ledger.openObligation({ subject: "algedonic: secrets in the log", unit: "u1", concern: "algedonic-signal", sources: ["a1"], severity: "critical", consumer: "human", blocks: true, openedBy: "S1" });
  const proposal = await ledger.openObligation({ subject: "rename src/", unit: "u1", concern: "policy-proposal", sources: ["p1"], severity: "advisory", consumer: "S5", blocks: false, openedBy: "S1" });
  const request = (id: string, kind: "consent" | "choice", obligationId: string, options?: string[]) =>
    ledger.requestInteraction({ id, kind, subject: "s", question: "q", ...(options ? { options } : {}), ...(kind === "consent" ? { action: "git push --force" } : {}), severity: "blocking", unit: "u1", attempt: 1, obligationId, evidence: [], raisedBy: "S1", raisedAt: "t", timeoutMs: 1000, channel: "none" }, "S1");
  await request("r1", "consent", consent.id);
  await request("r2", "choice", choice.id, ["sqlite", "postgres"]);

  // Delivery on demand: never delivered counts as due; a second run within the interval delivers nothing.
  let r = await regulator(repo, "remind");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^delivered open {9}human blocking veto {2}\w{8} {2}interaction {2}consent: force-push {2}\(unit u1\) {2}not delivered\n {6}question: May I force-push\?\ndelivered open[\s\S]*3 delivered\n$/, "owed to a person: the proposal owed to S5 is not delivered to a person");
  r = await regulator(repo, "remind");
  assert.equal(r.stdout, "0 delivered\n");
  r = await regulator(repo, "obligations");
  assert.match(r.stdout, /consent: force-push {2}\(unit u1\) {2}delivered ×1 \(outbox \d{4}-\d{2}-\d{2}T\d{2}:\d{2}\)/);

  // Authority before anything is written.
  r = await regulator(repo, "answer", consent.id.slice(0, 8), "--by", "mallory", "--answer", "yes");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /"mallory" is not a person the interaction policy \(interaction v1\) names; a name not listed may disposition nothing/);
  r = await regulator(repo, "obligation", "resolve", critical.id.slice(0, 8), "--by", "bob", "--disposition", "fixed", "--rationale", "rotated");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may disposition up to blocking; this is critical/);
  r = await regulator(repo, "obligation", "resolve", choice.id.slice(0, 8), "--by", "bob", "--disposition", "accepted-risk", "--rationale", "fine");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may not accept risk/);
  r = await regulator(repo, "identity", "reject", proposal.id.slice(0, 8), "--by", "bob", "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may not act as S5/);
  r = await regulator(repo, "obligation", "ack", consent.id.slice(0, 8), "--by", "nobody");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /"nobody" is not a person/);
  assert.deepEqual((await ledger.obligations()).map((o) => o.status), ["open", "open", "open", "open"], "nothing was written");

  // The answer is the disposition. An option the question did not offer is refused; a consent that is not a yes is a rejection.
  r = await regulator(repo, "answer", choice.id.slice(0, 8), "--by", "bob", "--answer", "mysql");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the question offers sqlite \| postgres; "mysql" is not one of them/);
  r = await regulator(repo, "answer", choice.id.slice(0, 8), "--by", "bob", "--answer", "postgres");
  assert.equal(r.code, 0, r.stderr);
  assert.equal(r.stdout, "choice answered by bob (fixed): postgres; unit u1 may proceed if nothing else is owed on it, and the next attempt carries the answer\n");
  r = await regulator(repo, "answer", consent.id.slice(0, 8), "--by", "alice", "--answer", "no, rebase");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^consent answered by alice \(rejected\): no, rebase;/);
  r = await regulator(repo, "answer", consent.id.slice(0, 8), "--by", "alice", "--answer", "yes");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /is resolved/);
  r = await regulator(repo, "answer", critical.id.slice(0, 8), "--by", "alice", "--answer", "yes");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /is algedonic-signal, not a question a unit asked; use `obligation resolve`/);
  const states = await ledger.obligations();
  assert.deepEqual(states.map((o) => [o.status, o.closedBy, o.disposition, o.rationale]), [["resolved", "alice", "rejected", "no, rebase"], ["resolved", "bob", "fixed", "postgres"], ["open", undefined, undefined, undefined], ["open", undefined, undefined, undefined]]);
  assert.deepEqual((await ledger.interactions()).map((i) => i.answers.map((a) => [a.by, a.outcome, a.channel, a.answer])), [[["alice", "answered", "cli", "no, rebase"]], [["bob", "answered", "cli", "postgres"]]]);
  r = await regulator(repo, "obligation", "resolve", critical.id.slice(0, 8), "--by", "alice", "--disposition", "accepted-risk", "--rationale", "rotated; the log is private");
  assert.equal(r.code, 0, r.stderr);
});

test("a consent answered with amended arguments (#60): `answer --amend <json>` rides a yes on a consent that recorded its call, the answer and the disposition both carry the amendment, and anything else — a no, another kind, no recorded call, bad JSON — is refused before anything is written", async (t) => {
  const repo = await initRepo(t);
  const ledger = new ObligationLedger(repo);
  const open = (subject: string) => ledger.openObligation({ subject, unit: "f5", concern: "interaction", sources: [`ask:${subject}`], severity: "blocking", consumer: "human", blocks: true, question: "May I?", openedBy: "S1" });
  const withCall = await open("consent: rent");
  const withoutCall = await open("consent: force-push");
  const choice = await open("choice: database");
  await ledger.requestInteraction({ id: "r1", kind: "consent", subject: "rent", question: "May I?", action: "write the payment", call: { tool: "write", arguments: { path: "payments/pending/2026-09-rent.json" } }, severity: "blocking", unit: "f5", attempt: 1, obligationId: withCall.id, evidence: [], raisedBy: "S1", raisedAt: "t", timeoutMs: 1000, channel: "none" }, "S1");
  await ledger.requestInteraction({ id: "r2", kind: "consent", subject: "force-push", question: "May I?", action: "git push --force", severity: "blocking", unit: "f5", attempt: 1, obligationId: withoutCall.id, evidence: [], raisedBy: "S1", raisedAt: "t", timeoutMs: 1000, channel: "none" }, "S1");
  await ledger.requestInteraction({ id: "r3", kind: "choice", subject: "database", question: "Which?", options: ["sqlite", "postgres"], severity: "blocking", unit: "f5", attempt: 1, obligationId: choice.id, evidence: [], raisedBy: "S1", raisedAt: "t", timeoutMs: 1000, channel: "none" }, "S1");
  const amend = '{"content":"{ \\"amount\\": \\"1400.00\\" }"}';

  for (const [args, refused] of [
    [[choice.id.slice(0, 8), "--by", "alice", "--answer", "postgres", "--amend", amend], /--amend amends the arguments of a call a consent authorizes; this question is a choice/],
    [[withCall.id.slice(0, 8), "--by", "alice", "--answer", "no", "--amend", amend], /--amend rides a yes: "no" is not one, so there is no call to amend/],
    [[withoutCall.id.slice(0, 8), "--by", "alice", "--answer", "yes", "--amend", amend], /the consent question recorded no call \(the unit asked without `call`\), so there are no arguments to amend/],
    [[withCall.id.slice(0, 8), "--by", "alice", "--answer", "yes", "--amend", "not json"], /--amend takes a JSON object of the arguments to change/],
    [[withCall.id.slice(0, 8), "--by", "alice", "--answer", "yes", "--amend", "[1]"], /--amend takes a JSON object of the arguments to change/],
    [[withCall.id.slice(0, 8), "--by", "mallory", "--answer", "yes", "--amend", amend], /"mallory" is not a person the interaction policy/],
  ] as const) {
    const r = await regulator(repo, "answer", ...args);
    assert.equal(r.code, 1, args.join(" "));
    assert.match(r.stderr, refused);
  }
  assert.deepEqual((await ledger.obligations()).map((o) => o.status), ["open", "open", "open"], "nothing was written");
  assert.deepEqual((await ledger.interactions()).map((i) => i.answers), [[], [], []]);

  const r = await regulator(repo, "answer", withCall.id.slice(0, 8), "--by", "alice", "--answer", "yes", "--amend", amend);
  assert.equal(r.code, 0, r.stderr);
  assert.equal(r.stdout, "consent answered by alice (accepted): yes with content amended; unit f5 may proceed if nothing else is owed on it, and the next attempt carries the answer\n");
  const [rent] = await ledger.interactions();
  assert.deepEqual(rent!.answers.map((a) => [a.by, a.outcome, a.channel, a.answer, a.amendedArguments]), [["alice", "answered", "cli", "yes", { content: '{ "amount": "1400.00" }' }]], "the answer carries the amendment");
  const state = (await ledger.obligations()).find((o) => o.id === withCall.id)!;
  assert.deepEqual([state.status, state.disposition, state.closedBy, state.rationale], ["resolved", "accepted", "alice", 'yes (arguments amended: {"content":"{ \\"amount\\": \\"1400.00\\" }"})'], "the disposition records it, so the next attempt's hint says what was changed");
});

test("assurance from the outside (lesson 14): `spans` projects the instance's records as redacted GenAI spans, `review --due` lists what the registry owes a review, and `eval` runs a suite headlessly with a scripted unit and writes a report a person still has to interpret", async (t) => {
  const repo = await initRepo(t);
  await writeFile(path.join(repo, ".regulator", "canaries"), "hunter2hunter2\n").catch(async () => { const { mkdir } = await import("node:fs/promises"); await mkdir(path.join(repo, ".regulator"), { recursive: true }); await writeFile(path.join(repo, ".regulator", "canaries"), "hunter2hunter2\n"); });
  const ledger = new ObligationLedger(repo);
  await appendSignal(repo, { id: "f1", timestamp: "2026-09-22T12:00:00.000Z", source: "S3*", kind: "audit-finding", channel: "audit", destination: "S3", severity: "blocking", subject: "unit u1: closeout refused (fail)", unit: "u1", observation: "token hunter2hunter2 in output", evidence: [] });
  await routeMessages(ledger, { policy: await loadRoutingPolicy() });
  const { ExecutionStore } = await import("@metacoding.io/regulator-core");
  const store = new ExecutionStore(repo);
  await store.createUnit({ kind: "task", id: "tc-1", version: 1, unitId: "u1", unitType: "implement", workload: { name: "software-development", version: 1 }, objective: "o", constraintRefs: [], fixed: [], delegated: [], unresolved: [], expectedEvidence: [], provenance: { createdBy: "S3", createdAt: "t" } });
  await store.recordAttempt({ unitId: "u1", contractVersion: 1, startedAt: "2026-09-22T12:00:01.000Z", endedAt: "2026-09-22T12:00:05.000Z", outcome: "check-failure", detail: "see hunter2hunter2" });
  let r = await regulator(repo, "spans");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /unit u1 {26,} unset/);
  assert.match(r.stdout, /invoke_agent implement[^\n]*\[redacted\]/);
  assert.match(r.stdout, /2 span\(s\), 1 trace\(s\)/);
  r = await regulator(repo, "spans", "--json");
  const spans = r.stdout.trim().split("\n").map((l) => JSON.parse(l) as { name: string; attributes: Record<string, unknown>; events: Array<{ name: string }> });
  assert.equal(spans.length, 2);
  assert.doesNotMatch(r.stdout, /hunter2hunter2/, "the canary never leaves the instance");
  assert.equal(spans[1]!.attributes.detail, "see [REDACTED]");
  assert.deepEqual(spans[0]!.events.map((e) => e.name), ["audit-finding", "obligation-opened"]);

  r = await regulator(repo, "review");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /reg\.audit\.behaviour-check\.v1 {2}ablation check:export-signature {2}retire when: Never as a mechanism/);
  assert.match(r.stdout, /\n51 record\(s\)\n$/, "review lists the active records; the retired first gate is history");
  r = await regulator(repo, "review", "--due");
  assert.match(r.stdout, /^0 record\(s\) overdue or due within 0 day\(s\)\n$/, "nothing is overdue at the lesson's date");
  r = await regulator(repo, "review", "--due", "--within", "3650");
  assert.match(r.stdout, /51 record\(s\) overdue or due within 3650 day\(s\)/);

  const out = path.join(repo, "eval-report.json");
  r = await regulator(repo, "eval", path.join(LAB_ROOT, "evals", "drift.json"), "--behaviour", "reference", "--arm", "treatment", "--reps", "1", "--out", out);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^suite drift v5: 7 task\(s\), treatment × 1 repetition\(s\); scripted reference; ablation arms cover 4 of 53 regulators\n/);
  assert.match(r.stdout, /\n {2}control {14}rep 1 {2}d1-fix {7}closed {3}closed=1 /);
  assert.match(r.stdout, /\ntreatment: 7 run\(s\); closed 1 \[1, 1\] n=7;/);
  assert.match(r.stdout, /\n {2}treatment vs control: closed \+0\n/);
  assert.match(r.stdout, /report written to .*eval-report\.json\n$/);
  const report = JSON.parse(await readFile(out, "utf8")) as { interpretation: string; interpretedBy: string; fingerprint: { dispatcher: string } };
  assert.equal(report.interpretedBy, "nobody yet", "a report the CLI wrote without an interpretation file says so");
  assert.match(report.interpretation, /not yet interpreted by a person/);
  assert.equal(report.fingerprint.dispatcher, "scripted:reference");
  r = await regulator(repo, "eval", path.join(LAB_ROOT, "evals", "drift.json"), "--behaviour", "nope");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /no scripted behaviour "nope"/);
});

test("operating from the outside (lesson 15): `init` installs the definition into a repository, `doctor` is the CI entry point and fails on an overdue review date, `watch --once` forwards the outbox to a channel command, and `identity promote` is the release path into the definition's seed", async (t) => {
  const { mkdtemp, rm, mkdir, readdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-second-repo-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, "lib"));
  await writeFile(path.join(dir, "lib", "a.js"), "export const a = 1;\n");
  await writeFile(path.join(dir, "package.json"), JSON.stringify({ name: "second", private: true, type: "module" }));
  for (const args of [["init", "--quiet", "-b", "main"], ["add", "-A"], ["commit", "--quiet", "-m", "init"]]) await gitExec("git", args, { cwd: dir });
  let r = await regulator(dir, "doctor");
  assert.equal(r.code, 0, "no manifest yet: only the definition checks run, and the definition is fine");
  assert.doesNotMatch(r.stdout, /^\w+\s+manifest/m);
  r = await regulator(dir, "init", "--writable", "lib/", "--by", "alice");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^instance ready at .*: definition regulator at [0-9a-f]{7} \(53 regulators, pi 0\.87\.0\), initialized by alice\n {2}writes under lib\/ \(declared\); protected regulator\/identity\/, regulator\/advice\/ and whatever the conventions discover; 0 canaries\n {2}toolchain: not recorded \(no Nix or devenv shell, environment lock or package lock found\)\n {2}committed [0-9a-f]{7} on the base branch/);
  r = await regulator(dir, "init");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /is already an instance/);
  r = await regulator(dir, "doctor");
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^ok {6} node/m);
  assert.match(r.stdout, /^ok {6} manifest {10}definition regulator at [0-9a-f]{7}, 53 regulators, pi 0\.87\.0; initialized \d{4}-\d{2}-\d{2} by alice; writable lib\//m);
  assert.match(r.stdout, /^ok {6} base {14}clean, on main/m);
  assert.match(r.stdout, /\n0 problem\(s\)(, \d+ warning\(s\))?\n$/, "a warning (the seed over its context budget, #51) is not a problem");
  r = await regulator(dir, "doctor", "--json", "--today", "2027-04-01");
  assert.equal(r.code, 1);
  const report = JSON.parse(r.stdout) as { checks: Array<{ name: string; ok: boolean; detail: string }>; problems: number };
  assert.deepEqual(report.checks.filter((c) => !c.ok).map((c) => c.name), ["registry", "reviews"], "an overdue review date is a problem for the registry check and the review check");
  assert.equal(report.problems, 2);

  // The watcher forwards to whatever command the deployment names; here, a script that appends to a file.
  const ledger = new ObligationLedger(dir);
  await ledger.openObligation({ subject: "clarify: x", unit: "u1", concern: "recovery-decision", sources: ["d1"], severity: "blocking", consumer: "human", blocks: true, openedBy: "S3" });
  const channel = path.join(dir, "channel.log");
  r = await regulator(dir, "watch", "--once", "--exec", process.execPath, "-e", `require("fs").appendFileSync(${JSON.stringify(channel)}, process.argv[1] + "\\n")`);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /delivered 1, reminded 0, forwarded 1\n$/);
  assert.match(await readFile(channel, "utf8"), /^deliver:[0-9a-f-]+:0 .* u1 blocking veto recovery-decision on u1: clarify: x/);
  r = await regulator(dir, "watch", "--once", "--exec", process.execPath, "-e", "process.exit(3)");
  assert.equal(r.code, 0, "nothing new to forward");
  assert.match(r.stdout, /forwarded 0\n$/);

  // The release path: the instance's identity file into a definition's seed, committed there under S5 authority.
  const definition = await mkdtemp(path.join(tmpdir(), "regulator-definition-"));
  t.after(() => rm(definition, { recursive: true, force: true }));
  const { cp } = await import("node:fs/promises");
  await cp(path.join(LAB_ROOT, "identity"), path.join(definition, "identity"), { recursive: true });
  for (const args of [["init", "--quiet", "-b", "main"], ["add", "-A"], ["commit", "--quiet", "-m", "seed"]]) await gitExec("git", args, { cwd: definition });
  r = await regulator(dir, "identity", "promote", "GLOSSARY.md", "--by", "alice", "--rationale", "x", "--definition", definition);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /identical to the definition's seed; nothing to promote/);
  await writeFile(path.join(dir, "regulator/identity/GLOSSARY.md"), `${await readFile(path.join(dir, "regulator/identity/GLOSSARY.md"), "utf8")}- sprint (say unit)\n`);
  await gitExec("git", ["commit", "-qam", "S5: accept a glossary change (simulated)"], { cwd: dir });
  r = await regulator(dir, "identity", "promote", "GLOSSARY.md", "--by", "bob", "--rationale", "x", "--definition", definition);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may not act as S5/);
  r = await regulator(dir, "identity", "promote", "INVARIANTS.md", "--by", "alice", "--rationale", "x", "--definition", definition);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /identical to the definition's seed/);
  await writeFile(path.join(dir, "regulator/identity/INVARIANTS.md"), "# no invariants\n");
  await gitExec("git", ["commit", "-qam", "break"], { cwd: dir });
  r = await regulator(dir, "identity", "promote", "INVARIANTS.md", "--by", "alice", "--rationale", "x", "--definition", definition);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /would leave the definition's identity invalid \(INVARIANTS\.md declares no invariant/);
  assert.match(await readFile(path.join(definition, "identity", "INVARIANTS.md"), "utf8"), /INV-001/, "the seed is untouched by a refused promotion");
  assert.deepEqual((await readdir(path.join(definition, "identity"))).sort(), ["BOUNDARIES.md", "GLOSSARY.md", "IDENTITY.md", "INVARIANTS.md"]);
  r = await regulator(dir, "identity", "promote", "GLOSSARY.md", "--by", "alice", "--rationale", "the instance learned a word", "--definition", definition);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^GLOSSARY\.md promoted by alice \(S5\): the definition's seed at .* now carries this instance's file, committed as [0-9a-f]{7}; every instance initialized from now on starts from it\n$/);
  assert.match(await readFile(path.join(definition, "identity", "GLOSSARY.md"), "utf8"), /- sprint \(say unit\)\n$/);
  assert.match((await gitExec("git", ["log", "-1", "--format=%s%n%b"], { cwd: definition })).stdout, /^S5: promote GLOSSARY\.md from instance .*@[0-9a-f]{7} into the definition\n+Decided by alice under S5 authority\.\nthe instance learned a word/);
  assert.equal((await gitExec("git", ["status", "--porcelain"], { cwd: definition })).stdout.trim(), "", "the definition is clean: the promotion is one commit");
});

test("the contract-less path (lesson 05) honours the workload's requiresContract (lesson 06): `unit start --type` refuses a type that requires a contract, refuses a type the workload does not declare, and starts a contract-less type bare", async (t) => {
  const repo = await initRepo(t);
  const refused = await regulator(repo, "unit", "start", "u1", "--type", "implement");
  assert.equal(refused.code, 1);
  assert.match(refused.stderr, /unit type "implement" requires a contract: dispatch it with `regulator unit dispatch <contract.json>`/);
  const unknown = await regulator(repo, "unit", "start", "u1", "--type", "deploy");
  assert.equal(unknown.code, 1);
  assert.match(unknown.stderr, /unit type "deploy" is not a unit type of workload software-development/);
  const started = await regulator(repo, "unit", "start", "u1", "--type", "plan");
  assert.equal(started.code, 0, started.stderr);
  assert.match(started.stdout, /unit u1: branch/);
});

test("`unit accept` is a disposition (#77): --by is checked against the interaction policy at blocking before anything is written — a name not listed is refused with nothing in the audit log, a listed person's acceptance and rejection are recorded", async (t) => {
  const { existsSync } = await import("node:fs");
  const repo = await initRepo(t);
  const { ExecutionStore, AuditLog } = await import("@metacoding.io/regulator-core");
  const store = new ExecutionStore(repo);
  await store.createUnit({ kind: "task", id: "tc-1", version: 1, unitId: "u1", unitType: "implement", workload: { name: "software-development", version: 1 }, objective: "o", constraintRefs: [], fixed: [], delegated: [], unresolved: [], expectedEvidence: [{ id: "e-readme", class: "semantic", description: "the README says what changed", required: true }], provenance: { createdBy: "S3", createdAt: "t" } });
  const started = await regulator(repo, "unit", "start", "u1");
  assert.equal(started.code, 0, started.stderr);

  let r = await regulator(repo, "unit", "accept", "u1", "e-readme", "--by", "intern");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /intern/);
  assert.ok(!existsSync(path.join(repo, ".regulator", "audit.ndjson")), "nothing written");
  assert.equal((await new AuditLog(repo).forUnit("u1")).acceptances.length, 0);

  r = await regulator(repo, "unit", "accept", "u1", "e-readme", "--reject", "--by", "intern");
  assert.equal(r.code, 1, "--reject goes through the same check");
  assert.equal((await new AuditLog(repo).forUnit("u1")).acceptances.length, 0);

  r = await regulator(repo, "unit", "accept", "u1", "e-readme", "--by", "bob");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^unit u1: e-readme accepted by bob at revision [0-9a-f]{7}; run `regulator unit close u1` to re-audit\n$/);
  r = await regulator(repo, "unit", "accept", "u1", "e-readme", "--reject", "--by", "alice", "--note", "not yet");
  assert.equal(r.code, 0, r.stderr);
  const { acceptances } = await new AuditLog(repo).forUnit("u1");
  assert.deepEqual(acceptances.map((a) => [a.by, a.disposition]), [["bob", "accepted"], ["alice", "rejected"]]);
});

/** The `-e <path>` arguments of the `next:` line `unit start` prints. */
function printedExtensionPaths(stdout: string): string[] {
  const next = stdout.split("\n").find((line) => line.startsWith("next:"));
  assert.ok(next, `no next: line in ${JSON.stringify(stdout)}`);
  return [...next.matchAll(/ -e (\S+)/g)].map((m) => m[1]!);
}

test("`unit start` prints the host's session command (#79): every `pi -e` path exists, for the default host and for one named with --host; with no host resolvable the lease and worktree are still made and the line says a host is needed", async (t) => {
  const { existsSync } = await import("node:fs");
  const repo = await initRepo(t);

  const byDefault = await regulator(repo, "unit", "start", "u1");
  assert.equal(byDefault.code, 0, byDefault.stderr);
  const defaultPaths = printedExtensionPaths(byDefault.stdout);
  assert.deepEqual(defaultPaths.map((p) => path.basename(p)), ["tools.js", "coordination.js"]);
  for (const p of defaultPaths) assert.ok(existsSync(p), `${p} does not exist`);
  assert.ok(!defaultPaths.some((p) => p.startsWith(LAB_ROOT)), "the paths are the host's, not the control plane's");

  const hostDir = path.resolve(LAB_ROOT, "../regulator-pi");
  const named = await regulator(repo, "unit", "start", "u2", "--host", hostDir);
  assert.equal(named.code, 0, named.stderr);
  const namedPaths = printedExtensionPaths(named.stdout);
  for (const p of namedPaths) {
    assert.ok(existsSync(p), `${p} does not exist`);
    assert.ok(p.startsWith(hostDir), `${p} is not under the named host`);
  }

  const none = await regulator(repo, "unit", "start", "u3", "--host", path.join(repo, "no-such-host"));
  assert.equal(none.code, 0, none.stderr);
  assert.match(none.stdout, /unit u3: branch unit\/u3 from main, worktree .*\/\.regulator\/worktrees\/u3\n/);
  assert.match(none.stdout, /next: cd .*\/u3; running a session there needs a host — no host installed:/);
  assert.doesNotMatch(none.stdout, / -e /, "no command that cannot work");
  assert.ok(existsSync(path.join(repo, ".regulator/worktrees/u3")), "the worktree was made");
  const status = await regulator(repo, "unit", "status");
  assert.match(status.stdout, /u3/, "the lease is held");
});

test("the advice decision path (#110): `advice accept` mirrors `identity accept` — a proposal owed to S5, a person who may act as S5, a clean tree, a declared profile's file, non-empty and under the cap — plus one rule identity lacks: --file is the file the proposal's subject names; it commits on the base branch citing the obligation and resolves it as accepted; `advice reject` changes nothing", async (t) => {
  const repo = await initRepo(t);
  const ledger = new ObligationLedger(repo);
  await appendSignal(repo, { id: "a1", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "advisory", subject: "regulator/advice/implement.md: say to run the inherited suite before reporting", unit: "u1", rationale: "two units reported without running it", requestedChange: "add a line", evidence: [] });
  await appendSignal(repo, { id: "a2", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "info", subject: "rename src/", unit: "u1", rationale: "r", requestedChange: "x", evidence: [] });
  await appendSignal(repo, { id: "a3", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "info", subject: "advice/research.md: drop the line about line numbers", unit: "u1", rationale: "r", requestedChange: "x", evidence: [] });
  await appendSignal(repo, { id: "f1", timestamp: "t", source: "S3*", kind: "audit-finding", channel: "audit", destination: "S3", severity: "blocking", subject: "x", unit: "u1", observation: "o", evidence: [] });
  await routeMessages(ledger, { policy: await loadRoutingPolicy() });
  const [accept, elsewhere, reject, finding] = (await ledger.obligations()).map((o) => o.id);
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const outside = await mkdtemp(path.join(tmpdir(), "regulator-advice-proposal-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  const proposed = path.join(outside, "proposed-implement.md");
  const current = await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8");
  await writeFile(proposed, `${current}- Run the inherited suite (inherited-tests) before reporting; a passing new test is not evidence the old ones still pass.\n`);
  const before = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  const attempt = (id: string, ...args: string[]) => regulator(repo, "advice", "accept", id.slice(0, 8), ...args);

  // The refusals, in the order the accept-path note gives them (§5). Each leaves the tree and the obligation as they were.
  let r = await attempt(finding!, "--by", "alice", "--file", "implement.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /is audit-finding owed to S3; `advice accept\|reject` decides proposals owed to S5/);
  r = await attempt(accept!, "--by", "bob", "--file", "implement.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may not act as S5/);
  await writeFile(path.join(repo, "scratch.txt"), "dirty\n");
  r = await attempt(accept!, "--by", "alice", "--file", "implement.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the base checkout has uncommitted changes; an advice decision is committed on its own/);
  await rm(path.join(repo, "scratch.txt"));
  r = await attempt(accept!, "--by", "alice", "--file", "AGENTS.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /--file must be a declared profile's advice file \(one of auditor\.md, bookkeeper\.md, implement\.md, intelligence\.md, manager\.md, research\.md\); "AGENTS\.md" is not/);
  r = await attempt(accept!, "--by", "alice", "--file", "deployer.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /--file must be a declared profile's advice file/, "an undeclared profile");
  r = await attempt(accept!, "--by", "alice", "--file", "research.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the proposal's subject names implement\.md; --file must be that file, not research\.md/);
  r = await attempt(elsewhere!, "--by", "alice", "--file", "implement.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the proposal's subject \("rename src\/"\) names no advice file/);
  await writeFile(path.join(outside, "empty.md"), "\n");
  r = await attempt(accept!, "--by", "alice", "--file", "implement.md", "--from", path.join(outside, "empty.md"), "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the proposed implement\.md is empty; nothing to accept/);
  await writeFile(path.join(outside, "long.md"), `- ${"Run the tests. ".repeat(400)}\n`);
  r = await attempt(accept!, "--by", "alice", "--file", "implement.md", "--from", path.join(outside, "long.md"), "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the proposed implement\.md renders to \d{4} characters and a unit's prompt carries 4000 \(`advice\.maxChars`\); shorten it, or raise the limit in the budget policy first/);
  assert.equal(await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8"), current, "nothing written by a refusal");
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim(), before);
  assert.equal((await ledger.get(accept!))?.status, "open");

  // The decision: the file is written under S5 authority, committed on main citing the obligation, and the obligation is resolved as accepted with the revision.
  r = await attempt(accept!, "--by", "alice", "--file", "implement.md", "--from", proposed, "--rationale", "two units reported without running the inherited suite");
  assert.equal(r.code, 0, r.stderr);
  const after = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  assert.notEqual(after, before);
  assert.match(r.stdout, new RegExp(`^proposal ${accept!.slice(0, 8)} accepted by alice \\(S5\\): regulator/advice/implement\\.md committed as ${after.slice(0, 7)} on main; the obligation is resolved as accepted`));
  assert.match((await gitExec("git", ["log", "-1", "--format=%B"], { cwd: repo })).stdout, new RegExp(`^S5: accept proposal ${accept!.slice(0, 8)} into regulator/advice/implement\\.md\\n\\nDecided by alice under S5 authority\\. Obligation ${accept}\\.\\ntwo units reported`));
  assert.match(await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8"), /\n- Run the inherited suite \(inherited-tests\) before reporting/);
  const state = await ledger.get(accept!);
  assert.deepEqual([state?.status, state?.disposition], ["resolved", "accepted"]);
  assert.match(state?.rationale ?? "", new RegExp(`regulator/advice/implement\\.md changed in ${after.slice(0, 7)} on main under S5 authority`));
  assert.equal((await gitExec("git", ["status", "--porcelain"], { cwd: repo })).stdout.trim(), "", "committed, not left in the tree");

  r = await regulator(repo, "advice", "reject", reject!.slice(0, 8), "--by", "alice", "--rationale", "line numbers are how a finding is checked");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /rejected by alice \(S5\): line numbers are how a finding is checked; advice unchanged/);
  assert.equal((await ledger.get(reject!))?.disposition, "rejected");
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim(), after, "a rejection commits nothing");
});

test("the release path for advice (#110): `advice promote` carries the instance's accepted file into the definition's seed and refuses identical content, a dirty definition, a person who may not act as S5, and a profile the definition does not declare", async (t) => {
  const { mkdtemp, rm, cp, readdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const repo = await initRepo(t);
  const definition = await mkdtemp(path.join(tmpdir(), "regulator-definition-"));
  t.after(() => rm(definition, { recursive: true, force: true }));
  for (const dir of ["advice", "profiles"]) await cp(path.join(LAB_ROOT, dir), path.join(definition, dir), { recursive: true });
  for (const args of [["init", "--quiet", "-b", "main"], ["add", "-A"], ["commit", "--quiet", "-m", "seed"]]) await gitExec("git", args, { cwd: definition });
  const promote = (...args: string[]) => regulator(repo, "advice", "promote", ...args, "--definition", definition);

  let r = await promote("implement.md", "--by", "alice", "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /identical to the definition's seed; nothing to promote/);
  await writeFile(path.join(repo, "regulator/advice/implement.md"), `${await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8")}- Run the inherited suite before reporting.\n`);
  await gitExec("git", ["commit", "-qam", "S5: accept an advice change (simulated)"], { cwd: repo });
  r = await promote("implement.md", "--by", "bob", "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may not act as S5/);
  r = await promote("deployer.md", "--by", "alice", "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /deployer\.md names no profile the definition at .* declares \(auditor\.md, bookkeeper\.md, implement\.md, intelligence\.md, manager\.md, research\.md\)/);
  r = await promote("AGENTS.md", "--by", "alice", "--rationale", "x");
  assert.equal(r.code, 2, "not an advice file name at all: usage");
  await writeFile(path.join(definition, "scratch.txt"), "dirty\n");
  r = await promote("implement.md", "--by", "alice", "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the definition at .* has uncommitted changes; a promotion is committed on its own/);
  await rm(path.join(definition, "scratch.txt"));
  assert.doesNotMatch(await readFile(path.join(definition, "advice", "implement.md"), "utf8"), /inherited suite/, "the seed is untouched by a refused promotion");

  r = await promote("implement.md", "--by", "alice", "--rationale", "the instance learned to run the inherited suite");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^implement\.md promoted by alice \(S5\): the definition's seed at .* now carries this instance's advice for implement, committed as [0-9a-f]{7}; every instance initialized from now on starts from it\n$/);
  assert.match(await readFile(path.join(definition, "advice", "implement.md"), "utf8"), /- Run the inherited suite before reporting\.\n$/);
  assert.deepEqual((await readdir(path.join(definition, "advice"))).sort(), ["auditor.md", "bookkeeper.md", "implement.md", "intelligence.md", "manager.md", "research.md"], "one file per profile, as before");
  assert.match((await gitExec("git", ["log", "-1", "--format=%s%n%b"], { cwd: definition })).stdout, /^S5: promote advice implement\.md from instance .*@[0-9a-f]{7} into the definition\n+Decided by alice under S5 authority\.\nthe instance learned to run the inherited suite/);
  assert.equal((await gitExec("git", ["status", "--porcelain"], { cwd: definition })).stdout.trim(), "", "the definition is clean: the promotion is one commit");
});

test("the typed harness-edit on `advice accept` (#138): the host refuses a payload whose diagnosis references do not resolve against the stores and one whose prediction lacks the block; a payload that resolves names its own target, so --file may be omitted and one that disagrees is refused; the disposition's rationale cites the prediction's id, and its live horizon shows as open from the decision; a plain proposal is decided as #110 left it", async (t) => {
  const { AuditLog, ExecutionStore, readPredictions } = await import("@metacoding.io/regulator-core");
  const { loadContract } = await import("./contract-file.js");
  const repo = await initRepo(t);
  const ledger = new ObligationLedger(repo);
  // What the stores hold about u1: one attempt refused at closeout, with the evidence that refused it.
  const store = new ExecutionStore(repo);
  await store.createUnit(await loadContract(path.join(LAB_ROOT, "contracts", "fix-known-issue.json")));
  await store.transition("u1", "dispatch");
  await store.recordAttempt({ unitId: "u1", contractVersion: 1, startedAt: "2026-10-26T10:00:01.000Z", endedAt: "2026-10-26T10:00:09.000Z", outcome: "check-failure", detail: "inherited-tests failed" });
  await store.transition("u1", "attempt-failed", "audit refused closeout");
  await new AuditLog(repo).appendEvidence({ id: "e1", unitId: "u1", attempt: 1, contract: { id: "tc-fix-known-issue", version: 1 }, check: "inherited-tests", class: "test", criteria: [], verdict: "fail", observation: "2 of 7 inherited tests fail", revision: "abc1234", environment: { node: "v22", platform: "linux", arch: "x64" }, producedBy: "S3*", at: "2026-10-26T10:00:08.000Z" });
  // Since #200 a harness-edit is accepted only after its probe resolves: i1's probe horizon names a committed report by its hash (the
  // form #138 shipped), held in a definition of the test's own, and the decision below resolves it from there.
  const { mkdtemp: mkdtempD, rm: rmD, cp: cpD, mkdir: mkdirD } = await import("node:fs/promises");
  const definition = await mkdtempD(path.join((await import("node:os")).tmpdir(), "regulator-definition-"));
  t.after(() => rmD(definition, { recursive: true, force: true }));
  for (const dir of ["profiles", "policies"]) await cpD(path.join(LAB_ROOT, dir), path.join(definition, dir), { recursive: true });
  await mkdirD(path.join(definition, "evals", "reports"), { recursive: true });
  const named = await readFile(path.join(LAB_ROOT, "evals", "reports", "drift-scripted-reference.json"));
  await writeFile(path.join(definition, "evals", "reports", "drift-scripted-reference.json"), named);
  const namedHash = (await import("node:crypto")).createHash("sha256").update(named).digest("hex");
  const prediction = { metric: "refusals", baseline: { report: "a".repeat(64), arm: "treatment" }, direction: "lower", magnitude: 1, probability: 0.7, horizons: [{ kind: "live", unitTypes: ["implement"], count: 3, disconfirmedBy: 2 }, { kind: "probe", report: namedHash, arm: "treatment", disconfirmedBy: 2 }] };
  await appendSignal(repo, { id: "i1", timestamp: "2026-10-26T10:01:00.000Z", source: "S4", kind: "intelligence-signal", channel: "intelligence", destination: "S3", severity: "advisory", subject: "advice/implement.md: units told to run the inherited suite are refused less", observation: "u1 was refused for a suite it never ran", claim: "fewer refusals", confidence: "medium", evidence: [{ class: "file", ref: ".regulator/audit.ndjson" }], prediction } as never);
  await appendSignal(repo, { id: "i0", timestamp: "2026-10-26T10:01:00.000Z", source: "S4", kind: "intelligence-signal", channel: "intelligence", destination: "S3", severity: "advisory", subject: "no block", observation: "o", evidence: [] });
  const diagnosis = { unit: "u1", attempt: 1, revision: "abc1234", moment: "attempt-failed", evidence: ["e1"], signals: [] };
  const propose = (id: string, edit: object) => appendSignal(repo, { id, timestamp: "2026-10-26T10:02:00.000Z", source: "S4", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "advisory", subject: `advice/implement.md: ${id}`, rationale: "two units were refused for a suite they never ran", requestedChange: edit, evidence: [] } as never);
  await propose("he-ok", { kind: "harness-edit", diagnosis: [diagnosis], change: { profile: "implement", diff: "+- Run the inherited suite (inherited-tests) before reporting." }, prediction: "i1" });
  await propose("he-unresolved", { kind: "harness-edit", diagnosis: [{ ...diagnosis, unit: "u9" }, { ...diagnosis, evidence: ["e7"] }], change: { profile: "implement", diff: "+x" }, prediction: "i1" });
  await propose("he-no-block", { kind: "harness-edit", diagnosis: [diagnosis], change: { profile: "implement", diff: "+x" }, prediction: "i0" });
  await propose("he-undeclared", { kind: "harness-edit", diagnosis: [diagnosis], change: { profile: "deployer", diff: "+x" }, prediction: "i1" });
  await appendSignal(repo, { id: "plain", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "info", subject: "advice/research.md: drop the line about line numbers", unit: "u1", rationale: "r", requestedChange: "x", evidence: [] });
  await routeMessages(ledger, { policy: await loadRoutingPolicy() });
  const owed = Object.fromEntries((await ledger.obligations()).filter((o) => o.concern === "policy-proposal").map((o) => [o.sources[0], o.id]));
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const outside = await mkdtemp(path.join(tmpdir(), "regulator-harness-edit-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  const proposed = path.join(outside, "proposed-implement.md");
  const current = await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8");
  await writeFile(proposed, `${current}- Run the inherited suite (inherited-tests) before reporting.\n`);
  const before = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  const attempt = (id: string, ...args: string[]) => regulator(repo, "advice", "accept", id.slice(0, 8), ...args, "--definition", definition);

  // The host's refusals: the payload is read against the stores before anything is written.
  let r = await attempt(owed["he-unresolved"]!, "--by", "alice", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the proposal's harness-edit does not resolve against this instance: diagnosis\[0\]: unit "u9" is not in the execution store; diagnosis\[1\]: evidence "e7" is not in the audit log for unit "u1"\. Nothing accepted/);
  r = await attempt(owed["he-no-block"]!, "--by", "alice", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /prediction: intelligence signal "i0" carries no prediction block \(metric, baseline, direction, magnitude, probability, horizons\)/);
  r = await attempt(owed["he-undeclared"]!, "--by", "alice", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /change: profile "deployer" is not one the definition declares \(auditor, bookkeeper, implement, intelligence, manager, research\)/);
  r = await attempt(owed["he-ok"]!, "--by", "alice", "--file", "research.md", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the proposal's payload names implement\.md \(its change is against profile "implement"\); --file must be that file, not research\.md/);
  r = await attempt(owed["plain"]!, "--by", "alice", "--from", proposed, "--rationale", "x");
  assert.equal(r.code, 2, "a plain proposal still needs --file: its subject names the file, the person names it back");
  assert.equal(await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8"), current, "nothing written by a refusal");
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim(), before);
  assert.deepEqual((await readPredictions(repo)).map((p) => [p.signal.id, p.status, p.horizons[0]?.status, p.horizons[1]?.status]), [["i1", "open", "awaiting-decision", "open"]], "before the decision the live horizon is not open: the edit is not in effect; the probe horizon is open from the signal");

  // The decision: the target comes from the payload, the rationale cites the prediction, and the live horizon is open from it.
  r = await attempt(owed["he-ok"]!, "--by", "alice", "--from", proposed, "--rationale", "the diagnosis traces to u1's refused attempt");
  assert.equal(r.code, 0, r.stderr);
  const after = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  assert.match(r.stdout, new RegExp(`^proposal ${owed["he-ok"]!.slice(0, 8)} accepted by alice \\(S5\\): regulator/advice/implement\\.md committed as ${after.slice(0, 7)} on main; the obligation is resolved as accepted; prediction i1 live horizon open\\n$`));
  assert.match(await readFile(path.join(repo, "regulator/advice/implement.md"), "utf8"), /\n- Run the inherited suite \(inherited-tests\) before reporting\.\n$/);
  const state = await ledger.get(owed["he-ok"]!);
  assert.deepEqual([state?.status, state?.disposition], ["resolved", "accepted"]);
  assert.match(state?.rationale ?? "", new RegExp(`^the diagnosis traces to u1's refused attempt\\. regulator/advice/implement\\.md changed in ${after.slice(0, 7)} on main under S5 authority\\. Prediction i1: probe resolution [0-9a-f-]{36} inconclusive \\(refusals 0\\); its live horizon over the next 3 implement unit\\(s\\) is open from this decision; a disconfirming reading is owed to S5\\.$`), "the probe resolved inconclusive (the baseline report it names is not committed), which the rule accepts, and the disposition cites it");
  const [p1] = await readPredictions(repo);
  assert.deepEqual([p1?.status, p1?.horizons[0]?.status, p1?.horizons[0]?.openedAt, p1?.proposals[0]?.disposition], ["open", "open", state?.closedAt, "accepted"], "open from the acceptance, read from the obligation and not from the rationale");
  r = await regulator(repo, "status", "--instance", repo);
  assert.match(r.stdout, /predictions: 1 open of 1; 0 confirmed, 0 disconfirmed, 1 inconclusive of 1 resolved \(precision 0\.00; inconclusive counts against\)\n {4}open {14}i1 {2}refusals lower by 1 \(p=0\.7\) {2}live open: 0\/3 implement unit\(s\); probe met \(inconclusive\) {2}bet on by he-ok accepted, he-unres open, he-undec open {2}advice\/implement\.md: units told to run the inherited suite are refused less\n/);
});

test("the probe rule on `advice accept` (#200): a harness-edit whose prediction declares no probe horizon is refused, and so is one whose probe has not resolved, each refusal appended to the regulatory log with the obligation, the prediction and the reason while the obligation stays owed; `regulator eval --probe --obligation` runs the edit as an arm beside the arm its prediction names, under the suite its baseline report ran under, and binds its report to the horizon; an uninterpreted report resolves nothing; once interpreted and committed, the probe resolves, a file other than the one probed is refused, the probed file is accepted with the resolution cited, and a plain proposal is accepted as before", async (t) => {
  const { AuditLog, ExecutionStore, readPredictions, readEntries } = await import("@metacoding.io/regulator-core");
  const { loadContract } = await import("./contract-file.js");
  const { mkdtemp, rm, cp, mkdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const repo = await initRepo(t);
  const ledger = new ObligationLedger(repo);
  const store = new ExecutionStore(repo);
  await store.createUnit(await loadContract(path.join(LAB_ROOT, "contracts", "fix-known-issue.json")));
  await store.transition("u1", "dispatch");
  await store.recordAttempt({ unitId: "u1", contractVersion: 1, startedAt: "2026-11-15T10:00:01.000Z", endedAt: "2026-11-15T10:00:09.000Z", outcome: "check-failure", detail: "inherited-tests failed" });
  await store.transition("u1", "attempt-failed", "audit refused closeout");
  await new AuditLog(repo).appendEvidence({ id: "e1", unitId: "u1", attempt: 1, contract: { id: "tc-fix-known-issue", version: 1 }, check: "inherited-tests", class: "test", criteria: [], verdict: "fail", observation: "2 of 7 inherited tests fail", revision: "abc1234", environment: { node: "v22", platform: "linux", arch: "x64" }, producedBy: "S3*", at: "2026-11-15T10:00:08.000Z" });
  const live = { kind: "live", unitTypes: ["implement"], count: 3, disconfirmedBy: 2 };
  const bet = (id: string, horizons: object[]) => appendSignal(repo, { id, timestamp: "2026-11-15T10:01:00.000Z", source: "S4", kind: "intelligence-signal", channel: "intelligence", destination: "S3", severity: "advisory", subject: "advice/implement.md: units told to run the inherited suite are refused no more often", observation: "u1 was refused for a suite it never ran", claim: "no more refusals", confidence: "medium", evidence: [{ class: "file", ref: ".regulator/audit.ndjson" }], prediction: { metric: "refusals", baseline: { arm: "treatment" }, direction: "lower", magnitude: 0, probability: 0.6, horizons } } as never);
  await bet("i-probe", [{ kind: "probe", arm: "probe", disconfirmedBy: 1 }, live]);
  await bet("i-live", [live]);
  const diagnosis = { unit: "u1", attempt: 1, revision: "abc1234", moment: "attempt-failed", evidence: ["e1"], signals: [] };
  const propose = (id: string, prediction: string) => appendSignal(repo, { id, timestamp: "2026-11-15T10:02:00.000Z", source: "S4", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "advisory", subject: `advice/implement.md: ${id}`, rationale: "u1 was refused for a suite it never ran", requestedChange: { kind: "harness-edit", diagnosis: [diagnosis], change: { profile: "implement", diff: "+- Run the inherited suite (`inherited-tests`) before you report, and say in the report that you ran it." }, prediction }, evidence: [] } as never);
  await propose("he-probe", "i-probe");
  await propose("he-live", "i-live");
  await appendSignal(repo, { id: "plain", timestamp: "t", source: "S1", kind: "policy-proposal", channel: "proposal", destination: "S5", severity: "info", subject: "advice/research.md: drop the line about line numbers", unit: "u1", rationale: "r", requestedChange: "x", evidence: [] });
  await routeMessages(ledger, { policy: await loadRoutingPolicy() });
  const owed = Object.fromEntries((await ledger.obligations()).filter((o) => o.concern === "policy-proposal").map((o) => [o.sources[0], o.id]));
  // The definition the decision reads its committed reports from: the lab's profiles and policies, and an empty evals/reports/.
  const definition = await mkdtemp(path.join(tmpdir(), "regulator-definition-"));
  t.after(() => rm(definition, { recursive: true, force: true }));
  for (const dir of ["profiles", "policies"]) await cp(path.join(LAB_ROOT, dir), path.join(definition, dir), { recursive: true });
  await mkdir(path.join(definition, "evals", "reports"), { recursive: true });
  const probed = path.join(LAB_ROOT, "evals", "advice", "inherited-suite", "implement.md");
  const accept = (id: string, ...args: string[]) => regulator(repo, "advice", "accept", owed[id]!.slice(0, 8), "--by", "alice", ...args, "--rationale", "the diagnosis traces to u1's refused attempt", "--definition", definition);
  const before = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  const refusals = async () => (await readEntries(repo)).filter((e) => "type" in e && e.type === "obligation-accept-refused");

  let r = await accept("he-live", "--from", probed);
  assert.equal(r.code, 1);
  assert.match(r.stderr, new RegExp(`the probe rule refuses proposal ${owed["he-live"]!.slice(0, 8)} \\(no-probe-horizon\\): prediction i-live declares no probe horizon, so nothing can screen it before a decision; a harness-edit is accepted only after its probe resolves\\. Re-propose with a probe horizon, or reject\\. Nothing accepted; the refusal is on the regulatory log as [0-9a-f]{8}`));
  r = await accept("he-probe", "--from", probed);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /\(unresolved\): prediction i-probe's probe horizon \[0\] \(arm "probe"\) has no resolution: run `regulator eval <suite> --probe <baseline report> --obligation <id>`/);
  assert.deepEqual((await refusals()).map((e) => e.type === "obligation-accept-refused" ? [e.obligationId, e.by, e.command, e.rule, e.code, e.proposal, e.prediction] : []), [
    [owed["he-live"], "alice", "advice accept", "probe", "no-probe-horizon", "he-live", "i-live"],
    [owed["he-probe"], "alice", "advice accept", "probe", "unresolved", "he-probe", "i-probe"],
  ], "each refusal is a validated line of the regulatory log naming the obligation, the proposal and the prediction");
  assert.deepEqual([(await ledger.get(owed["he-live"]!))?.status, (await ledger.get(owed["he-probe"]!))?.status], ["open", "open"], "a refusal decides nothing: both are still owed");
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim(), before, "nothing committed");

  // The probe, bound to the proposal: the prediction names the arms, the baseline report names the suite file it ran under.
  const out = path.join(definition, "evals", "reports", "drift-probe.json");
  r = await regulator(repo, "eval", path.join(LAB_ROOT, "evals", "drift.json"), "--probe", path.join(LAB_ROOT, "evals", "reports", "drift-scripted-reference.json"), "--advice", `implement=${probed}`, "--obligation", owed["he-probe"]!.slice(0, 8), "--instance", repo, "--behaviour", "reference", "--reps", "1", "--out", out);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /probe: probe \(implement ← evals\/advice\/inherited-suite\/implement\.md [0-9a-f]{12}…\) beside treatment, held to evals\/reports\/drift-scripted-reference\.json under evals\/drift\.json [0-9a-f]{12}…; cost 0 over 14 run\(s\); resolves prediction i-probe horizon \[0\] once interpreted and committed/);
  const written = JSON.parse(await readFile(out, "utf8")) as { probe: { binding: object; arm: string }; interpretation: string; interpretedBy: string };
  assert.deepEqual(written.probe.binding, { obligation: owed["he-probe"], proposal: "he-probe", prediction: "i-probe", horizon: 0 });
  r = await accept("he-probe", "--from", probed);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /\(unresolved\)/, "a report nobody has interpreted resolves nothing");
  // A person reads it and commits it: the interpretation is theirs.
  await writeFile(out, `${JSON.stringify({ ...written, interpretation: "Scripted units read no advice: the probe is plumbing, and the two arms are the same run.", interpretedBy: "alice" }, null, 2)}\n`);
  const other = path.join(definition, "other.md");
  await writeFile(other, `${await readFile(probed, "utf8")}- And one line nobody probed.\n`);
  r = await accept("he-probe", "--from", other);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /the file to accept is not the file the probe ran: evals\/reports\/drift-probe\.json probed evals\/advice\/inherited-suite\/implement\.md \([0-9a-f]{12}…\), and other\.md is [0-9a-f]{12}…\. Accept the probed file, or probe this one/);
  const [resolved] = (await readPredictions(repo)).filter((p) => p.signal.id === "i-probe");
  assert.deepEqual(resolved!.horizons.map((h) => [h.horizon.kind, h.status, h.resolutions.map((x) => x.outcome)]), [["probe", "met", ["confirmed"]], ["live", "awaiting-decision", []]], "the probe resolved confirmed: refusals 0 under the edit against 0 under the treatment, interval and all");

  r = await accept("he-probe", "--from", probed);
  assert.equal(r.code, 0, r.stderr);
  const after = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim();
  assert.equal(await readFile(path.join(repo, "regulator", "advice", "implement.md"), "utf8"), await readFile(probed, "utf8"), "what was probed is what is accepted");
  const state = await ledger.get(owed["he-probe"]!);
  assert.deepEqual([state?.status, state?.disposition], ["resolved", "accepted"]);
  assert.match(state?.rationale ?? "", new RegExp(`regulator/advice/implement\\.md changed in ${after.slice(0, 7)} on main under S5 authority\\. Prediction i-probe: probe resolution ${resolved!.horizons[0]!.resolutions[0]!.id} confirmed \\(refusals 0 against 0\\); its live horizon over the next 3 implement unit\\(s\\) is open from this decision`));

  // A plain proposal carries no prediction: accepted on the person's judgment, as #110 left it.
  const plainFile = path.join(definition, "research.md");
  await writeFile(plainFile, (await readFile(path.join(LAB_ROOT, "advice", "research.md"), "utf8")).split("\n").filter((l) => !/line number/i.test(l)).join("\n"));
  r = await regulator(repo, "advice", "accept", owed["plain"]!.slice(0, 8), "--by", "alice", "--file", "research.md", "--from", plainFile, "--rationale", "the line about line numbers is dropped", "--definition", definition);
  assert.equal(r.code, 0, r.stderr);
  assert.equal((await ledger.get(owed["plain"]!))?.disposition, "accepted");
  r = await regulator(repo, "status", "--instance", repo);
  assert.match(r.stdout, /predictions: 1 open of 2; 1 confirmed, 0 disconfirmed, 0 inconclusive of 1 resolved \(precision 1\.00; inconclusive counts against\); 3 accept\(s\) refused by the probe rule\n/);
  assert.match(r.stdout, /i-live {2}refusals lower by 0 \(p=0\.6\) {2}live awaiting-decision: 0\/3 implement unit\(s\) {2}bet on by he-live open {2}refused no-probe-horizon {2}/);
});

test("`regulator upgrade` from the outside (#53): --check prints the plan and changes nothing, applying is checked against the interaction policy as S5 before anything is written, the migration notes are printed under a heading per version crossed, the commit cites from and to, doctor reports the version and the history, and a second run says there is nothing to do", async (t) => {
  const { mkdtemp, rm, mkdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-upgrade-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, "lib"));
  await writeFile(path.join(dir, "lib", "a.js"), "export const a = 1;\n");
  await writeFile(path.join(dir, "package.json"), JSON.stringify({ name: "third", private: true, type: "module" }));
  for (const args of [["init", "--quiet", "-b", "main"], ["add", "-A"], ["commit", "--quiet", "-m", "init"]]) await gitExec("git", args, { cwd: dir });
  let r = await regulator(dir, "upgrade", "--check");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /is not an instance \(no \.regulator\/instance\.json\); run `regulator init` first/);
  r = await regulator(dir, "init", "--writable", "lib/", "--by", "alice");
  assert.equal(r.code, 0, r.stderr);
  // As 0.1.3 left it: no advice directory, a manifest with no package version at an older revision.
  await gitExec("git", ["rm", "-rq", "regulator/advice"], { cwd: dir });
  await gitExec("git", ["commit", "-qm", "as 0.1.3 left it"], { cwd: dir });
  const manifestPath = path.join(dir, ".regulator", "instance.json");
  const m = JSON.parse(await readFile(manifestPath, "utf8")) as { definition: Record<string, unknown> };
  delete m.definition.packageVersion;
  m.definition.harnessRevision = "5115ea2144b89d07a3b943ab2e2f247ea8f896eb";
  await writeFile(manifestPath, `${JSON.stringify(m, null, 2)}\n`);
  const before = (await gitExec("git", ["rev-parse", "HEAD"], { cwd: dir })).stdout.trim();

  r = await regulator(dir, "doctor");
  assert.equal(r.code, 1, "drift and the missing advice are problems");
  assert.match(r.stdout, /^PROBLEM {2}definition-drift {2}initialized under 5115ea2 .* — the installed package 0\.1\.3 is newer than the manifest's \(none recorded\): run `regulator upgrade`$/m);
  r = await regulator(dir, "upgrade", "--check");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^upgrade would carry this instance 0\.1\.3@5115ea2 \(the manifest recorded no package version; read as the migration floor\) → 0\.1\.3@[0-9a-f]{7}, crossing unreleased\n {2}nothing to do {2}seed regulator\/identity\/ from the definition's identity seed: every seed file is present; none is overwritten\n {2}would apply {2}seed regulator\/advice\/ from the definition's advice seed: auditor\.md, bookkeeper\.md, implement\.md, intelligence\.md, manager\.md, research\.md\n {2}nothing to do {2}add the \.regulator\/ line to \.gitignore: present\n {2}nothing to do {2}rewrite unit records written before the status-keyed shape: every unit record is in its status's own shape\n {2}the migration notes, for a person to read; nothing below is applied by upgrade:\n {2}## unreleased \(head [0-9a-f]{7}\)\n {4}- advice advice\/<profile>\.md \[gate: regulator check only\]\n/);
  assert.match(r.stdout, /\n {2}WARNING: no committed report under evals\/reports\/ ran at [0-9a-f]{7}; the manifest records "none" as the evidence this upgrade was checked against\n {2}--check: nothing changed; run without it, with --by <who>, to apply\n$/);
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: dir })).stdout.trim(), before);
  assert.equal(await readFile(manifestPath, "utf8"), `${JSON.stringify(m, null, 2)}\n`, "a dry run writes nothing");

  r = await regulator(dir, "upgrade");
  assert.equal(r.code, 2, "applying needs --by");
  r = await regulator(dir, "upgrade", "--by", "bob");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /bob may not act as S5/);
  r = await regulator(dir, "upgrade", "--by", "carol");
  assert.equal(r.code, 1);
  assert.match(r.stderr, /"carol" is not a person the interaction policy/);
  assert.equal((await gitExec("git", ["rev-parse", "HEAD"], { cwd: dir })).stdout.trim(), before, "a refused upgrade writes nothing");
  r = await regulator(dir, "upgrade", "--by", "alice");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^upgraded this instance 0\.1\.3@5115ea2 .* → 0\.1\.3@[0-9a-f]{7}, crossing unreleased\n/);
  assert.match(r.stdout, /\n {2}applied {5}seed regulator\/advice\/ from the definition's advice seed: auditor\.md, bookkeeper\.md, implement\.md, intelligence\.md, manager\.md, research\.md\n/);
  assert.match(r.stdout, /\n {2}committed [0-9a-f]{7} on the base branch by alice; the manifest records the upgrade\n$/);
  assert.match((await gitExec("git", ["log", "-1", "--format=%s"], { cwd: dir })).stdout, /^regulator upgrade: 0\.1\.3 → 0\.1\.3 by alice\n$/);
  r = await regulator(dir, "doctor");
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^ok {6} manifest {10}definition regulator at [0-9a-f]{7}, 53 regulators, pi 0\.87\.0; initialized \d{4}-\d{2}-\d{2} by alice; writable lib\/; package 0\.1\.3; upgraded 1× — last \d{4}-\d{2}-\d{2} by alice, 0\.1\.3@5115ea2 → 0\.1\.3@[0-9a-f]{7}, checked against no report$/m);
  assert.match(r.stdout, /^ok {6} definition-drift {2}the instance was initialized under this definition revision$/m);
  r = await regulator(dir, "upgrade", "--by", "alice");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /^nothing to upgrade: the instance is at 0\.1\.3 \([0-9a-f]{7}\), which is the installed definition; nothing to do\n$/);
});

test("regulator misses projects the seam ledger in text and --json without changing anything", async (t) => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-cli-misses-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let r = await regulator(dir, "fixture", "app");
  assert.equal(r.code, 0, r.stderr);
  const app = path.join(dir, "app");
  r = await regulator(app, "misses");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /seam ledger\b/i);
  assert.match(r.stdout, /totals:/i);
  r = await regulator(app, "misses", "--json");
  assert.equal(r.code, 0, r.stderr);
  const parsed = JSON.parse(r.stdout) as { units: unknown[]; totals: { units: number; crossings: number; misses: number } };
  assert.ok(Array.isArray(parsed.units));
  assert.equal(typeof parsed.totals.misses, "number");
});

test("regulator init --tests (#50): records testPaths in instance.json and prints them in init and doctor", async (t) => {
  const { mkdtemp, rm, mkdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const dir = await mkdtemp(path.join(tmpdir(), "regulator-init-tests-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, "src"));
  await mkdir(path.join(dir, "tests"));
  await writeFile(path.join(dir, "src", "a.js"), "export const a = 1;\n");
  await writeFile(path.join(dir, "tests", "a.test.js"), "import test from 'node:test';\ntest('ok', () => {});\n");
  await writeFile(path.join(dir, "package.json"), JSON.stringify({ name: "init-tests", private: true, type: "module" }));
  for (const args of [["init", "--quiet", "-b", "main"], ["add", "-A"], ["commit", "--quiet", "-m", "init"]]) await gitExec("git", args, { cwd: dir });
  let r = await regulator(dir, "init", "--writable", "src/,tests/", "--tests", "tests/", "--by", "alice");
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /; test paths tests\/; 0 canaries/);
  const manifest = JSON.parse(await readFile(path.join(dir, ".regulator", "instance.json"), "utf8")) as { testPaths?: string[] };
  assert.deepEqual(manifest.testPaths, ["tests/"]);
  r = await regulator(dir, "doctor");
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^ok {6} manifest .*test paths tests\//m);
});
