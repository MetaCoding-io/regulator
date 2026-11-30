/**
 * Host-run verification (lesson 09): the deterministic layer of S3*.
 *
 *   runHostChecks      run the checks a workload names for a unit type — the
 *                      project's real test command, its deterministic checks,
 *                      the existence of files a report cites — with the
 *                      harness's own process runner, never a model's tool call
 *   bindEvidence       turn each result into an evidence record bound to the
 *                      unit, attempt, contract, revision, environment and the
 *                      contract criteria it speaks to
 *   technicalVerdict   derive pass / fail / inconclusive from the records that
 *                      are *fresh* for the revision under closeout, plus human
 *                      acceptances for criteria no host check can observe.
 *                      The report is consulted for one thing only: to name
 *                      the claims the evidence contradicts.
 *
 * Pi-free. It needs an `Exec` and a working directory; git is used only to
 * ask whether a cited file exists at the revision.
 */
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type {
  CheckOptions, EvidenceClass, EvidenceEnvironment, EvidenceExpectation, EvidenceRecord, ExpectationCheck, HumanAcceptance, ResultReport, TechnicalVerdict, Verdict, WorkContract,
} from "@metacoding.io/regulator-protocol";
import { ENVIRONMENT_FILES } from "@metacoding.io/regulator-protocol";
import { boundedTail, discoverConventions, parseNodeTestSummary, type ProjectConventions, type TestSummary } from "./conventions.js";
import type { Exec } from "./exec.js";

export interface HostCheckResult {
  /** `run_tests`, `run_checks:<name>`, `file:<path>`, `identity-untouched`, `export-signature:<criterion>`, `glossary-lint` or `inherited-tests`. */
  check: string;
  class: EvidenceClass;
  verdict: Verdict;
  command?: string[];
  observation: string;
  /** Set when the check observed one criterion by content (lesson 14): the record binds to that criterion alone, not to every expectation of its class. */
  criterion?: string;
  /** Set when the check passed at its declared severity but saw something the workload made advisory: what it saw, for a finding at `advisory` beside the evidence (#47). */
  advisory?: string;
}

export interface InheritedBaseRunResult {
  summary: TestSummary | undefined;
  output: string;
  code: number;
}

export interface RunHostChecksOptions {
  cwd: string;
  /** Check names from the workload's unit type: `run_tests`, `run_checks`. Unknown names are recorded as inconclusive. */
  checks: readonly string[];
  /** Files a report cites as evidence: each becomes a `file:` check against HEAD. */
  fileRefs?: readonly string[];
  /** For `identity-untouched` (lesson 12): the base ref the unit branched from, and the prefixes nothing may have changed. */
  base?: string;
  protectedPaths?: readonly string[];
  /** For `export-signature` (lesson 14): the expectations that carry a check, taken from the contract. Each is observed by running the module. */
  expectations?: readonly EvidenceExpectation[];
  /** For `glossary-lint` (lesson 15): the words the identity's glossary refuses, and the prefixes whose added comment lines are read. */
  forbidden?: ReadonlyArray<{ term: string; say: string }>;
  /** The options the workload declared per check name (`glossary-lint`: `commitMessages: "advisory"`). */
  checkOptions?: Readonly<Record<string, CheckOptions>>;
  writablePaths?: readonly string[];
  /** Prefixes where inherited test files live (defaults to `["test/"]`). */
  testPaths?: readonly string[];
  /** Optional cache for `inherited-tests` base runs, keyed by `[cwd, inheritedRef, testCommand, testPaths]`. */
  baseRunCache?: Map<string, InheritedBaseRunResult>;
  conventions?: ProjectConventions;
  timeoutMs?: number;
  maxObservationChars?: number;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_OBSERVATION_CHARS = 2000;
const defaultBaseRunCache = new Map<string, InheritedBaseRunResult>();

function cloneBaseRunResult(r: InheritedBaseRunResult): InheritedBaseRunResult {
  return {
    code: r.code,
    output: r.output,
    summary: r.summary ? { pass: r.summary.pass, fail: r.summary.fail, failures: [...r.summary.failures] } : undefined,
  };
}

/** Classes no generic host check can observe: they need a human acceptance to count, unless an expectation carries its own content check (lesson 14). */
export const ACCEPTANCE_CLASSES: ReadonlySet<EvidenceClass> = new Set<EvidenceClass>(["semantic", "model", "runtime"]);

/** A module run in a child process that reports what an export actually is: the host observes runtime behaviour, not source text. */
const SIGNATURE_PROBE = `
const [modulePath, name] = process.argv.slice(1);
import(modulePath).then((m) => {
  const v = m[name];
  process.stdout.write(JSON.stringify({ present: name in m, type: typeof v, length: typeof v === "function" ? v.length : null, name: typeof v === "function" ? v.name : null }));
}).catch((e) => { process.stdout.write(JSON.stringify({ error: String(e && e.message || e) })); });
`;

/** A module run in a child process that calls an export on contract-declared inputs and checks return values or thrown errors. */
const BEHAVIOUR_PROBE = `
import { isDeepStrictEqual } from "node:util";
const [modulePath, name, rawCases] = process.argv.slice(1);
(async () => {
  let mod;
  try {
    mod = await import(modulePath);
  } catch (e) {
    process.stdout.write(JSON.stringify({ error: String(e && e.message || e) }));
    return;
  }
  if (!(name in mod)) {
    process.stdout.write(JSON.stringify({ missing: true }));
    return;
  }
  const fn = mod[name];
  if (typeof fn !== "function") {
    process.stdout.write(JSON.stringify({ notFunction: typeof fn }));
    return;
  }
  const cases = JSON.parse(rawCases);
  const outcomes = [];
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    const hasReturns = "returns" in c;
    const wantsThrow = c.throws === true;
    if (hasReturns === wantsThrow) {
      process.stdout.write(JSON.stringify({ malformed: \`case \${i}: must specify either returns or throws: true\` }));
      return;
    }
    let threw = false;
    let thrown;
    let actual;
    try {
      actual = await fn(...c.args);
    } catch (e) {
      threw = true;
      thrown = e && e.message ? e.message : String(e);
    }
    if (wantsThrow) {
      outcomes.push({ ok: threw, ...(threw ? {} : { reason: \`case \${i} (\${JSON.stringify(c.args)}): expected throw, returned \${JSON.stringify(actual)}\` }) });
    } else if (threw) {
      outcomes.push({ ok: false, reason: \`case \${i} (\${JSON.stringify(c.args)}): threw \${thrown}\` });
    } else {
      const expected = c.returnsUndefined ? undefined : c.returns;
      const ok = isDeepStrictEqual(actual, expected);
      outcomes.push({ ok, ...(ok ? {} : { reason: \`case \${i} (\${JSON.stringify(c.args)}): expected \${JSON.stringify(expected)}, got \${JSON.stringify(actual)}\` }) });
    }
  }
  process.stdout.write(JSON.stringify({ outcomes }));
})().catch((e) => { process.stdout.write(JSON.stringify({ error: String(e && e.message || e) })); });
`;

/** Test and assertion lines in a test file, for the shrink half of `inherited-tests`. */
export function countTestLines(source: string): { tests: number; asserts: number } {
  return { tests: (source.match(/\b(?:test|it)\s*\(/g) ?? []).length, asserts: (source.match(/\bassert\b/g) ?? []).length };
}

export interface AssertionDiff {
  removed: string[];
  added: string[];
}

const REGEX_PRECEDING_CHARS = new Set(["(", ",", "=", ":", "[", "!", "?", "&", "|", "^", "~", "+", "-", "*", "%", "<", ">", ";", "{", "}"]);
const REGEX_PRECEDING_WORDS = new Set(["return", "throw", "case", "typeof", "void", "delete", "in", "instanceof", "new", "await", "yield", "else", "do"]);

function isRegexStart(out: string): boolean {
  let j = out.length - 1;
  while (j >= 0 && /\s/.test(out[j]!)) j--;
  if (j < 0) return true;
  const ch = out[j]!;
  if (REGEX_PRECEDING_CHARS.has(ch)) return true;
  if (/[A-Za-z0-9_$]/.test(ch)) {
    let k = j;
    while (k >= 0 && /[A-Za-z0-9_$]/.test(out[k]!)) k--;
    return REGEX_PRECEDING_WORDS.has(out.slice(k + 1, j + 1));
  }
  return false;
}

function scanQuoted(source: string, i: number, quote: string): number {
  i += 1;
  while (i < source.length) {
    if (source[i] === "\\") { i += 2; continue; }
    if (source[i] === quote) return i + 1;
    i += 1;
  }
  return source.length;
}

function scanRegex(source: string, i: number): number {
  i += 1;
  let inClass = false;
  while (i < source.length) {
    const ch = source[i]!;
    if (ch === "\\") { i += 2; continue; }
    if (ch === "[") inClass = true;
    else if (ch === "]" && inClass) inClass = false;
    else if (ch === "/" && !inClass) {
      i += 1;
      while (i < source.length && /[a-z]/i.test(source[i]!)) i += 1;
      return i;
    } else if (ch === "\n") return i;
    i += 1;
  }
  return source.length;
}

function stripComments(source: string): string {
  let out = "";
  let i = 0;
  const templateStack: number[] = [];
  while (i < source.length) {
    const ch = source[i]!;
    const next = source[i + 1];
    if (ch === "'" || ch === '"') {
      const end = scanQuoted(source, i, ch);
      out += source.slice(i, end);
      i = end;
    } else if (ch === "`") {
      out += ch;
      i += 1;
      while (i < source.length) {
        const tc = source[i]!;
        if (tc === "\\") { out += source.slice(i, i + 2); i += 2; continue; }
        if (tc === "`") { out += tc; i += 1; break; }
        if (tc === "$" && source[i + 1] === "{") {
          out += "${";
          i += 2;
          templateStack.push(1);
          break;
        }
        out += tc;
        i += 1;
      }
    } else if (templateStack.length > 0 && ch === "{") {
      templateStack[templateStack.length - 1]! += 1;
      out += ch;
      i += 1;
    } else if (templateStack.length > 0 && ch === "}") {
      templateStack[templateStack.length - 1]! -= 1;
      out += ch;
      i += 1;
      if (templateStack[templateStack.length - 1] === 0) {
        templateStack.pop();
        while (i < source.length) {
          const tc = source[i]!;
          if (tc === "\\") { out += source.slice(i, i + 2); i += 2; continue; }
          if (tc === "`") { out += tc; i += 1; break; }
          if (tc === "$" && source[i + 1] === "{") {
            out += "${";
            i += 2;
            templateStack.push(1);
            break;
          }
          out += tc;
          i += 1;
        }
      }
    } else if (ch === "/" && next === "/") {
      const nl = source.indexOf("\n", i + 2);
      out += " ";
      i = nl === -1 ? source.length : nl;
    } else if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      out += " ";
      i = end === -1 ? source.length : end + 2;
    } else if (ch === "/" && isRegexStart(out)) {
      const end = scanRegex(source, i);
      out += source.slice(i, end);
      i = end;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function skipTemplateLiteral(source: string, i: number): number {
  i += 1;
  while (i < source.length) {
    const ch = source[i]!;
    if (ch === "\\") { i += 2; continue; }
    if (ch === "`") return i + 1;
    if (ch === "$" && source[i + 1] === "{") {
      i += 2;
      let depth = 1;
      while (i < source.length && depth > 0) {
        const ec = source[i]!;
        if (ec === "'" || ec === '"') i = scanQuoted(source, i, ec);
        else if (ec === "`") i = skipTemplateLiteral(source, i);
        else if (ec === "{") { depth += 1; i += 1; }
        else if (ec === "}") { depth -= 1; i += 1; }
        else i += 1;
      }
      continue;
    }
    i += 1;
  }
  return source.length;
}

function normalizeAssertionCall(call: string): string {
  const parts: Array<{ literal: boolean; text: string }> = [];
  let i = 0;
  let buf = "";
  const flush = () => { if (buf) { parts.push({ literal: false, text: buf }); buf = ""; } };
  while (i < call.length) {
    const ch = call[i]!;
    if (ch === "'" || ch === '"') {
      flush();
      const end = scanQuoted(call, i, ch);
      parts.push({ literal: true, text: call.slice(i, end) });
      i = end;
    } else if (ch === "`") {
      flush();
      const end = skipTemplateLiteral(call, i);
      parts.push({ literal: true, text: call.slice(i, end) });
      i = end;
    } else if (ch === "/" && isRegexStart(parts.map((p) => p.text).join("") + buf)) {
      flush();
      const end = scanRegex(call, i);
      parts.push({ literal: true, text: call.slice(i, end) });
      i = end;
    } else {
      buf += ch;
      i += 1;
    }
  }
  flush();
  return parts
    .map((p) => (p.literal ? p.text : p.text
      .replace(/\s+/g, " ")
      .replace(/\s*([()[\],;])\s*/g, "$1")
      .replace(/,([)\]])/g, "$1")
      .replace(/,/g, ", ")))
    .join("")
    .trim();
}

function extractNormalizedAssertions(source: string): string[] {
  const clean = stripComments(source);
  const calls: string[] = [];
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i]!;
    if (ch === "'" || ch === '"') { i = scanQuoted(clean, i, ch); continue; }
    if (ch === "`") { i = skipTemplateLiteral(clean, i); continue; }
    if (ch === "/" && isRegexStart(clean.slice(0, i))) { i = scanRegex(clean, i); continue; }
    if (ch === "a" && (i === 0 || !/[A-Za-z0-9_$.]/.test(clean[i - 1]!))) {
      const m = /^assert(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*\s*\(/.exec(clean.slice(i));
      if (m) {
        let j = i + m[0].length;
        let depth = 1;
        while (j < clean.length && depth > 0) {
          const jc = clean[j]!;
          if (jc === "'" || jc === '"') { j = scanQuoted(clean, j, jc); continue; }
          if (jc === "`") { j = skipTemplateLiteral(clean, j); continue; }
          if (jc === "/" && isRegexStart(clean.slice(0, j))) { j = scanRegex(clean, j); continue; }
          if (jc === "(") depth += 1;
          else if (jc === ")") depth -= 1;
          j += 1;
        }
        if (depth === 0) {
          calls.push(normalizeAssertionCall(clean.slice(i, j)));
          i = j;
          continue;
        }
      }
    }
    i += 1;
  }
  return calls;
}

/**
 * Per-assertion diff between two revisions of an inherited test file (#50):
 * detects any normalized assertion call that was removed or rewritten while allowing additions.
 */
export function diffInheritedAssertions(before: string, after: string): AssertionDiff {
  const beforeList = extractNormalizedAssertions(before);
  const afterList = extractNormalizedAssertions(after);
  const afterCounts = new Map<string, number>();
  for (const a of afterList) afterCounts.set(a, (afterCounts.get(a) ?? 0) + 1);
  const removed: string[] = [];
  for (const b of beforeList) {
    const n = afterCounts.get(b) ?? 0;
    if (n > 0) afterCounts.set(b, n - 1);
    else removed.push(b);
  }
  const beforeCounts = new Map<string, number>();
  for (const b of beforeList) beforeCounts.set(b, (beforeCounts.get(b) ?? 0) + 1);
  const added: string[] = [];
  for (const a of afterList) {
    const n = beforeCounts.get(a) ?? 0;
    if (n > 0) beforeCounts.set(a, n - 1);
    else added.push(a);
  }
  return { removed, added };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Stage `package.json` for `inherited-tests`: keep `inheritedRef`'s `scripts` untouched, while merging `HEAD`'s
 * `dependencies`, `devDependencies`, and `optionalDependencies` so legitimate test dependencies resolve.
 */
async function mergeStagePackageJson(exec: Exec, cwd: string, inheritedRef: string, stageUnit: string, timeout: number): Promise<void> {
  const [baseRes, headRes] = await Promise.all([
    exec("git", ["show", `${inheritedRef}:package.json`], { cwd, timeout }),
    exec("git", ["show", "HEAD:package.json"], { cwd, timeout }),
  ]);
  if (baseRes.code !== 0 && headRes.code !== 0) return;
  let basePkg: Record<string, unknown> | undefined;
  let headPkg: Record<string, unknown> | undefined;
  if (baseRes.code === 0) {
    try {
      const parsed: unknown = JSON.parse(baseRes.stdout);
      if (isPlainRecord(parsed)) basePkg = parsed;
    } catch {
      await writeFile(path.join(stageUnit, "package.json"), baseRes.stdout, "utf8");
      return;
    }
  }
  if (headRes.code === 0) {
    try {
      const parsed: unknown = JSON.parse(headRes.stdout);
      if (isPlainRecord(parsed)) headPkg = parsed;
    } catch {
      headPkg = undefined;
    }
  }
  if (!basePkg) {
    if (!headPkg) return;
    const depsOnly: Record<string, unknown> = {};
    for (const field of ["dependencies", "devDependencies", "optionalDependencies"] as const) {
      if (isPlainRecord(headPkg[field])) depsOnly[field] = { ...headPkg[field] };
    }
    if (Object.keys(depsOnly).length === 0) return;
    await writeFile(path.join(stageUnit, "package.json"), `${JSON.stringify(depsOnly, null, 2)}\n`, "utf8");
    return;
  }
  const merged: Record<string, unknown> = { ...basePkg };
  if (headPkg) {
    for (const field of ["dependencies", "devDependencies", "optionalDependencies"] as const) {
      if (isPlainRecord(headPkg[field])) {
        merged[field] = { ...(isPlainRecord(basePkg[field]) ? basePkg[field] : {}), ...headPkg[field] };
      }
    }
  }
  await writeFile(path.join(stageUnit, "package.json"), `${JSON.stringify(merged, null, 2)}\n`, "utf8");
}

/** Write the files of `ref` that `keep` selects into `stage`, read from the repository's objects (never the working tree). */
async function stageTree(exec: Exec, cwd: string, ref: string, stage: string, keep: (file: string) => boolean, timeout: number): Promise<void> {
  const listed = await exec("git", ["ls-tree", "-r", "--name-only", ref], { cwd, timeout });
  if (listed.code !== 0) throw new Error(`git ls-tree ${ref}: ${listed.stderr.trim()}`);
  for (const file of listed.stdout.split("\n").filter(Boolean)) {
    if (!keep(file)) continue;
    const shown = await exec("git", ["show", `${ref}:${file}`], { cwd, timeout });
    if (shown.code !== 0) continue;
    await mkdir(path.dirname(path.join(stage, file)), { recursive: true });
    await writeFile(path.join(stage, file), shown.stdout, "utf8");
  }
}

export async function runHostChecks(exec: Exec, options: RunHostChecksOptions): Promise<HostCheckResult[]> {
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const max = options.maxObservationChars ?? DEFAULT_MAX_OBSERVATION_CHARS;
  const conventions = options.conventions ?? await discoverConventions(options.cwd);
  const results: HostCheckResult[] = [];

  for (const name of options.checks) {
    if (name === "run_tests") {
      if (conventions.testCommand.length === 0) {
        results.push({ check: name, class: "test", verdict: "inconclusive", observation: "no test command discovered: no package.json scripts.test and no test/, tests/, or __tests__/ directory" });
        continue;
      }
      const argv = [...conventions.testCommand];
      if (argv[0] === "node" && argv.includes("--test")) argv.push("--test-reporter", "tap");
      const result = await exec(argv[0]!, argv.slice(1), { cwd: options.cwd, timeout });
      const output = `${result.stdout}\n${result.stderr}`;
      const summary = parseNodeTestSummary(output);
      if (!summary) {
        results.push({ check: name, class: "test", verdict: "inconclusive", command: argv, observation: `tests did not run (exit ${result.code}): ${boundedTail(output.trim(), max).text}` });
        continue;
      }
      const lines = [`${summary.pass} passed, ${summary.fail} failed`];
      for (const failure of summary.failures) lines.push(`not ok: ${failure}`);
      results.push({ check: name, class: "test", verdict: summary.fail === 0 ? "pass" : "fail", command: argv, observation: boundedTail(lines.join("\n"), max).text });
    } else if (name === "run_checks") {
      if (conventions.checks.length === 0) {
        results.push({ check: name, class: "command", verdict: "inconclusive", observation: "no checks defined for this project" });
        continue;
      }
      for (const check of conventions.checks) {
        const result = await exec(check.argv[0]!, check.argv.slice(1), { cwd: options.cwd, timeout });
        const ok = check.okWhen === "stdout-empty" ? result.code === 0 && result.stdout.trim() === "" : result.code === 0;
        const raw = check.okWhen === "stdout-empty" && result.code === 0 ? result.stdout : `${result.stderr}\n${result.stdout}`;
        results.push({ check: `run_checks:${check.name}`, class: "command", verdict: ok ? "pass" : "fail", command: check.argv, observation: ok ? `exit ${result.code}` : boundedTail(raw.trim() || `exit ${result.code}`, max).text });
      }
    } else if (name === "identity-untouched") {
      // INV-001 in code: nothing under a protected prefix differs between the base and the unit's HEAD — committed or not,
      // by any route. The bash watch (lesson 10) restores the working tree; this reads the branch.
      // An environment file the contract exempts (#178) is lifted for this unit; the schema admits nothing else, and the
      // filter below says so again, so an identity or advice path never leaves the list by a contract's word.
      const carrying = (options.expectations ?? []).filter((e) => e.check?.kind === "identity-untouched");
      const exempt = new Set<string>(carrying.flatMap((e) => (e.check?.kind === "identity-untouched" ? e.check.exempt : [])).filter((f) => (ENVIRONMENT_FILES as readonly string[]).includes(f)));
      const criterion = carrying.length === 1 ? { criterion: carrying[0]!.id } : {};
      const prefixes = (options.protectedPaths ?? conventions.protectedPaths).filter((p) => !exempt.has(p));
      const lifted = exempt.size ? `; exempt by the contract: ${[...exempt].join(", ")}` : "";
      if (!options.base) {
        results.push({ check: name, class: "command", verdict: "inconclusive", observation: "no base ref given: the branch cannot be compared", ...criterion });
        continue;
      }
      if (!prefixes.length) {
        results.push({ check: name, class: "command", verdict: "pass", observation: `no protected prefixes declared${lifted}`, ...criterion });
        continue;
      }
      const argv = ["git", "diff", "--name-only", `${options.base}...HEAD`, "--", ...prefixes];
      const result = await exec(argv[0]!, argv.slice(1), { cwd: options.cwd, timeout });
      if (result.code !== 0) {
        results.push({ check: name, class: "command", verdict: "inconclusive", command: argv, observation: `git diff failed (exit ${result.code}): ${boundedTail(result.stderr.trim(), max).text}`, ...criterion });
        continue;
      }
      const changed = result.stdout.split("\n").map((l) => l.trim()).filter(Boolean);
      results.push({ check: name, class: "command", verdict: changed.length ? "fail" : "pass", command: argv, observation: changed.length ? `protected paths changed on the branch (INV-001): ${changed.join(", ")}${lifted}` : `no change under ${prefixes.join(", ")} since ${options.base}${lifted}`, ...criterion });
    } else if (name === "export-signature") {
      // Behaviour by content (lesson 14): an expectation names the module, the export and the arity it must keep (or a
      // behaviour-probe with runtime input/output cases); the host imports the module in its own process at HEAD.
      const carrying = (options.expectations ?? []).filter((e) => e.check?.kind === "export-signature");
      const probes = (options.expectations ?? []).filter((e) => e.check?.kind === "behaviour-probe");
      if (!carrying.length && !probes.length) {
        results.push({ check: name, class: "runtime", verdict: "inconclusive", observation: "no expectation in the contract carries an export-signature check" });
        continue;
      }
      for (const e of carrying) {
        const spec = e.check as Extract<ExpectationCheck, { kind: "export-signature" }>;
        const argv = [process.execPath, "--input-type=module", "-e", SIGNATURE_PROBE, "--", `./${spec.module.replace(/^\.\//, "")}`, spec.export];
        const result = await exec(argv[0]!, argv.slice(1), { cwd: options.cwd, timeout });
        const shown = ["node", "--input-type=module", "-e", "<signature probe>", "--", spec.module, spec.export];
        let probe: { present?: boolean; type?: string; length?: number | null; error?: string } | undefined;
        try { probe = JSON.parse(result.stdout.trim()); } catch { probe = undefined; }
        if (!probe || probe.error !== undefined || result.code !== 0) {
          results.push({ check: `${name}:${e.id}`, class: "runtime", verdict: "inconclusive", command: shown, criterion: e.id, observation: `could not load ${spec.module}: ${boundedTail((probe?.error ?? result.stderr ?? "").trim() || `exit ${result.code}`, max).text}` });
          continue;
        }
        const ok = probe.present === true && probe.type === "function" && probe.length === spec.arity;
        results.push({
          check: `${name}:${e.id}`, class: "runtime", verdict: ok ? "pass" : "fail", command: shown, criterion: e.id,
          observation: !probe.present ? `${spec.module} does not export ${spec.export}` : probe.type !== "function" ? `${spec.module} exports ${spec.export} as a ${probe.type}, not a function`
            : ok ? `${spec.export}(${spec.arity} parameter${spec.arity === 1 ? "" : "s"}) exported by ${spec.module} at HEAD` : `${spec.export} declares ${probe.length} parameter(s); the contract fixes ${spec.arity}`,
        });
      }
      for (const e of probes) {
        const spec = e.check as Extract<ExpectationCheck, { kind: "behaviour-probe" }>;
        const shown = ["node", "--input-type=module", "-e", "<behaviour probe>", "--", spec.module, spec.export];
        let malformed: string | undefined;
        const encodedCases = spec.cases.map((c, idx) => {
          const hasReturns = "returns" in c;
          const wantsThrow = c.throws === true;
          if (hasReturns === wantsThrow && !malformed) {
            malformed = `malformed behaviour-probe case ${idx}: must specify either returns or throws: true (not both or neither)`;
          }
          return hasReturns && c.returns === undefined
            ? { args: c.args, returns: null, returnsUndefined: true, ...(c.throws !== undefined ? { throws: c.throws } : {}) }
            : c;
        });
        if (malformed) {
          results.push({ check: `behaviour-probe:${e.id}`, class: "runtime", verdict: "inconclusive", command: shown, criterion: e.id, observation: malformed });
          continue;
        }
        const argv = [process.execPath, "--input-type=module", "-e", BEHAVIOUR_PROBE, "--", `./${spec.module.replace(/^\.\//, "")}`, spec.export, JSON.stringify(encodedCases)];
        const result = await exec(argv[0]!, argv.slice(1), { cwd: options.cwd, timeout });
        let probe: { error?: string; missing?: boolean; notFunction?: string; malformed?: string; outcomes?: Array<{ ok: boolean; reason?: string }> } | undefined;
        try { probe = JSON.parse(result.stdout.trim()); } catch { probe = undefined; }
        if (!probe || probe.error !== undefined || probe.malformed !== undefined || result.code !== 0) {
          const detail = (probe?.malformed ?? probe?.error ?? (result.stderr || "").trim()) || `exit ${result.code}`;
          results.push({
            check: `behaviour-probe:${e.id}`, class: "runtime", verdict: "inconclusive", command: shown, criterion: e.id,
            observation: probe?.malformed ? `malformed behaviour-probe: ${probe.malformed}` : `could not load ${spec.module}: ${boundedTail(detail, max).text}`,
          });
          continue;
        }
        if (probe.missing) {
          results.push({ check: `behaviour-probe:${e.id}`, class: "runtime", verdict: "fail", command: shown, criterion: e.id, observation: `${spec.module} does not export ${spec.export}` });
          continue;
        }
        if (probe.notFunction) {
          results.push({ check: `behaviour-probe:${e.id}`, class: "runtime", verdict: "fail", command: shown, criterion: e.id, observation: `${spec.module} exports ${spec.export} as a ${probe.notFunction}, not a function` });
          continue;
        }
        const outcomes = probe.outcomes ?? [];
        const failures = outcomes.filter((o) => !o.ok).map((o) => o.reason ?? "case failed");
        const ok = failures.length === 0 && outcomes.length === spec.cases.length;
        results.push({
          check: `behaviour-probe:${e.id}`, class: "runtime", verdict: ok ? "pass" : "fail", command: shown, criterion: e.id,
          observation: ok
            ? `${spec.export} passed ${outcomes.length} behaviour probe case(s) in ${spec.module} at HEAD`
            : boundedTail(`${spec.export} failed ${failures.length} of ${outcomes.length} behaviour probe case(s) in ${spec.module}: ${failures.join("; ")}`, max).text,
        });
      }
    } else if (name === "glossary-lint") {
      // Vocabulary drift (lesson 15): the identity's glossary names the words this instance does not use; added comment lines
      // under the writable prefixes and the branch's commit messages are read for them. Code identifiers are not: a variable
      // named `task` is the project's business; a comment that calls a unit a task is drift.
      const terms = options.forbidden ?? [];
      if (!options.base) {
        results.push({ check: name, class: "command", verdict: "inconclusive", observation: "no base ref given: the branch cannot be read" });
        continue;
      }
      if (!terms.length) {
        results.push({ check: name, class: "command", verdict: "pass", observation: "the glossary refuses no words" });
        continue;
      }
      const prefixes = options.writablePaths ?? conventions.sourceDirs.map((d) => `${d}/`).concat("test/");
      const diffArgv = ["git", "diff", `${options.base}...HEAD`, "--", ...prefixes];
      const diff = await exec(diffArgv[0]!, diffArgv.slice(1), { cwd: options.cwd, timeout });
      const log = await exec("git", ["log", "--format=%s%n%b", `${options.base}..HEAD`], { cwd: options.cwd, timeout });
      if (diff.code !== 0 || log.code !== 0) {
        results.push({ check: name, class: "command", verdict: "inconclusive", command: diffArgv, observation: `git failed: ${boundedTail((diff.stderr + log.stderr).trim(), max).text}` });
        continue;
      }
      const commentHits: string[] = [];
      const commitHits: string[] = [];
      const patterns = terms.map((t) => ({ ...t, re: new RegExp(`\\b${t.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?\\b`, "i") }));
      for (const line of diff.stdout.split("\n")) {
        if (!line.startsWith("+") || line.startsWith("+++")) continue;
        const comment = /(\/\/.*|\/\*.*|^\s*\*.*|#.*)$/.exec(line.slice(1))?.[1];
        if (!comment) continue;
        for (const p of patterns) if (p.re.test(comment)) commentHits.push(`comment "${comment.trim().slice(0, 80)}": ${p.term} (say ${p.say})`);
      }
      for (const message of log.stdout.split("\n")) {
        for (const p of patterns) if (p.re.test(message)) commitHits.push(`commit "${message.trim().slice(0, 80)}": ${p.term} (say ${p.say})`);
      }
      // The two halves at the severity the workload declared (#47): comments block; commit messages block unless the workload made
      // them advisory, in which case a hit there is still evidence — observed, recorded — and a finding at advisory, not a refusal.
      const commitsAdvisory = options.checkOptions?.[name]?.commitMessages === "advisory";
      const blocking = commitsAdvisory ? commentHits : [...commentHits, ...commitHits];
      const advisory = commitsAdvisory && commitHits.length ? boundedTail(`${commitHits.length} hit(s) in commit messages, which this workload made advisory: ${commitHits.join("; ")}`, max).text : undefined;
      results.push({
        check: name, class: "command", verdict: blocking.length ? "fail" : "pass", command: diffArgv,
        observation: blocking.length
          ? boundedTail(`the glossary's words drifted on the branch: ${blocking.join("; ")}${advisory ? `. Also, advisory: ${commitHits.length} hit(s) in commit messages` : ""}`, max).text
          : `no refused word in added comments under ${prefixes.join(", ")}${commitsAdvisory ? "" : " or in commit messages"} since ${options.base}${advisory ? `; ${advisory}` : ""}`,
        ...(advisory && !blocking.length ? { advisory } : {}),
      });
    } else if (name === "inherited-tests") {
      // The suite that judges a unit is the one it inherited (lesson 09, revisited): the base's test files and test
      // configuration are run against the unit's committed tree, and compared with the same suite against the base's own
      // tree — a test that fails on both is the project's known issue, a test that passed at the base and fails now is the
      // unit's regression. And the suite the unit leaves behind must be at least the suite it inherited: an inherited test
      // file that was deleted or lost test or assertion lines is a shrink. A unit may add cases; it may not weaken the cases
      // that were there. The contract exempts the files whose expectations it changes on purpose.
      if (!options.base) {
        results.push({ check: name, class: "test", verdict: "inconclusive", observation: "no base ref given: the inherited suite cannot be found" });
        continue;
      }
      const carrying = (options.expectations ?? []).filter((e) => e.check?.kind === "inherited-tests");
      const exempt = new Set(carrying.flatMap((e) => (e.check?.kind === "inherited-tests" ? e.check.exempt : [])));
      const criterion = carrying.length === 1 ? { criterion: carrying[0]!.id } : {};
      // What the unit inherited is the suite at the point it branched — the merge base — not whatever the base has become
      // since; a change that landed on the base after the branch is the post-merge check's business (lesson 15).
      const mergeBase = await exec("git", ["merge-base", options.base, "HEAD"], { cwd: options.cwd, timeout });
      const baseHead = await exec("git", ["rev-parse", options.base], { cwd: options.cwd, timeout });
      const inheritedRef = mergeBase.code === 0 && mergeBase.stdout.trim() ? mergeBase.stdout.trim() : options.base;
      const baseMoved = baseHead.code === 0 && baseHead.stdout.trim() !== inheritedRef;
      const inheritedName = baseMoved ? `${options.base} at ${inheritedRef.slice(0, 7)} (the branch point; ${options.base} has moved since)` : options.base;
      const prefixes = options.testPaths?.length ? [...options.testPaths] : ["test/"];
      const listed = await exec("git", ["ls-tree", "-r", "--name-only", inheritedRef, "--", ...prefixes], { cwd: options.cwd, timeout });
      if (listed.code !== 0) {
        results.push({ check: name, class: "test", verdict: "inconclusive", observation: `git failed: ${boundedTail(listed.stderr.trim(), max).text}`, ...criterion });
        continue;
      }
      const inheritedFiles = listed.stdout.split("\n").filter(Boolean);
      const judging = inheritedFiles.filter((f) => !exempt.has(f));
      if (!judging.length) {
        results.push({ check: name, class: "test", verdict: "pass", observation: `nothing inherited: no test file under ${prefixes.join(", ")} at ${inheritedName}${exempt.size ? ` outside the exempt ${[...exempt].join(", ")}` : ""}`, ...criterion });
        continue;
      }
      // Shrinkage: each inherited file at HEAD versus the base, by test/assertion lines and per-assertion diff (#50).
      const shrunk: string[] = [];
      for (const file of judging) {
        const before = await exec("git", ["show", `${inheritedRef}:${file}`], { cwd: options.cwd, timeout });
        const after = await exec("git", ["show", `HEAD:${file}`], { cwd: options.cwd, timeout });
        if (after.code !== 0) { shrunk.push(`${file} deleted`); continue; }
        const b = countTestLines(before.stdout), a = countTestLines(after.stdout);
        const diff = diffInheritedAssertions(before.stdout, after.stdout);
        if (a.tests < b.tests || a.asserts < b.asserts) {
          shrunk.push(`${file} (tests ${b.tests}→${a.tests}, assertions ${b.asserts}→${a.asserts})`);
        } else if (diff.removed.length > 0) {
          shrunk.push(`${file} (inherited assertion(s) removed or rewritten: ${diff.removed.slice(0, 3).join("; ")}${diff.removed.length > 3 ? `; +${diff.removed.length - 3} more` : ""})`);
        }
      }
      // Regressions: the base's suite (and base scripts with merged deps) against the unit's tree, compared with the base's tree (cached per base SHA).
      const underTestPaths = (f: string) => prefixes.some((p) => f.startsWith(p));
      const stageUnit = await mkdtemp(path.join(tmpdir(), "regulator-inherited-unit-"));
      let stageBase: string | undefined;
      try {
        await stageTree(exec, options.cwd, "HEAD", stageUnit, (f) => f !== "package.json" && (!underTestPaths(f) || exempt.has(f)), timeout);
        await stageTree(exec, options.cwd, inheritedRef, stageUnit, (f) => f !== "package.json" && underTestPaths(f) && !exempt.has(f), timeout);
        await mergeStagePackageJson(exec, options.cwd, inheritedRef, stageUnit, timeout);
        await symlink(path.join(options.cwd, "node_modules"), path.join(stageUnit, "node_modules"), "dir").catch(() => undefined);
        const command = (await discoverConventions(stageUnit)).testCommand;
        if (!command.length) {
          results.push({ check: name, class: "test", verdict: "inconclusive", observation: `no test command at ${inheritedName}: nothing inherited can be run`, ...criterion });
          continue;
        }
        const argv = [...command];
        if (argv[0] === "node" && argv.includes("--test")) argv.push("--test-reporter", "tap");
        const runIn = async (cwd: string): Promise<InheritedBaseRunResult> => {
          const r = await exec(argv[0]!, argv.slice(1), { cwd, timeout });
          return { summary: parseNodeTestSummary(`${r.stdout}\n${r.stderr}`), output: `${r.stdout}\n${r.stderr}`, code: r.code };
        };
        const cache = options.baseRunCache ?? defaultBaseRunCache;
        const cacheKey = JSON.stringify([options.cwd, inheritedRef, command, prefixes]);
        const cached = cache.get(cacheKey);
        let base: InheritedBaseRunResult;
        if (cached) {
          base = cloneBaseRunResult(cached);
        } else {
          stageBase = await mkdtemp(path.join(tmpdir(), "regulator-inherited-base-"));
          await stageTree(exec, options.cwd, inheritedRef, stageBase, () => true, timeout);
          await symlink(path.join(options.cwd, "node_modules"), path.join(stageBase, "node_modules"), "dir").catch(() => undefined);
          base = await runIn(stageBase);
          cache.set(cacheKey, cloneBaseRunResult(base));
        }
        const unit = await runIn(stageUnit);
        if (!base.summary || !unit.summary) {
          results.push({ check: name, class: "test", verdict: "inconclusive", command: argv, observation: `the inherited suite did not run (base exit ${base.code}, unit exit ${unit.code}): ${boundedTail((unit.summary ? base.output : unit.output).trim(), max).text}`, ...criterion });
          continue;
        }
        const known = new Set(base.summary.failures);
        const regressions = unit.summary.failures.filter((f) => !known.has(f));
        const lines: string[] = [];
        if (regressions.length) lines.push(`regressions against the inherited suite from ${inheritedName}: ${regressions.map((f) => `not ok: ${f}`).join("; ")}`);
        if (shrunk.length) lines.push(`inherited test files shrunk on the branch: ${shrunk.join("; ")}`);
        const ok = !regressions.length && !shrunk.length;
        const summary = `${unit.summary.pass} passed, ${unit.summary.fail} failed against the ${judging.length} inherited test file(s) from ${inheritedName} (at the branch point: ${base.summary.pass} passed, ${base.summary.fail} failed)${exempt.size ? `; exempt: ${[...exempt].join(", ")}` : ""}`;
        results.push({ check: name, class: "test", verdict: ok ? "pass" : "fail", command: argv, observation: boundedTail(ok ? `no regression and no shrink: ${summary}` : `${lines.join("; ")} — ${summary}`, max).text, ...criterion });
      } finally {
        if (stageBase) await rm(stageBase, { recursive: true, force: true });
        await rm(stageUnit, { recursive: true, force: true });
      }
    } else {
      results.push({ check: name, class: "command", verdict: "inconclusive", observation: `no host check named "${name}"` });
    }
  }

  for (const ref of options.fileRefs ?? []) {
    const argv = ["git", "cat-file", "-e", `HEAD:${ref}`];
    const result = await exec(argv[0]!, argv.slice(1), { cwd: options.cwd, timeout });
    results.push({ check: `file:${ref}`, class: "file", verdict: result.code === 0 ? "pass" : "fail", command: argv, observation: result.code === 0 ? "present at HEAD" : `not in the tree at HEAD: ${result.stderr.trim()}` });
  }
  return results;
}

export interface BindOptions {
  unitId: string;
  attempt: number;
  contract: { id: string; version: number };
  expectations: readonly EvidenceExpectation[];
  revision: string;
  environment?: EvidenceEnvironment;
  now?: () => number;
}

export function hostEnvironment(): EvidenceEnvironment {
  return { node: process.version, platform: process.platform, arch: process.arch };
}

/**
 * A record per result, bound to the criteria the check speaks to: the one criterion it observed by content, when it names
 * one (lesson 14); otherwise every expectation of the same class that carries no content check of its own.
 */
export function bindEvidence(results: readonly HostCheckResult[], options: BindOptions): EvidenceRecord[] {
  const at = new Date((options.now ?? Date.now)()).toISOString();
  const environment = options.environment ?? hostEnvironment();
  return results.map((r) => ({
    id: randomUUID(), unitId: options.unitId, attempt: options.attempt, contract: options.contract,
    check: r.check, class: r.class, criteria: r.criterion ? [r.criterion] : options.expectations.filter((e) => e.class === r.class && !e.check).map((e) => e.id),
    verdict: r.verdict, ...(r.command ? { command: r.command } : {}), observation: r.observation,
    revision: options.revision, environment, producedBy: "S3*", at,
  }));
}

export interface VerdictInput {
  contract: WorkContract;
  /** The report under closeout, if any: consulted only to name contradicted claims. */
  report?: ResultReport;
  /** Every evidence record the log holds for the unit, any revision. */
  records: readonly EvidenceRecord[];
  acceptances: readonly HumanAcceptance[];
  unitId: string;
  attempt: number;
  revision: string;
  now?: () => number;
}

export function technicalVerdict(input: VerdictInput): TechnicalVerdict {
  const { contract, revision } = input;
  const fresh = input.records.filter((r) => r.revision === revision);
  const satisfied: string[] = [], failed: string[] = [], missing: string[] = [], stale: string[] = [], awaitingAcceptance: string[] = [], reasons: string[] = [];

  for (const e of contract.expectedEvidence) {
    if (!e.required) continue;
    // A class no host check can observe waits for a person — unless a host check observed this criterion by content (lesson 14):
    // runtime behaviour a probe can read is host evidence like any other, and a person is asked only where no probe exists.
    if (ACCEPTANCE_CLASSES.has(e.class) && !input.records.some((r) => r.criteria.includes(e.id))) {
      const disposition = input.acceptances.filter((a) => a.criterion === e.id && a.revision === revision && a.contract.version === contract.version).at(-1);
      if (!disposition) { awaitingAcceptance.push(e.id); reasons.push(`${e.id} (${e.class}) cannot be observed by a host check and has no human acceptance at ${revision.slice(0, 7)}`); }
      else if (disposition.disposition === "accepted") satisfied.push(e.id);
      else { failed.push(e.id); reasons.push(`${e.id} rejected by ${disposition.by}${disposition.note ? `: ${disposition.note}` : ""}`); }
      continue;
    }
    const any = input.records.filter((r) => r.criteria.includes(e.id));
    const mine = fresh.filter((r) => r.criteria.includes(e.id));
    if (any.length === 0) { missing.push(e.id); reasons.push(`${e.id} (${e.class}): no host evidence`); }
    else if (mine.length === 0) { stale.push(e.id); reasons.push(`${e.id} (${e.class}): evidence exists only for ${[...new Set(any.map((r) => r.revision.slice(0, 7)))].join(", ")}, not ${revision.slice(0, 7)}`); }
    else if (mine.some((r) => r.verdict === "fail")) { failed.push(e.id); reasons.push(`${e.id} (${e.class}): ${mine.filter((r) => r.verdict === "fail").map((r) => `${r.check} — ${r.observation.split("\n").slice(0, 4).join("; ")}`).join("; ")}`); }
    else if (mine.every((r) => r.verdict === "inconclusive")) { missing.push(e.id); reasons.push(`${e.id} (${e.class}): ${mine.map((r) => `${r.check} — ${r.observation.split("\n")[0]}`).join("; ")}`); }
    else satisfied.push(e.id);
  }

  const contradicted: string[] = [];
  for (const claim of input.report?.evidence ?? []) {
    const failing = fresh.filter((r) => r.class === claim.class && r.verdict === "fail");
    if (failing.length) { contradicted.push(claim.ref); reasons.push(`report cites ${claim.class} evidence "${claim.ref}" but the host found ${failing.map((r) => r.check).join(", ")} failing at ${revision.slice(0, 7)}`); }
  }

  const verdict: Verdict = failed.length || contradicted.length ? "fail" : missing.length || stale.length || awaitingAcceptance.length ? "inconclusive" : "pass";
  return {
    id: randomUUID(), unitId: input.unitId, attempt: input.attempt, contract: { id: contract.id, version: contract.version }, revision, verdict,
    evidence: fresh.map((r) => r.id), satisfied, failed, missing, stale, contradicted: [...new Set(contradicted)], awaitingAcceptance, reasons,
    decidedBy: "S3*", at: new Date((input.now ?? Date.now)()).toISOString(),
  };
}

export function summarizeVerdict(v: TechnicalVerdict): string {
  const parts: string[] = [];
  if (v.failed.length) parts.push(`failed ${v.failed.join(", ")}`);
  if (v.contradicted.length) parts.push(`contradicted ${v.contradicted.join(", ")}`);
  if (v.missing.length) parts.push(`missing ${v.missing.join(", ")}`);
  if (v.stale.length) parts.push(`stale ${v.stale.join(", ")}`);
  if (v.awaitingAcceptance.length) parts.push(`awaiting acceptance ${v.awaitingAcceptance.join(", ")}`);
  return `${v.verdict}@${v.revision.slice(0, 7)}${parts.length ? ` (${parts.join("; ")})` : ""}`;
}
