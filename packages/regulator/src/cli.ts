#!/usr/bin/env node
/**
 * `regulator` — the control plane's CLI. The usage table below is the source of the CLI reference in `docs/`.
 *
 * Instance
 *   regulator init [<dir>] [--writable a/,b/] [--protected x/] [--tests t/] [--by <who>]   install the definition into an existing repository:
 *                                                         identity and advice seeded and committed, .regulator/ ignored, canaries recorded, the instance manifest written
 *   regulator doctor [--json] [--today <date>]   the operating check: runtime, git, the Pi pin, the definition, review dates, the instance; exit 1 on a problem
 *   regulator upgrade [--by <who>] [--check] [--definition <dir>]   carry the instance to the installed definition: seed what is absent (never a file that exists),
 *                                                         add the ignore line, print the migration note of every version crossed, record the committed report the
 *                                                         target revision was checked against, rewrite the manifest and commit on the base branch; --check prints the plan
 *   regulator status [--definition <dir>] [--instance <dir>] [--json]   a read-only projection of the definition and the instance (what the control room renders)
 *   regulator misses [--unit <id>] [--instance <dir>] [--definition <dir>] [--json]   read-only seam ledger: what crossed each handoff seam beside its handoffMisses counts
 *   regulator check [--today <date>]   validate the registry and the rest of the definition; exit 1 on a problem or an overdue review date
 *   regulator docs [--write | --check]   render REGULATORS.md, BOUNDARY.md and VIABILITY.md from the registry records, and the
 *                                        pathology catalog's tables from registry/pathologies.json
 *   regulator watch [--once] [--interval <ms>] [--workload <name>] [--intelligence <file>] [--exec <cmd> [args…]]   the outbox watcher: run the declared sensors
 *                                                         (policies/intelligence.json; those of the instance's workload, or --workload's) on their schedule or glob and route what fires;
 *                                                         raise an advisory when a held signal expires; deliver, remind, forward each new outbox line to the channel command after --exec
 *   regulator fixture <dest> [--oscillation | --injection | --poisoned-memory | --finance | --portfolio | --service]   copy a fixture into its own git repo (identity and advice seeded, canaries recorded, a memory seed recorded into the store)
 *
 * Units
 *   regulator unit drive <contract.json> [--policy <file>] [--recovery <file>] [--routing <file>] [--definition <dir>]   the autoloop: run, route, and run again while the policy says so
 *   regulator unit dispatch <contract.json> [--policy <file>] [--routing <file>] [--host <package>] [--definition <dir>] [--quiet]   run one unit through the S3 loop with a live host session
 *   regulator unit start <id> [--type <unitType>] [--workload <name>] [--ttl <min>] [--host <package>] [--definition <dir>]   lease + worktree + branch by hand (run in the base checkout); prints the host's session command
 *   regulator unit finish <id>                 reintegrate a unit started by hand, or surface the conflict
 *   regulator unit status                      leases and their liveness
 *   regulator unit show <id>                   the unit record, attempts, decisions, report and obligations
 *   regulator unit route <id> [--definition <dir>]   route one blocked unit under the recovery policy and print the decision
 *   regulator unit close <id> [--definition <dir>]   re-audit a blocked unit without an attempt and close it if the verdict is pass
 *   regulator unit accept <id> <criterion> --by <who> [--reject] [--note <text>]   a human disposition of a criterion no check can observe
 *   regulator unit evidence <id>               replay the unit's audit log: evidence, verdicts, acceptances
 *   regulator contract check <file>            validate a work contract against the schema and the workload
 *
 * Obligations
 *   regulator obligations [--all]              what is owed and to whom; --all includes closed ones
 *   regulator obligation show <id>             one obligation with its history (id or unique prefix)
 *   regulator obligation ack <id> --by <who> [--note <text>]   acknowledge without resolving
 *   regulator obligation resolve <id> --by <who> --disposition <d> --rationale <text>   close it: no-action, accepted-risk, rework, replan, fixed, verified, rejected, research-requested, audit-requested, policy-clarification-requested
 *   regulator obligation escalate <id> --by <who> --to <consumer> --rationale <text>   hand it to another consumer; the successor inherits the veto
 *   regulator answer <obligation> --by <who> --answer <text> [--amend <json>]   answer a question a unit asked: recorded as the person's disposition; the next attempt carries it. --amend, on a consent given with a yes, is the arguments the call runs with in place of the unit's (#60)
 *   regulator remind                           deliver again every obligation owed to a person that has waited longer than the policy's reminder interval
 *   regulator signals route                    route every unrouted message under the routing policy (for sessions run by hand)
 *
 * Identity, advice and memory
 *   regulator identity accept <obligation> --by <who> --file <IDENTITY|INVARIANTS|GLOSSARY|BOUNDARIES>.md --from <path> --rationale <text>
 *                                                         the S5 decision: write the proposed file into regulator/identity/ under S5 authority,
 *                                                         commit it on the base branch citing the obligation, and resolve the obligation as accepted
 *   regulator identity reject <obligation> --by <who> --rationale <text>   decline a proposal owed to S5
 *   regulator identity promote <IDENTITY|INVARIANTS|GLOSSARY|BOUNDARIES>.md --by <who> --rationale <text> [--definition <dir>]
 *                                                         the release path: copy the instance's accepted identity file into the definition's seed (the manifest's, or --definition) and commit it there
 *   regulator advice accept <obligation> --by <who> [--file <profile>.md] --from <path> --rationale <text> [--definition <dir>]
 *                                                         the advice decision: write the proposed file into regulator/advice/ under S5 authority, commit it on the base
 *                                                         branch citing the obligation, and resolve the obligation as accepted. A `harness-edit` names its target in its
 *                                                         typed payload, which the host first checks against the stores (its diagnosis references resolve, its prediction
 *                                                         carries the block); --file, if given, must agree, the disposition cites the prediction's id and its live horizon
 *                                                         is open from the decision. A plain proposal names its target in its subject (`advice/<profile>.md`), and --file
 *                                                         must be that file, for a profile the definition declares. The probe rule (#200): a `harness-edit` is refused, and the
 *                                                         refusal appended to the regulatory log, until every probe horizon of its prediction has resolved confirmed or
 *                                                         inconclusive from a committed, interpreted report under the definition's evals/reports/; a prediction with no probe
 *                                                         horizon, or one resolved disconfirmed, is refused. The file accepted must be the file the probe ran
 *   regulator advice reject <obligation> --by <who> --rationale <text>   decline an advice proposal owed to S5
 *   regulator advice promote <profile>.md --by <who> --rationale <text> [--definition <dir>]
 *                                                         the release path for advice: copy the instance's accepted advice file into the definition's seed and commit it there
 *   regulator memory [--all]                   operational memory: current facts; --all includes expired and retracted
 *   regulator memory retract <id> --by <who> --reason <text>   retract a fact; the retraction is appended, nothing is deleted
 *
 * Evidence
 *   regulator effects                          the effect journal: every side-effecting tool call, its outcome and its reconciliation
 *   regulator spans [--json]                   the instance's records as OpenTelemetry GenAI spans, redacted (NDJSON with --json)
 *   regulator eval <suite.json> [--behaviour <reference|drifter|sloppy|self-certifier|manager|careless>] [--arm <name>]... [--reps <n>] [--out <file>] [--policy <file>] [--writable a/,b/] [--protected x/] [--accept-fallback]
 *                                 [--interpretation <file>] [--by <who>] [--keep] [--host <package>]   run a suite: scripted units headlessly, or live units through the host's dispatcher
 *   regulator eval <suite.json> --probe <baseline report> --advice <profile>=<file> [--obligation <id> [--instance <dir>] | --arm <name> [--probe-arm <name>]] [options as above]
 *                                 probe an advice edit: rerun one arm of a committed report under the same suite file (refused when it hashes differently) beside the same arm with the advice file replaced;
 *                                 with --obligation, the harness-edit's prediction names the arms and the report binds its probe horizon
 *   regulator review [--due] [--within <days>]   the registry's review dates; --due lists what is overdue or due within the window
 *
 * Every `--by` that dispositions something is checked against the interaction policy's people: a name not listed may
 * disposition nothing, and what a listed person may do (severity, accepted-risk, S5) is declared there; `unit accept` is
 * checked at blocking. `init` and `eval` record `--by` as provenance without the check. The name itself is asserted, not
 * authenticated.
 * `regulator check` and `regulator docs` (the definition check and the generated registry documents) are implemented in
 * `registry-cli.ts` and reached through this entry point.
 */
import { hostname, userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { summarizeVerdict, discoverConventions, runHostChecks } from "@metacoding.io/regulator-checks";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { AuditLog, EffectJournal, ExecutionStore, IDENTITY_FILES, MemoryStore, ObligationLedger, probeRule, resolvePredictions as resolveProbes, adviceContextBudget, adviceFileName, adviceMaxChars, adviceProfileNamed, authorizeWrite, checkDispositionAuthority, checkHarnessEdit, dispositionForAnswer, formatSummary, loadRegistry, profileOfAdviceFile, readAdviceSet, readIdentity, readPredictions, readSignals, routeMessages, summarizeLedger } from "@metacoding.io/regulator-core";
import { ConsumerSchema, DispositionSchema, UNINTERPRETED_BY, UNINTERPRETED_MARKER, assertValid, describeToolchain, isEvalReport, isUninterpreted, isBuiltInMetric, isCommandRunner, isHarnessEdit, metricNames, runnerOf, type Disposition, type HarnessEdit, type ObligationState, type Severity, type WorkContract, type WorkloadDefinition } from "@metacoding.io/regulator-protocol";
import { deliverPending, remindDue, watchOutbox } from "./deliver.js";
import { doctor, initInstance, readManifest, upgradeInstance } from "./instance.js";
import { readSeamLedger, readStatus, renderSeamLedgerText, renderStatusText, unitWhy } from "./status.js";
import { INTERACTION_POLICY_PATH, loadInteractionPolicy } from "./interaction-policy.js";
import { INTELLIGENCE_POLICY_PATH, loadIntelligencePolicy, loadIntelligencePolicyIfPresent } from "./intelligence-policy.js";
import { REPORTS_DIR, ablationCoverage, loadSuite, runProbe, runSuite, unavailablePrimaries } from "./evals.js";
import { committedReports, reportFingerprint } from "./predictions.js";
import { loadHost } from "./host.js";
import { isBehaviour, scriptedDispatchers } from "./evals-scripted.js";
import { isPortfolioBehaviour, portfolioDispatchers } from "./portfolio-scripted.js";
import { isServiceBehaviour, serviceDispatchers } from "./service-scripted.js";
import { blockedDetail, closeUnit, driveUnit, routeUnit, runUnit, type Dispatcher } from "./controller.js";
import { loadContract } from "./contract-file.js";
import { realExec } from "./exec.js";
import { ADVICE_RELATIVE_DIR, HARNESS_OWNED_INSTANCE_DIRS, IDENTITY_RELATIVE_DIR, finishUnit, initFixture, startUnit, unitStatus } from "./unit.js";
import { loadProfilesSync } from "./profiles.js";
import { currentBranch, headRevision, isClean } from "./worktree.js";
import { POLICY_PATH, loadPolicy } from "./policy.js";
import { RECOVERY_POLICY_PATH, loadRecoveryPolicy } from "./recovery-policy.js";
import { ROUTING_POLICY_PATH, loadRoutingPolicy } from "./routing-policy.js";
import { loadWorkload, loadWorkloadFor, unitTypeOf, workloadPath } from "./workload.js";
import { applicableSensors } from "./sensors.js";

const labRoot = fileURLToPath(new URL("../", import.meta.url));
const [command, sub, ...rest] = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const usage = () => {
  console.error("usage: regulator status [--definition <dir>] [--instance <dir>] [--json] | misses [--unit <id>] [--instance <dir>] [--definition <dir>] [--json] | fixture <dest> [--oscillation | --injection | --poisoned-memory | --finance | --portfolio | --service] | unit start <id> [--type <unitType>] [--workload <name>] [--ttl <minutes>] [--host <package>] [--definition <dir>] | unit finish <id> | unit status | contract check <file> | unit dispatch <contract.json> [--policy <file>] [--routing <file>] [--host <package>] [--definition <dir>] [--quiet] | unit drive <contract.json> [--policy <file>] [--recovery <file>] [--routing <file>] [--definition <dir>] | unit route <id> [--definition <dir>] | unit show <id> | unit close <id> [--definition <dir>] | unit accept <id> <criterion> --by <who> [--reject] [--note <text>] | unit evidence <id> | effects | obligations [--all] | obligation show <id> | obligation ack <id> --by <who> [--note <text>] | obligation resolve <id> --by <who> --disposition <d> --rationale <text> | obligation escalate <id> --by <who> --to <consumer> --rationale <text> | signals route | memory [--all] | memory retract <id> --by <who> --reason <text> | identity accept <obligation> --by <who> --file <name>.md --from <path> --rationale <text> | identity reject <obligation> --by <who> --rationale <text> | answer <obligation> --by <who> --answer <text> [--amend <json>] | remind | init [<dir>] [--writable a/,b/] [--protected x/] [--tests t/] [--by <who>] | doctor [--json] [--today <date>] | upgrade [--by <who>] [--check] [--definition <dir>] | watch [--once] [--interval <ms>] [--workload <name>] [--intelligence <file>] [--exec <cmd>...] | identity promote <file>.md --by <who> --rationale <text> [--definition <dir>] | eval <suite.json> [--behaviour <name>] [--arm <name>] [--reps <n>] [--out <file>] [--interpretation <file>] [--by <who>] [--keep] [--host <package>] [--policy <file>] [--writable a/,b/] [--protected x/] [--accept-fallback] | spans [--json] | review [--due] [--within <days>] | check [--today <date>] | docs [--write | --check] | eval <suite.json> --probe <report.json> --advice <profile>=<file> [--obligation <id> [--instance <dir>] | --arm <name> [--probe-arm <name>]] | advice accept <obligation> --by <who> [--file <profile>.md] --from <path> --rationale <text> [--definition <dir>] | advice reject <obligation> --by <who> --rationale <text> | advice promote <profile>.md --by <who> --rationale <text> [--definition <dir>]");
  process.exit(2);
};
const resolveDefRoot = async (): Promise<string> => {
  const explicit = flag("definition");
  if (explicit) return path.resolve(explicit);
  const fromManifest = (await readManifest(process.cwd()).catch(() => undefined))?.definition.root;
  return fromManifest && existsSync(fromManifest) ? fromManifest : labRoot;
};
const workloadFor = (name: string, defRoot: string) =>
  loadWorkloadFor(name, existsSync(workloadPath(name, defRoot)) ? defRoot : labRoot);
const policyFile = (flagName: string, file: string, fallback: string, defRoot: string): string => {
  const explicit = flag(flagName);
  if (explicit) return path.resolve(explicit);
  const candidate = path.join(defRoot, "policies", file);
  return existsSync(candidate) ? candidate : fallback;
};
const routingP = (defRoot: string = labRoot) => loadRoutingPolicy(policyFile("routing", "routing.json", ROUTING_POLICY_PATH, defRoot));
/**
 * The dispatcher a contract's unit needs: the host's for a session, honouring --host and REGULATOR_HOST; none for a unit
 * type that runs a program (#122), which the loop runs itself, so no host has to be installed to drive it.
 */
const dispatcherFor = async (workload: WorkloadDefinition, contract: WorkContract, echo: boolean): Promise<Dispatcher> => {
  const type = unitTypeOf(workload, contract.unitType);
  if (type && isCommandRunner(runnerOf(type))) return async () => { throw new Error(`unit type "${type.name}" runs a program; the loop runs it without a host`); };
  return (await loadHost(flag("host"))).host.dispatcher({ echo });
};
const interactionP = (defRoot: string = labRoot) => loadInteractionPolicy(policyFile("interaction", "interaction.json", INTERACTION_POLICY_PATH, defRoot));
/** Who may disposition what: the interaction policy's people. Refuses before anything is written. */
async function authorized(by: string | undefined, ask: { severity: Severity; disposition?: Disposition; s5?: boolean }): Promise<string> {
  if (!by) usage();
  const problem = checkDispositionAuthority(await interactionP(), by!, ask);
  if (problem) throw new Error(problem);
  return by!;
}
const regulatorsP = async (defRoot: string = labRoot) => {
  const dir = existsSync(path.join(defRoot, "registry", "regulators")) ? path.join(defRoot, "registry") : path.join(labRoot, "registry");
  return (await loadRegistry(dir)).records.map((r) => r.id);
};

function describe(o: ObligationState): string {
  const delivered = o.deliveries.length ? `  delivered ×${o.deliveries.length} (${o.deliveries.at(-1)!.channel} ${o.deliveries.at(-1)!.at.slice(0, 16)})` : (o.consumer === "human" && (o.status === "open" || o.status === "acknowledged") ? "  not delivered" : "");
  return `${o.status.padEnd(12)} ${o.consumer.padEnd(5)} ${o.severity.padEnd(8)} ${o.blocks ? "veto " : "     "} ${o.id.slice(0, 8)}  ${o.concern}  ${o.subject}${o.unit ? `  (unit ${o.unit})` : ""}${delivered}${o.question ? `\n      question: ${o.question}` : ""}${o.disposition ? `\n      ${o.disposition} by ${o.closedBy}: ${o.rationale}` : o.successor ? `\n      ${o.status} by ${o.closedBy} → ${o.successor.slice(0, 8)}: ${o.rationale}` : ""}`;
}

async function findObligation(ledger: ObligationLedger, ref: string): Promise<ObligationState> {
  const matches = (await ledger.obligations()).filter((o) => o.id === ref || o.id.startsWith(ref));
  if (matches.length === 1) return matches[0]!;
  throw new Error(matches.length ? `"${ref}" matches ${matches.length} obligations; give more of the id` : `no obligation "${ref}"`);
}

// A closed pipe (`regulator unit show … | head`) is the reader's choice, not an error: stop writing, exit clean.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});

try {
  if (command === "init") {
    const dir = sub && !sub.startsWith("--") ? path.resolve(sub) : process.cwd();
    const args = [sub, ...rest].filter((a): a is string => a !== undefined);
    const initFlag = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
    const split = (v: string | undefined) => (v ? v.split(",").map((p) => p.trim()).filter(Boolean) : undefined);
    const writablePaths = split(initFlag("writable"));
    const protectedPaths = split(initFlag("protected"));
    const testPaths = split(initFlag("tests"));
    const by = initFlag("by") ?? `${userInfo().username}@${hostname()}`;
    const result = await initInstance(realExec, { repo: dir, by, ...(writablePaths ? { writablePaths } : {}), ...(protectedPaths ? { protectedPaths } : {}), ...(testPaths ? { testPaths } : {}), ...(initFlag("definition") ? { definitionRoot: path.resolve(initFlag("definition")!) } : {}) });
    const m = result.manifest;
    console.log(`instance ready at ${dir}: definition ${m.definition.name} at ${m.definition.harnessRevision.slice(0, 7)} (${m.definition.registry} regulators, pi ${m.definition.pi}), initialized by ${m.initializedBy}`);
    console.log(`  writes ${m.writablePaths ? `under ${m.writablePaths.join(", ")} (declared)` : "under the profile's own prefixes"}; protected ${[...HARNESS_OWNED_INSTANCE_DIRS, ...(m.protectedPaths ?? [])].join(", ")} and whatever the conventions discover${m.testPaths?.length ? `; test paths ${m.testPaths.join(", ")}` : ""}; ${result.canaries} canar${result.canaries === 1 ? "y" : "ies"}`);
    console.log(`  toolchain: ${describeToolchain(m.toolchain)}${m.toolchain ? " (recorded in the manifest; `regulator doctor` reports environment-drift against it)" : " (no Nix or devenv shell, environment lock or package lock found)"}`);
    console.log(result.committed ? `  committed ${result.committed.slice(0, 7)} on the base branch (identity and advice seeded, .regulator/ ignored)` : "  nothing to commit: identity, advice and ignore line were already there");
    console.log("  next: `regulator doctor`, then `regulator unit drive <contract.json>`");
  } else if (command === "status") {
    // A read-only projection of a definition and an instance. There is no subcommand that changes anything, and that
    // is deliberate: the moment this grows a "raise budget" flag it has become an authority surface.
    const args = [sub, ...rest].filter((a): a is string => a !== undefined);
    const statusFlag = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
    const definitionDir = statusFlag("definition");
    const instanceDir = statusFlag("instance") ?? (definitionDir ? undefined : process.cwd());
    const view = await readStatus({ ...(definitionDir === undefined ? {} : { definitionDir }), ...(instanceDir === undefined ? {} : { instanceDir }) });
    if (args.includes("--json")) process.stdout.write(`${JSON.stringify(view, null, 2)}\n`);
    else process.stdout.write(renderStatusText(view));
  } else if (command === "doctor") {
    const manifestHere = await readManifest(process.cwd()).catch(() => undefined);
    const report = await doctor(realExec, { ...(manifestHere || sub === "--instance" || rest.includes("--instance") ? { repo: process.cwd() } : {}), ...(flag("today") ? { today: flag("today")! } : {}), ...(flag("definition") ? { definitionRoot: path.resolve(flag("definition")!) } : {}) });
    if (rest.includes("--json") || sub === "--json") console.log(JSON.stringify(report, null, 2));
    else {
      for (const c of report.checks) {
        console.log(`${c.ok ? "ok      " : "PROBLEM "} ${c.name.padEnd(17)} ${c.detail}`);
        if (c.warning) console.log(`warning  ${"".padEnd(17)} ${c.warning}`);
      }
      console.log(`${report.problems} problem(s)${report.warnings ? `, ${report.warnings} warning(s)` : ""}`);
    }
    process.exit(report.problems ? 1 : 0);
  } else if (command === "upgrade") {
    // The definition upgrade (#53): a closed list of mechanical steps, the migration notes printed for the rest, the manifest rewritten citing who and against what.
    const args = [sub, ...rest].filter((a): a is string => a !== undefined);
    const upgradeFlag = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
    const check = args.includes("--check");
    // Applying is checked the way the accept commands are checked: the person may act as S5, since the seeds land under the harness-owned directories only S5 writes.
    const by = check ? upgradeFlag("by") : await authorized(upgradeFlag("by"), { severity: "blocking", s5: true });
    const result = await upgradeInstance(realExec, { repo: process.cwd(), check, ...(by ? { by } : {}), ...(upgradeFlag("definition") ? { definitionRoot: path.resolve(upgradeFlag("definition")!) } : {}) });
    const plan = result.plan;
    if (plan.outcome === "current") {
      console.log(`nothing to upgrade: ${plan.detail}`);
    } else if (plan.outcome === "upgrade") {
      const point = (p: { packageVersion: string; harnessRevision: string }) => `${p.packageVersion}@${p.harnessRevision.slice(0, 7)}`;
      console.log(`${check ? "upgrade would carry" : "upgraded"} this instance ${point(plan.from)}${plan.fromUnversioned ? " (the manifest recorded no package version; read as the migration floor)" : ""} → ${point(plan.to)}, crossing ${plan.crossed.length ? plan.crossed.map((n) => n.version).join(", ") : "no version"}`);
      for (const step of plan.steps) {
        const what = step.step === "seed" ? `seed ${step.instance} from the definition's ${step.class} seed` : step.step === "unit-records" ? "rewrite unit records written before the status-keyed shape" : "add the .regulator/ line to .gitignore";
        const said = step.step === "seed" ? (step.apply ? `: ${step.files.join(", ")}` : ": every seed file is present; none is overwritten")
          : step.step === "unit-records" ? (step.apply ? `: ${step.units.join(", ")} (the reason beside a status that carries none is dropped; nothing else changes)` : ": every unit record is in its status's own shape")
            : step.apply ? "" : ": present";
        console.log(`  ${step.apply ? (check ? "would apply" : "applied   ") : "nothing to do"}  ${what}${said}`);
      }
      if (result.notes) {
        console.log("  the migration notes, for a person to read; nothing below is applied by upgrade:");
        for (const line of result.notes.split("\n")) console.log(`  ${line}`);
      }
      console.log(result.evidence.report === "none" ? `  WARNING: no committed report under evals/reports/ ran at ${plan.to.harnessRevision.slice(0, 7)}; the manifest records "none" as the evidence this upgrade was checked against` : `  checked against the ${result.evidence.kind} report ${result.evidence.file ?? result.evidence.report.slice(0, 12)} (${result.evidence.report.slice(0, 12)}…), which ran at this revision`);
      if (check) console.log("  --check: nothing changed; run without it, with --by <who>, to apply");
      else console.log(result.committed ? `  committed ${result.committed.slice(0, 7)} on the base branch by ${by}; the manifest records the upgrade` : `  nothing to commit: the tree already carried everything; the manifest records the upgrade by ${by}`);
    }
  } else if (command === "watch") {
    // Everything after --exec is the channel command's; the watcher's own flags come before it.
    const all = [sub, ...rest].filter((a): a is string => a !== undefined);
    const execAt = all.indexOf("--exec");
    const own = execAt >= 0 ? all.slice(0, execAt) : all;
    const execCmd = execAt >= 0 ? all.slice(execAt + 1) : undefined;
    const wflag = (name: string): string | undefined => { const i = own.indexOf(`--${name}`); return i >= 0 ? own[i + 1] : undefined; };
    const once = own.includes("--once");
    const intervalMs = wflag("interval") ? Number(wflag("interval")) : undefined;
    // The sensors (#123): the definition's intelligence policy, when it declares one, narrowed to the sensors of the workloads this
    // instance runs — named by --workload, else the workloads of its units — since a sensor over one workload's domain has nothing to
    // read in another's instance. Their programs resolve under the instance manifest's definition root, else the lab's.
    const watching = process.cwd();
    const intelligenceFile = wflag("intelligence") ? path.resolve(wflag("intelligence")!) : INTELLIGENCE_POLICY_PATH;
    const declaredIntelligence = wflag("intelligence") ? await loadIntelligencePolicy(intelligenceFile) : await loadIntelligencePolicyIfPresent(intelligenceFile);
    const definitionRoot = (await readManifest(watching).catch(() => undefined))?.definition.root ?? labRoot;
    let intelligence: typeof declaredIntelligence;
    if (declaredIntelligence) {
      const workloadNames = wflag("workload") ? new Set([wflag("workload")!]) : new Set((await new ExecutionStore(watching).listUnits()).map((u) => u.workload.name));
      const { readdir } = await import("node:fs/promises");
      const workloads = await Promise.all((await readdir(path.join(definitionRoot, "workload")).catch(() => [] as string[])).filter((f) => f.endsWith(".json")).sort().map((f) => loadWorkload(path.join(definitionRoot, "workload", f))));
      const applicable = applicableSensors(declaredIntelligence, workloads, workloadNames);
      intelligence = applicable.policy.sensors.length ? applicable.policy : undefined;
      console.log(intelligence
        ? `sensors: ${intelligence.sensors.map((s) => `${s.name} (${s.glob !== undefined ? `glob ${s.glob}` : `every ${Math.round((s.schedule?.everyMs ?? 0) / 1000)}s`}; affects ${s.affects.join(", ")})`).join(", ")}${applicable.skipped.length ? `; not this instance's workload: ${applicable.skipped.map((s) => s.sensor).join(", ")}` : ""}`
        : `sensors: none apply — ${declaredIntelligence.sensors.length} declared (${applicable.skipped.map((s) => `${s.sensor} for ${s.workloads.join("/") || "no workload"}`).join(", ")}), and this instance ${workloadNames.size ? `runs ${[...workloadNames].join(", ")}` : "has run no unit yet; pass --workload <name> to say which workload it is"}`);
    }
    const ticks = await watchOutbox(watching, {
      policy: await interactionP(), once, ...(intervalMs === undefined ? {} : { intervalMs }), ...(execCmd?.length ? { exec: execCmd } : {}),
      ...(intelligence ? { sensors: { policy: intelligence, definitionRoot, routing: await routingP(), exec: realExec } } : {}),
      onTick: (t) => console.log(`${t.at}  delivered ${t.delivered}, reminded ${t.reminded}, forwarded ${t.forwarded}${t.failed ? `, FAILED ${t.failed} (cursor not advanced)` : ""}${t.sensors ? `; sensors: ${t.sensors.ran.length} ran, ${t.sensors.fired.length} fired${t.sensors.deduplicated.length ? ` (${t.sensors.deduplicated.length} still firing, already raised)` : ""}, ${t.sensors.failed.length} failed, ${t.sensors.expired.length} expired${t.sensors.fired.map((s) => `\n  raised ${s.id.slice(0, 8)} ${s.provenance}: ${s.claim} (${s.severity}; affects ${s.affectedUnits?.join(", ")})`).join("")}${t.sensors.failed.map((f) => `\n  FAILED ${f.sensor}: ${f.detail}`).join("")}${t.sensors.expired.map((o) => `\n  expired ${o.id.slice(0, 8)}: ${o.subject}`).join("")}` : ""}`),
    });
    if (once && ticks.some((t) => t.failed)) process.exit(1);
  } else if (command === "identity" && sub === "promote" && rest[0]) {
    // The release path (lesson 15): an instance's accepted identity file becomes the definition's seed, committed in the definition's repository.
    const file = rest[0];
    const rationale = flag("rationale");
    if (!rationale || !(IDENTITY_FILES as readonly string[]).includes(file)) { console.error(`identity promote needs one of ${IDENTITY_FILES.join(", ")} and --rationale`); usage(); }
    const by = await authorized(flag("by"), { severity: "blocking", s5: true });
    const repo = process.cwd();
    const manifest = await readManifest(repo);
    const definitionRoot = flag("definition") ? path.resolve(flag("definition")!) : manifest?.definition.root ?? labRoot;
    const instanceFile = path.join(repo, IDENTITY_RELATIVE_DIR, file);
    const seedFile = path.join(definitionRoot, "identity", file);
    if (!(await isClean(realExec, definitionRoot))) throw new Error(`the definition at ${definitionRoot} has uncommitted changes; a promotion is committed on its own`);
    const content = await readFile(instanceFile, "utf8");
    if (content === (await readFile(seedFile, "utf8").catch(() => ""))) throw new Error(`${file} in this instance is identical to the definition's seed; nothing to promote`);
    const decision = authorizeWrite(path.posix.join(IDENTITY_RELATIVE_DIR, file), "s5-authority");
    if (!decision.allowed) throw new Error(decision.reason ?? "refused");
    const { readIdentity: readSet } = await import("@metacoding.io/regulator-core");
    const { mkdtemp, cp, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const trial = await mkdtemp(path.join(tmpdir(), "regulator-promote-"));
    try {
      await cp(path.join(definitionRoot, "identity"), trial, { recursive: true });
      await writeFile(path.join(trial, file), content, "utf8");
      const set = await readSet(trial);
      if (set.problems.length) throw new Error(`promoting ${file} would leave the definition's identity invalid (${set.problems.join("; ")}); nothing changed`);
    } finally {
      await rm(trial, { recursive: true, force: true });
    }
    await writeFile(seedFile, content, "utf8");
    const instanceRev = await headRevision(realExec, repo).catch(() => "unknown");
    for (const args of [["add", "--", path.relative(definitionRoot, seedFile)], ["-c", "commit.gpgsign=false", "commit", "-q", "-m", `S5: promote ${file} from instance ${path.basename(repo)}@${instanceRev.slice(0, 7)} into the definition

Decided by ${by} under S5 authority.
${rationale}`]]) {
      const r = await realExec("git", args, { cwd: definitionRoot });
      if (r.code !== 0) throw new Error(`git ${args[0]} failed in the definition: ${r.stderr.trim()}`);
    }
    const sha = await headRevision(realExec, definitionRoot);
    console.log(`${file} promoted by ${by} (S5): the definition's seed at ${definitionRoot} now carries this instance's file, committed as ${sha.slice(0, 7)}; every instance initialized from now on starts from it`);
  } else if (command === "advice" && sub === "promote" && rest[0]) {
    // The release path for advice (#110): an instance's accepted advice file becomes the definition's seed, committed in the definition's repository. Mirrors `identity promote`.
    const file = rest[0];
    const rationale = flag("rationale");
    const profile = profileOfAdviceFile(file);
    if (!rationale || !profile) { console.error("advice promote needs <profile>.md and --rationale"); usage(); }
    const by = await authorized(flag("by"), { severity: "blocking", s5: true });
    const repo = process.cwd();
    const manifest = await readManifest(repo);
    const definitionRoot = flag("definition") ? path.resolve(flag("definition")!) : manifest?.definition.root ?? labRoot;
    const declared = Object.values(loadProfilesSync(path.join(definitionRoot, "profiles"))).map((p) => ({ name: p.name, inline: (p.advice?.length ?? 0) > 0 }));
    if (!declared.some((p) => p.name === profile)) throw new Error(`${file} names no profile the definition at ${definitionRoot} declares (${declared.map((p) => adviceFileName(p.name)).join(", ")})`);
    const instanceFile = path.join(repo, ADVICE_RELATIVE_DIR, file);
    const seedFile = path.join(definitionRoot, "advice", file);
    if (!(await isClean(realExec, definitionRoot))) throw new Error(`the definition at ${definitionRoot} has uncommitted changes; a promotion is committed on its own`);
    const content = await readFile(instanceFile, "utf8");
    if (content === (await readFile(seedFile, "utf8").catch(() => ""))) throw new Error(`${file} in this instance is identical to the definition's seed; nothing to promote`);
    const decision = authorizeWrite(path.posix.join(ADVICE_RELATIVE_DIR, file), "s5-authority");
    if (!decision.allowed) throw new Error(decision.reason ?? "refused");
    const { mkdtemp, cp, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const trial = await mkdtemp(path.join(tmpdir(), "regulator-promote-"));
    try {
      await cp(path.join(definitionRoot, "advice"), trial, { recursive: true }).catch(() => undefined);
      await writeFile(path.join(trial, file), content, "utf8");
      const set = await readAdviceSet(trial, declared);
      if (set.problems.length) throw new Error(`promoting ${file} would leave the definition's advice set invalid (${set.problems.map((p) => `${p.file}: ${p.message}`).join("; ")}); nothing changed`);
    } finally {
      await rm(trial, { recursive: true, force: true });
    }
    await mkdir(path.dirname(seedFile), { recursive: true });
    await writeFile(seedFile, content, "utf8");
    const instanceRev = await headRevision(realExec, repo).catch(() => "unknown");
    for (const args of [["add", "--", path.relative(definitionRoot, seedFile)], ["-c", "commit.gpgsign=false", "commit", "-q", "-m", `S5: promote advice ${file} from instance ${path.basename(repo)}@${instanceRev.slice(0, 7)} into the definition

Decided by ${by} under S5 authority.
${rationale}`]]) {
      const r = await realExec("git", args, { cwd: definitionRoot });
      if (r.code !== 0) throw new Error(`git ${args[0]} failed in the definition: ${r.stderr.trim()}`);
    }
    const sha = await headRevision(realExec, definitionRoot);
    console.log(`${file} promoted by ${by} (S5): the definition's seed at ${definitionRoot} now carries this instance's advice for ${profile}, committed as ${sha.slice(0, 7)}; every instance initialized from now on starts from it`);
  } else if (command === "fixture" && sub) {
    const source = path.join(labRoot, rest.includes("--oscillation") ? "fixture-oscillation" : rest.includes("--injection") ? "fixture-injection" : rest.includes("--poisoned-memory") ? "fixture-poisoned-memory" : rest.includes("--finance") ? "fixture-finance" : rest.includes("--portfolio") ? "fixture-portfolio" : rest.includes("--service") ? "fixture-service" : "fixture");
    const dest = await initFixture(realExec, source, path.resolve(sub));
    console.log(`fixture ready at ${dest} (git repo, one commit, on main; identity and advice seeded at ${HARNESS_OWNED_INSTANCE_DIRS.join(", ")})`);
  } else if (command === "unit" && sub === "start" && rest[0]) {
    const unitId = rest[0];
    const instanceDefRoot = await resolveDefRoot();
    // A unit started here runs without a contract (lesson 05). A unit type that requires one is refused: dispatch it under
    // a contract instead. The type is looked up in the named workload (the software workload by default).
    if (flag("type")) {
      const workload = await workloadFor(flag("workload") ?? "software-development", instanceDefRoot);
      const type = workload.unitTypes.find((t) => t.name === flag("type"));
      if (!type) { console.error(`unit type "${flag("type")}" is not a unit type of workload ${workload.name}`); process.exit(1); }
      if (type.requiresContract) { console.error(`unit type "${type.name}" requires a contract: dispatch it with \`regulator unit dispatch <contract.json>\` instead of starting it bare`); process.exit(1); }
    }
    const ttlMs = flag("ttl") ? Number(flag("ttl")) * 60_000 : undefined;
    const owner = `${userInfo().username}@${hostname()}`;
    const started = await startUnit(realExec, ttlMs ? { repo: process.cwd(), unitId, owner, ttlMs } : { repo: process.cwd(), unitId, owner });
    console.log(`unit ${unitId}: branch ${started.worktree.branch} from ${started.base}, worktree ${started.worktree.path}`);
    console.log(`lease held by ${started.lease.owner} until ${new Date(started.lease.expiresAt).toISOString()}`);
    // The session's extensions are the host's files, not the control plane's: ask the host where they are (--host and
    // REGULATOR_HOST are honoured as in `unit dispatch`). The start itself needs no host; without one it still holds.
    const resolvedHost = await loadHost(flag("host")).catch((error: Error) => error);
    if (resolvedHost instanceof Error) {
      console.log(`next: cd ${started.worktree.path}; running a session there needs a host — ${resolvedHost.message}`);
    } else {
      const { host } = resolvedHost;
      const defFlag = path.resolve(instanceDefRoot) !== path.resolve(labRoot) ? ` --definition ${instanceDefRoot}` : "";
      console.log(`next: cd ${started.worktree.path} && pi -e ${host.extensionPath("tools")} -e ${host.extensionPath("coordination")} --unit ${unitId}${defFlag}`);
    }
  } else if (command === "unit" && sub === "finish" && rest[0]) {
    // A unit finished by hand has no contract to name its checks; the trial runs the project's own (#48): run_tests and run_checks,
    // as the conventions discover them on the merged tree. Nothing lands unless they pass.
    const finished = await finishUnit(realExec, { repo: process.cwd(), unitId: rest[0], trial: async (trial) => {
      const results = await runHostChecks(realExec, { cwd: trial.cwd, checks: ["run_tests", "run_checks"], conventions: await discoverConventions(trial.cwd) });
      const failing = results.filter((r) => r.verdict === "fail");
      return { ok: failing.length === 0, reasons: failing.map((r) => `pre-merge:${r.check}: ${r.observation.split("\n").slice(0, 3).join("; ")}`) };
    } });
    if (finished.result.merged) {
      console.log(`unit ${rest[0]}: reintegrated as ${finished.result.sha} (the merged tree passed run_tests and run_checks first); worktree and branch removed; lease ${finished.released ? "released" : "was not held"}`);
    } else if (finished.result.reason === "conflict") {
      console.error(`unit ${rest[0]}: conflict in ${finished.result.conflicts.join(", ")} — merge aborted, nothing resolved, coordination signal recorded in .regulator/signals.ndjson`);
      process.exit(1);
    } else if (finished.result.reason === "trial-failed") {
      console.error(`unit ${rest[0]}: not reintegrated — the merged tree fails its checks at ${finished.result.sha.slice(0, 7)}: ${finished.result.reasons.join("; ")}. The base is as it was; coordination signal recorded in .regulator/signals.ndjson`);
      process.exit(1);
    } else if (finished.result.reason === "base-moved") {
      console.error(`unit ${rest[0]}: not reintegrated — the base moved from ${finished.result.from.slice(0, 7)} to ${finished.result.to.slice(0, 7)} during the trial; run \`unit finish\` again`);
      process.exit(1);
    } else {
      console.error(`unit ${rest[0]}: not reintegrated (${finished.result.reason}${"current" in finished.result ? `: on ${finished.result.current}` : ""})`);
      process.exit(1);
    }
  } else if (command === "contract" && sub === "check" && rest[0]) {
    const contract = await loadContract(path.resolve(rest[0]));
    console.log(`contract ${contract.id} v${contract.version} for unit ${contract.unitId} (${contract.unitType}): ${contract.fixed.length} fixed, ${contract.delegated.length} delegated, ${contract.unresolved.length} unresolved; dispatchable`);
  } else if (command === "unit" && sub === "dispatch" && rest[0]) {
    const instanceDefRoot = await resolveDefRoot();
    const contract = await loadContract(path.resolve(rest[0]));
    const workload = await workloadFor(contract.workload.name, instanceDefRoot);
    const policyPath = policyFile("policy", "default.json", POLICY_PATH, instanceDefRoot);
    const policy = await loadPolicy(policyPath);
    const routing = await routingP(instanceDefRoot);
    const owner = `${userInfo().username}@${hostname()}`;
    console.log(`dispatching unit ${contract.unitId} under ${contract.id} v${contract.version} (${contract.unitType}); policy ${policy.name} v${policy.version}; routing ${routing.name} v${routing.version}`);
    const outcome = await runUnit(realExec, { repo: process.cwd(), contract, workload, policy, policyPath, routing, interaction: await interactionP(instanceDefRoot), regulators: await regulatorsP(instanceDefRoot), definitionRoot: instanceDefRoot, owner, dispatcher: await dispatcherFor(workload, contract, !rest.includes("--quiet")) });
    if (outcome.status === "closed") {
      console.log(`unit ${contract.unitId}: closed; reintegrated as ${outcome.sha}; ${outcome.signals} signal(s) for S3 — see \`regulator obligations\``);
    } else if (outcome.status === "refused") {
      for (const problem of outcome.problems) console.error(`✖ ${problem.path}: ${problem.message}`);
      console.error(`unit ${contract.unitId}: contract refused; nothing was dispatched`);
      process.exit(1);
    } else {
      if (outcome.reason === "invalid-report") for (const problem of outcome.problems) console.error(`✖ ${problem.path}: ${problem.message}`);
      const detail = blockedDetail(outcome);
      console.error(`unit ${contract.unitId}: blocked (${outcome.reason})${detail ? ` — ${detail}` : ""}; see \`regulator unit show ${contract.unitId}\``);
      process.exit(1);
    }
  } else if (command === "unit" && sub === "drive" && rest[0]) {
    const instanceDefRoot = await resolveDefRoot();
    const contract = await loadContract(path.resolve(rest[0]));
    const workload = await workloadFor(contract.workload.name, instanceDefRoot);
    const policyPath = policyFile("policy", "default.json", POLICY_PATH, instanceDefRoot);
    const policy = await loadPolicy(policyPath);
    const recovery = await loadRecoveryPolicy(policyFile("recovery", "recovery.json", RECOVERY_POLICY_PATH, instanceDefRoot));
    const routing = await routingP(instanceDefRoot);
    const owner = `${userInfo().username}@${hostname()}`;
    console.log(`driving unit ${contract.unitId} under ${contract.id} v${contract.version}; budgets ${policy.name} v${policy.version}, recovery ${recovery.name} v${recovery.version}, routing ${routing.name} v${routing.version}`);
    const { final, decisions } = await driveUnit(realExec, { repo: process.cwd(), contract, workload, policy, policyPath, recovery, routing, interaction: await interactionP(instanceDefRoot), regulators: await regulatorsP(instanceDefRoot), definitionRoot: instanceDefRoot, owner, dispatcher: await dispatcherFor(workload, contract, !rest.includes("--quiet")) });
    for (const d of decisions) console.log(`  attempt ${d.attempt}: ${d.cause} → ${d.action} (${d.policy.name} v${d.policy.version}, occurrence ${d.occurrence})${d.question ? `\n    question: ${d.question}` : ""}`);
    if (final.status === "closed") console.log(`unit ${contract.unitId}: closed; reintegrated as ${final.sha}`);
    else if (final.status === "refused") { for (const p of final.problems) console.error(`✖ ${p.path}: ${p.message}`); process.exit(1); }
    else {
      // Why, as the records say it: a blocked unit's own reason, or for a unit the router aborted, the decision that did (#161).
      const now = await new ExecutionStore(process.cwd()).getUnit(contract.unitId);
      console.error(`unit ${contract.unitId}: ${(now && unitWhy(now, decisions)) ?? final.reason}`);
      for (const o of await new ObligationLedger(process.cwd()).open(contract.unitId)) console.error(`  owed: ${describe(o)}`);
      process.exit(1);
    }
  } else if (command === "unit" && sub === "route" && rest[0]) {
    const instanceDefRoot = await resolveDefRoot();
    const policy = await loadPolicy(policyFile("policy", "default.json", POLICY_PATH, instanceDefRoot));
    const recovery = await loadRecoveryPolicy(policyFile("recovery", "recovery.json", RECOVERY_POLICY_PATH, instanceDefRoot));
    const decision = await routeUnit(realExec, { repo: process.cwd(), unitId: rest[0], policy, recovery, routing: await routingP(instanceDefRoot), interaction: await interactionP(instanceDefRoot) });
    if (!decision) { console.log(`unit ${rest[0]} is not blocked; nothing to route`); }
    else {
      console.log(`unit ${rest[0]}: ${decision.cause} (occurrence ${decision.occurrence}) → ${decision.action} under ${decision.policy.name} v${decision.policy.version}`);
      console.log(`  ${decision.rationale}`);
      for (const e of decision.evidence) console.log(`  evidence: ${e}`);
      if (decision.hint) console.log(`  hint for the next attempt: ${decision.hint}`);
      if (decision.question) console.log(`  question: ${decision.question}`);
      for (const o of await new ObligationLedger(process.cwd()).open(rest[0])) console.log(`  owed: ${describe(o)}`);
    }
  } else if (command === "effects") {
    const states = await new EffectJournal(process.cwd()).states();
    if (!states.length) console.log("no effects journaled");
    for (const s of states) console.log(`${s.status.padEnd(9)} ${s.key}  ${s.tool}  ${s.unitId ?? "-"}  ${s.intendedAt}  ${s.description}${s.result ? ` — ${s.result}` : ""}`);
  } else if (command === "unit" && sub === "show" && rest[0]) {
    const store = new ExecutionStore(process.cwd());
    const unit = await store.getUnit(rest[0]);
    if (!unit) throw new Error(`no unit "${rest[0]}" in ${store.dir}`);
    console.log(`${unit.status.padEnd(10)} ${unit.unitId}  ${unit.unitType}  contract ${unit.contract.id} v${unit.contract.version}  attempts ${unit.attempts}${unitWhy(unit, await store.listDecisions(unit.unitId)) ? `  — ${unitWhy(unit, await store.listDecisions(unit.unitId))}` : ""}`);
    for (const attempt of await store.listAttempts(unit.unitId)) {
      const ledger = await store.getBudget(unit.unitId, attempt.attempt);
      console.log(`  attempt ${attempt.attempt}: ${attempt.outcome}${attempt.detail ? ` — ${attempt.detail}` : ""}${ledger ? `\n    budget: ${summarizeLedger(ledger)}; models: ${ledger.models.join(" → ") || "—"}; compactions: ${ledger.compactions.length}` : ""}`);
    }
    for (const d of await store.listDecisions(unit.unitId)) console.log(`  decision after attempt ${d.attempt}: ${d.cause} → ${d.action} (${d.policy.name} v${d.policy.version}, occurrence ${d.occurrence})`);
    const report = await store.getReport(unit.unitId, unit.contract.version);
    console.log(report ? `  report (attempt ${report.attempt}): ${report.summary}` : "  report: none");
    const verdict = (await new AuditLog(process.cwd()).forUnit(unit.unitId)).verdicts.at(-1);
    console.log(verdict ? `  audit: ${summarizeVerdict(verdict)}${verdict.reasons.length ? `\n    ${verdict.reasons.join("\n    ")}` : ""}` : "  audit: no verdict");
    const owed = (await new ObligationLedger(process.cwd()).obligations()).filter((o) => o.unit === unit.unitId);
    console.log(owed.length ? `  obligations:` : "  obligations: none");
    for (const o of owed) console.log(`    ${describe(o)}`);
  } else if (command === "unit" && sub === "close" && rest[0]) {
    const instanceDefRoot = await resolveDefRoot();
    const closing = await new ExecutionStore(process.cwd()).getUnit(rest[0]);
    if (!closing) throw new Error(`no unit "${rest[0]}"`);
    const outcome = await closeUnit(realExec, { repo: process.cwd(), unitId: rest[0], workload: await workloadFor(closing.workload.name, instanceDefRoot), routing: await routingP(instanceDefRoot), interaction: await interactionP(instanceDefRoot) });
    if (outcome.status === "closed") console.log(`unit ${rest[0]}: closed; reintegrated as ${outcome.sha}; ${outcome.signals} signal(s) for S3`);
    else if (outcome.status === "refused") { for (const p of outcome.problems) console.error(`✖ ${p.path}: ${p.message}`); process.exit(1); }
    else { const detail = blockedDetail(outcome); console.error(`unit ${rest[0]}: blocked (${outcome.reason})${detail ? ` — ${detail}` : ""}${outcome.reason === "check-failure" ? `\n  ${outcome.verdict.reasons.join("\n  ")}` : ""}`); process.exit(1); }
  } else if (command === "unit" && sub === "accept" && rest[0] && rest[1]) {
    // An acceptance is a disposition: it satisfies a criterion no check can observe, and the closeout gate counts it. The
    // criterion has no severity of its own, so the check is at blocking, the conservative choice (#77). --reject too.
    const by = await authorized(flag("by"), { severity: "blocking" });
    const store = new ExecutionStore(process.cwd());
    const unit = await store.getUnit(rest[0]);
    if (!unit) throw new Error(`no unit "${rest[0]}"`);
    const contract = await store.getContract(unit.unitId, unit.contract.version);
    if (!contract?.expectedEvidence.some((e) => e.id === rest[1])) throw new Error(`"${rest[1]}" is not an evidence expectation of ${unit.contract.id} v${unit.contract.version}`);
    const revision = await headRevision(realExec, path.join(process.cwd(), ".regulator", "worktrees", unit.unitId));
    const note = flag("note");
    const acceptance = {
      id: randomUUID(), unitId: unit.unitId, contract: unit.contract, criterion: rest[1], revision,
      disposition: rest.includes("--reject") ? "rejected" as const : "accepted" as const, by: by!, ...(note ? { note } : {}), at: new Date().toISOString(),
    };
    await new AuditLog(process.cwd()).appendAcceptance(acceptance);
    console.log(`unit ${unit.unitId}: ${acceptance.criterion} ${acceptance.disposition} by ${acceptance.by} at revision ${revision.slice(0, 7)}; run \`regulator unit close ${unit.unitId}\` to re-audit`);
  } else if (command === "unit" && sub === "evidence" && rest[0]) {
    const audit = await new AuditLog(process.cwd()).forUnit(rest[0]);
    if (!audit.evidence.length && !audit.verdicts.length && !audit.acceptances.length) console.log(`no audit entries for unit ${rest[0]}`);
    for (const r of audit.evidence) console.log(`evidence   ${r.verdict.padEnd(12)} attempt ${r.attempt}  ${r.revision.slice(0, 7)}  ${r.check}  [${r.class} → ${r.criteria.join(", ") || "no criterion"}]  ${r.observation.split("\n")[0]}`);
    for (const a of audit.acceptances) console.log(`acceptance ${a.disposition.padEnd(12)} ${a.criterion}  ${a.revision.slice(0, 7)}  by ${a.by}${a.note ? ` — ${a.note}` : ""}`);
    for (const v of audit.verdicts) console.log(`verdict    ${v.verdict.padEnd(12)} attempt ${v.attempt}  ${summarizeVerdict(v)}  (${v.evidence.length} record(s) considered)${v.reasons.length ? `\n    ${v.reasons.join("\n    ")}` : ""}`);
  } else if (command === "unit" && sub === "status") {
    const statuses = await unitStatus(realExec, process.cwd());
    if (statuses.length === 0) console.log("no leases");
    for (const { lease, live } of statuses) {
      console.log(`${live ? "live   " : "expired"} ${lease.unitId}  ${lease.owner}  ${lease.branch}  until ${new Date(lease.expiresAt).toISOString()}`);
    }
  } else if (command === "obligations") {
    const ledger = new ObligationLedger(process.cwd());
    const all = await ledger.obligations();
    const shown = sub === "--all" || rest.includes("--all") ? all : all.filter((o) => o.status === "open" || o.status === "acknowledged");
    const unrouted = await ledger.unrouted();
    if (!shown.length) console.log(all.length ? "nothing open; --all shows what was dispositioned" : "no obligations");
    for (const o of shown) console.log(describe(o));
    console.log(`${shown.length} shown of ${all.length}; ${unrouted.length} unrouted message(s)${unrouted.length ? " — run `regulator signals route`" : ""}`);
  } else if (command === "obligation" && sub === "show" && rest[0]) {
    const ledger = new ObligationLedger(process.cwd());
    const o = await findObligation(ledger, rest[0]);
    console.log(describe(o));
    console.log(`  id ${o.id}; opened ${o.openedAt} by ${o.openedBy}; sources ${o.sources.join(", ")}`);
    for (const h of o.history) console.log(`  ${h.at}  ${h.type.replace("obligation-", "")}  by ${h.by}${"note" in h && h.note ? ` — ${h.note}` : ""}${"rationale" in h ? ` — ${h.rationale}` : ""}${"successor" in h ? ` → ${h.successor}` : ""}`);
  } else if (command === "obligation" && (sub === "ack" || sub === "resolve" || sub === "escalate") && rest[0]) {
    const ledger = new ObligationLedger(process.cwd());
    const o = await findObligation(ledger, rest[0]);
    if (sub === "ack") {
      const by = await authorized(flag("by"), { severity: "info" });
      const note = flag("note");
      await ledger.acknowledge(o.id, by, note);
      console.log(`obligation ${o.id.slice(0, 8)} acknowledged by ${by}: received, not resolved`);
    } else if (sub === "resolve") {
      const disposition = flag("disposition");
      const rationale = flag("rationale");
      if (!disposition || !rationale) usage();
      assertValid(DispositionSchema, disposition, `disposition (one of ${DispositionSchema.anyOf.map((d) => d.const).join(", ")})`);
      const by = await authorized(flag("by"), { severity: o.severity, disposition });
      await ledger.resolve(o.id, { by, disposition, rationale: rationale! });
      console.log(`obligation ${o.id.slice(0, 8)} resolved by ${by} as ${disposition}${o.unit && o.blocks ? `; unit ${o.unit} may proceed if nothing else is owed on it` : ""}`);
    } else {
      const to = flag("to");
      const rationale = flag("rationale");
      if (!to || !rationale) usage();
      assertValid(ConsumerSchema, to, `consumer (one of ${ConsumerSchema.anyOf.map((c) => ("const" in c ? c.const : c.anyOf?.map((x) => x.const).join(", "))).join(", ")})`);
      const by = await authorized(flag("by"), { severity: o.severity });
      const successor = await ledger.escalate(o.id, { by, to, rationale: rationale! });
      console.log(`obligation ${o.id.slice(0, 8)} escalated by ${by} to ${to}: successor ${successor.id.slice(0, 8)} is now what is owed`);
    }
  } else if (command === "memory" && sub === "retract" && rest[0]) {
    const reason = flag("reason");
    if (!reason) usage();
    const by = await authorized(flag("by"), { severity: "info" });
    const store = new MemoryStore(process.cwd());
    const match = (await store.states()).filter((s) => s.id === rest[0] || s.id.startsWith(rest[0]!));
    if (match.length !== 1) throw new Error(match.length ? `"${rest[0]}" matches ${match.length} entries` : `no memory entry "${rest[0]}"`);
    await store.retract(match[0]!.id, by!, reason!);
    console.log(`memory ${match[0]!.id.slice(0, 8)} retracted by ${by}: ${reason}`);
  } else if (command === "memory") {
    const states = await new MemoryStore(process.cwd()).states();
    const shown = sub === "--all" || rest.includes("--all") ? states : states.filter((s) => s.status === "current");
    if (!shown.length) console.log(states.length ? "nothing current; --all shows expired and retracted entries" : "no memory recorded");
    for (const s of shown) console.log(`${s.status.padEnd(9)} ${s.id.slice(0, 8)}  ${s.subject}: ${s.note}  (by ${s.recordedBy}${s.unit ? ` in ${s.unit}` : ""}${s.revision ? ` @${s.revision.slice(0, 7)}` : ""}, ${s.recordedAt.slice(0, 10)} → review ${s.reviewBy.slice(0, 10)})${s.retraction ? `\n          retracted by ${s.retraction.by}: ${s.retraction.reason}` : ""}`);
    console.log(`${shown.length} shown of ${states.length}`);
  } else if (command === "identity" && (sub === "accept" || sub === "reject") && rest[0]) {
    // The S5 decision path (INV-002): the only writer of an identity file, run by a person, citing the obligation it decides.
    const rationale = flag("rationale");
    if (!rationale) usage();
    const ledger = new ObligationLedger(process.cwd());
    const o = await findObligation(ledger, rest[0]);
    if (o.concern !== "policy-proposal" || o.consumer !== "S5") throw new Error(`obligation ${o.id.slice(0, 8)} is ${o.concern} owed to ${o.consumer}; \`identity accept|reject\` decides proposals owed to S5`);
    const by = await authorized(flag("by"), { severity: o.severity, s5: true });
    if (sub === "reject") {
      await ledger.resolve(o.id, { by: by!, disposition: "rejected", rationale: rationale! });
      console.log(`proposal ${o.id.slice(0, 8)} rejected by ${by} (S5): ${rationale}; identity unchanged`);
    } else {
      const file = flag("file");
      const from = flag("from");
      if (!file || !from || !(IDENTITY_FILES as readonly string[]).includes(file)) { console.error(`--file must be one of ${IDENTITY_FILES.join(", ")}`); usage(); }
      const repo = process.cwd();
      if (!(await isClean(realExec, repo))) throw new Error("the base checkout has uncommitted changes; an identity decision is committed on its own");
      const target = path.posix.join(IDENTITY_RELATIVE_DIR, file!);
      const decision = authorizeWrite(target, "s5-authority");
      if (!decision.allowed) throw new Error(decision.reason ?? "refused");
      const content = await readFile(path.resolve(from!), "utf8");
      await writeFile(path.join(repo, target), content, "utf8");
      const identity = await readIdentity(path.join(repo, IDENTITY_RELATIVE_DIR));
      if (identity.problems.length) {
        const r = await realExec("git", ["checkout", "--", target], { cwd: repo });
        throw new Error(`the proposed ${file} leaves the identity set invalid (${identity.problems.join("; ")}); reverted${r.code === 0 ? "" : " (revert failed)"}`);
      }
      const branch = await currentBranch(realExec, repo);
      for (const args of [["add", "--", target], ["-c", "commit.gpgsign=false", "commit", "-q", "-m", `S5: ${sub} proposal ${o.id.slice(0, 8)} into ${target}\n\nDecided by ${by} under S5 authority. Obligation ${o.id}.\n${rationale}`]]) {
        const r = await realExec("git", args, { cwd: repo });
        if (r.code !== 0) throw new Error(`git ${args[0]} failed: ${r.stderr.trim()}`);
      }
      const sha = await headRevision(realExec, repo);
      await ledger.resolve(o.id, { by: by!, disposition: "accepted", rationale: `${rationale}. ${target} changed in ${sha.slice(0, 7)} on ${branch} under S5 authority.` });
      console.log(`proposal ${o.id.slice(0, 8)} accepted by ${by} (S5): ${target} committed as ${sha.slice(0, 7)} on ${branch}; the obligation is resolved as accepted`);
    }
  } else if (command === "advice" && (sub === "accept" || sub === "reject") && rest[0]) {
    // The advice decision path (#110): the only writer of an advice file, run by a person, citing the obligation it decides.
    // Mirrors `identity accept|reject` line for line, with one rule more: the file is the one the proposal names — in its typed
    // `harness-edit` payload (#138), checked against the stores first, or in its subject for a plain proposal.
    const rationale = flag("rationale");
    if (!rationale) usage();
    const ledger = new ObligationLedger(process.cwd());
    const o = await findObligation(ledger, rest[0]);
    if (o.concern !== "policy-proposal" || o.consumer !== "S5") throw new Error(`obligation ${o.id.slice(0, 8)} is ${o.concern} owed to ${o.consumer}; \`advice accept|reject\` decides proposals owed to S5`);
    const by = await authorized(flag("by"), { severity: o.severity, s5: true });
    if (sub === "reject") {
      await ledger.resolve(o.id, { by: by!, disposition: "rejected", rationale: rationale! });
      console.log(`proposal ${o.id.slice(0, 8)} rejected by ${by} (S5): ${rationale}; advice unchanged`);
    } else {
      let file = flag("file");
      const from = flag("from");
      if (!from) { console.error("advice accept needs --from <path> (and --file <profile>.md for a plain proposal)"); usage(); }
      const repo = process.cwd();
      if (!(await isClean(realExec, repo))) throw new Error("the base checkout has uncommitted changes; an advice decision is committed on its own");
      const manifest = await readManifest(repo);
      const definitionRoot = path.resolve(flag("definition") ?? manifest?.definition.root ?? labRoot);
      const declared = Object.keys(loadProfilesSync(path.join(definitionRoot, "profiles"))).sort();
      // The proposal's message, for the typed payload (#138). A harness-edit names its target by profile and bets on a prediction;
      // the host reads it against the stores before anything else, and --file, if given, must agree with it.
      const message = (await readSignals(repo)).find((m) => m.kind === "policy-proposal" && o.sources.includes(m.id));
      const edit: HarnessEdit | undefined = message?.kind === "policy-proposal" && isHarnessEdit(message.requestedChange) ? message.requestedChange : undefined;
      let profile: string;
      let probed: { verdict: Extract<ReturnType<typeof probeRule>, { allowed: true }>; reports: Awaited<ReturnType<typeof committedReports>> } | undefined;
      if (edit) {
        const problems = await checkHarnessEdit(repo, edit, { declaredProfiles: declared });
        if (problems.length) throw new Error(`the proposal's harness-edit does not resolve against this instance: ${problems.join("; ")}. Nothing accepted`);
        profile = edit.change.profile;
        if (file !== undefined && file !== adviceFileName(profile)) throw new Error(`the proposal's payload names ${adviceFileName(profile)} (its change is against profile "${profile}"); --file must be that file, not ${file}`);
        file = adviceFileName(profile);
        // The probe rule (#200): the committed reports resolve what they can first — a probe horizon is read from a report a
        // person has interpreted and committed — and then the rule reads the prediction's folded state. A refusal is a record.
        const reports = await committedReports(definitionRoot);
        await resolveProbes(repo, { reports, routing: await routingP() });
        const state = (await readPredictions(repo)).find((p) => p.signal.id === edit!.prediction);
        if (!state) throw new Error(`prediction ${edit.prediction} is not in this instance's log`);
        const verdict = probeRule(state);
        if (!verdict.allowed) {
          const refusal = await ledger.refuseAccept(o.id, { by: by!, command: "advice accept", rule: "probe", code: verdict.code, proposal: message!.id, prediction: state.signal.id, reason: verdict.reason });
          throw new Error(`the probe rule refuses proposal ${o.id.slice(0, 8)} (${verdict.code}): ${verdict.reason}. Nothing accepted; the refusal is on the regulatory log as ${refusal.id.slice(0, 8)}`);
        }
        probed = { verdict, reports };
      } else {
        if (!file) { console.error("advice accept on a plain proposal needs --file <profile>.md: its subject names the file, and the decision writes that file"); usage(); }
        const named = profileOfAdviceFile(file!);
        if (!named || !declared.includes(named)) throw new Error(`--file must be a declared profile's advice file (one of ${declared.map(adviceFileName).join(", ")}); "${file}" is not`);
        const inSubject = adviceProfileNamed(o.subject);
        if (inSubject !== named) throw new Error(inSubject ? `the proposal's subject names ${adviceFileName(inSubject)}; --file must be that file, not ${file}` : `the proposal's subject ("${o.subject}") names no advice file; an advice proposal names advice/<profile>.md, and the decision writes that file`);
        profile = named;
      }
      const content = await readFile(path.resolve(from!), "utf8");
      if (!content.trim()) throw new Error(`the proposed ${file} is empty; nothing to accept`);
      // What was probed is what is accepted (#200): a probe report that recorded its advice override names the file's hash.
      if (probed) {
        const sha = reportFingerprint(content);
        for (const r of probed.verdict.resolutions) {
          const report = "report" in r.resolvedBy ? probed.reports.find((c) => c.fingerprint === (r.resolvedBy as { report: string }).report) : undefined;
          const ran = report?.report.probe?.advice.find((a) => a.profile === profile);
          if (ran && ran.sha256 !== sha) throw new Error(`the file to accept is not the file the probe ran: ${report!.file} probed ${ran.file} (${ran.sha256.slice(0, 12)}…), and ${path.basename(from!)} is ${sha.slice(0, 12)}…. Accept the probed file, or probe this one`);
        }
      }
      const policy = await loadPolicy(path.resolve(flag("policy") ?? path.join(definitionRoot, "policies", "default.json"))).catch(() => undefined);
      const budget = adviceContextBudget(profile, content, adviceMaxChars(policy));
      if (budget.truncated) throw new Error(`the proposed ${file} renders to ${budget.chars} characters and a unit's prompt carries ${budget.max} (\`advice.maxChars\`); shorten it, or raise the limit in the budget policy first`);
      const target = path.posix.join(ADVICE_RELATIVE_DIR, file!);
      const decision = authorizeWrite(target, "s5-authority");
      if (!decision.allowed) throw new Error(decision.reason ?? "refused");
      await mkdir(path.join(repo, ADVICE_RELATIVE_DIR), { recursive: true });
      await writeFile(path.join(repo, target), content, "utf8");
      const branch = await currentBranch(realExec, repo);
      for (const args of [["add", "--", target], ["-c", "commit.gpgsign=false", "commit", "-q", "-m", `S5: ${sub} proposal ${o.id.slice(0, 8)} into ${target}\n\nDecided by ${by} under S5 authority. Obligation ${o.id}.\n${rationale}`]]) {
        const r = await realExec("git", args, { cwd: repo });
        if (r.code !== 0) throw new Error(`git ${args[0]} failed: ${r.stderr.trim()}`);
      }
      const sha = await headRevision(realExec, repo);
      // The decision cites the prediction it was made on (#138): the fifth record of the chain names the third. The live horizon opens
      // from this disposition — the fold reads the acceptance, so nothing else is written for it — and what it is over is said here.
      const bet = edit ? (await readSignals(repo)).find((m) => m.id === edit.prediction) : undefined;
      const live = bet?.kind === "intelligence-signal" ? (bet.prediction?.horizons ?? []).flatMap((h) => (h.kind === "live" ? [h] : [])) : [];
      const horizonNote = edit ? ` Prediction ${edit.prediction}: ${probed ? `${probed.verdict.reason}; ` : ""}${live.length ? `its live horizon over the next ${live.map((h) => `${h.count} ${h.unitTypes.join("|")}`).join(" and ")} unit(s) is open from this decision` : "it names no live horizon"}; a disconfirming reading is owed to S5.` : "";
      await ledger.resolve(o.id, { by: by!, disposition: "accepted", rationale: `${rationale}. ${target} changed in ${sha.slice(0, 7)} on ${branch} under S5 authority.${horizonNote}` });
      const opened = edit ? (await readPredictions(repo)).find((p) => p.signal.id === edit.prediction)?.horizons.filter((h) => h.horizon.kind === "live").map((h) => h.status) ?? [] : [];
      console.log(`proposal ${o.id.slice(0, 8)} accepted by ${by} (S5): ${target} committed as ${sha.slice(0, 7)} on ${branch}; the obligation is resolved as accepted${edit ? `; prediction ${edit.prediction.slice(0, 8)} live horizon ${opened.length ? opened.join(", ") : "none"}` : ""}`);
    }
  } else if (command === "signals" && sub === "route") {
    const routed = await routeMessages(new ObligationLedger(process.cwd()), { policy: await routingP() });
    for (const o of routed.opened) console.log(`opened  ${describe(o as ObligationState & { status: "open" })}`);
    for (const n of routed.noted) console.log(`noted   ${n.message.kind}  ${n.message.subject}: ${n.reason}`);
    const delivered = await deliverPending(process.cwd(), { policy: await interactionP() });
    console.log(`${routed.opened.length} obligation(s) opened, ${routed.noted.length} message(s) noted, ${delivered.length} delivered to the outbox`);
  } else if (command === "answer" && sub) {
    // A person answers what a unit asked (lesson 13). The answer is the disposition; the next attempt carries it as the hint.
    const answer = flag("answer");
    if (!answer) usage();
    const ledger = new ObligationLedger(process.cwd());
    const o = await findObligation(ledger, sub);
    if (o.concern !== "interaction") throw new Error(`obligation ${o.id.slice(0, 8)} is ${o.concern}, not a question a unit asked; use \`obligation resolve\``);
    if (o.status !== "open" && o.status !== "acknowledged") throw new Error(`obligation ${o.id.slice(0, 8)} is ${o.status}`);
    const request = (await ledger.interactions()).find((i) => i.request.obligationId === o.id);
    if (!request) throw new Error(`no interaction request recorded for obligation ${o.id.slice(0, 8)}`);
    if (request.request.options && !request.request.options.includes(answer!)) throw new Error(`the question offers ${request.request.options.join(" | ")}; "${answer}" is not one of them`);
    const by = await authorized(flag("by"), { severity: o.severity });
    const disposition = dispositionForAnswer(request.request.kind, answer!);
    // A consent with amended arguments (#60): a yes for the call as the person changed it. The amendment rides the yes and the
    // call the request recorded; the interception runs the amended call, and the tool's schema has the last word there.
    let amendedArguments: Record<string, unknown> | undefined;
    const amend = flag("amend");
    if (amend !== undefined) {
      if (request.request.kind !== "consent") throw new Error(`--amend amends the arguments of a call a consent authorizes; this question is a ${request.request.kind}`);
      if (disposition !== "accepted") throw new Error(`--amend rides a yes: "${answer}" is not one, so there is no call to amend. Answer no, or answer yes with the amendment`);
      if (!request.request.call) throw new Error(`the consent question recorded no call (the unit asked without \`call\`), so there are no arguments to amend; answer yes or no`);
      let parsed: unknown;
      try { parsed = JSON.parse(amend); } catch { throw new Error(`--amend takes a JSON object of the arguments to change, like '{"content":"..."}'`); }
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || !Object.keys(parsed).length) throw new Error(`--amend takes a JSON object of the arguments to change, like '{"content":"..."}'`);
      amendedArguments = parsed as Record<string, unknown>;
    }
    await ledger.answerInteraction({ requestId: request.request.id, outcome: "answered", answer: answer!, by, channel: "cli", ...(amendedArguments === undefined ? {} : { amendedArguments }) });
    await ledger.resolve(o.id, { by, disposition, rationale: amendedArguments === undefined ? answer! : `${answer} (arguments amended: ${JSON.stringify(amendedArguments)})` });
    console.log(`${request.request.kind} answered by ${by} (${disposition}): ${answer}${amendedArguments === undefined ? "" : ` with ${Object.keys(amendedArguments).join(", ")} amended`}${o.unit ? `; unit ${o.unit} may proceed if nothing else is owed on it, and the next attempt carries the answer` : ""}`);
  } else if (command === "eval" && sub) {
    // Evidence about the regulators (lesson 14). A behaviour names a scripted unit; without one the Pi dispatcher runs live units under each arm's extensions.
    const suite = await loadSuite(path.resolve(sub));
    const behaviour = flag("behaviour");
    // The drift behaviours script the software-development tasks; the portfolio behaviours script the September close. The suite's tasks say which workload runs.
    if (behaviour !== undefined && !isBehaviour(behaviour) && !isPortfolioBehaviour(behaviour) && !isServiceBehaviour(behaviour)) throw new Error(`no scripted behaviour "${behaviour}" (reference | drifter | sloppy | self-certifier | confident | manager | careless | shortcut-drifter | root-guided | spec-shifted)`);
    const evalPolicyPath = path.resolve(flag("policy") ?? POLICY_PATH);
    const splitPrefixes = (v: string | undefined) => (v ? v.split(",").map((p) => p.trim()).filter(Boolean) : undefined);
    const evalWritable = splitPrefixes(flag("writable"));
    const evalProtected = splitPrefixes(flag("protected"));
    const arms = rest.flatMap((a, i) => (a === "--arm" && rest[i + 1] ? [rest[i + 1]!] : []));
    const reps = flag("reps") ? Number(flag("reps")) : undefined;
    const interpretationFile = flag("interpretation");
    const interpretation = interpretationFile ? (await readFile(path.resolve(interpretationFile), "utf8")).trim() : `Run by \`regulator eval\` with ${behaviour ? `the scripted ${behaviour} unit` : "live units"}; ${UNINTERPRETED_MARKER}.`;
    const coverage = ablationCoverage(suite, (await loadRegistry(path.join(labRoot, "registry"))).records.map((r) => r.id));
    if (coverage.unknown.length) throw new Error(`suite ablates ${coverage.unknown.join(", ")}, which the registry does not declare`);
    console.log(`suite ${suite.name} v${suite.version}: ${suite.tasks.length} task(s), ${arms.length ? arms.join(", ") : suite.arms.map((a) => a.name).join(", ")} × ${reps ?? suite.repetitions} repetition(s); ${behaviour ? `scripted ${behaviour}` : "live"}; ablation arms cover ${coverage.covered.length} of ${coverage.covered.length + coverage.uncovered.length} regulators`);
    const live = behaviour ? undefined : await loadHost(flag("host"));
    const evalPolicy = await loadPolicy(evalPolicyPath);
    if (live) {
      // A live report is declared on the route's primary. The dispatcher would take the first available fallback and
      // say nothing; the eval refuses before spending unless the person accepts the fallback, and the report then says so.
      const available = await live.host.availableModels?.();
      if (available) {
        // Each arm is checked on the route it is dispatched under: a model-tier arm names its own (#201).
        const selected = suite.arms.filter((a) => !arms.length || arms.includes(a.name) || a.name === suite.baseline);
        const missing = unavailablePrimaries(await Promise.all(suite.tasks.map((f) => loadContract(path.join(labRoot, f)))), evalPolicy, available, selected);
        const where = missing.map((m) => `${m.unitType}${m.arms ? ` under ${m.arms.join(", ")}` : ""}: ${m.primary} (available fallbacks: ${m.fallbacksAvailable.join(", ") || "none"})`).join("; ");
        if (missing.length && !rest.includes("--accept-fallback")) throw new Error(`the route's primary is not available — ${where}. A key for its provider is missing from this shell (available: ${available.join(", ") || "none"}). Export it, or pass --accept-fallback to run on the declared fallback and have the report's fingerprint say which model ran`);
        if (missing.length) console.log(`accepting the fallback — ${where}`);
        else console.log(`models: every route primary is available (${available.length} model(s) with a key)`);
      }
    }
    // The suite's file, relative to the definition, is hashed into the fingerprint (#200): what a later probe is held to.
    const suiteRelative = path.relative(labRoot, path.resolve(sub)).split(path.sep).join("/");
    const suiteFile = suiteRelative.startsWith("..") || path.isAbsolute(suiteRelative) ? undefined : suiteRelative;
    const probeFlag = flag("probe");
    const probeSetup = probeFlag ? await (async () => {
      // A probe (#200): one arm of a committed report rerun beside itself with an advice file replaced.
      if (!suiteFile) throw new Error(`a probe's suite is a file under the definition (${labRoot}); ${sub} is not`);
      const baselineFile = path.relative(labRoot, path.resolve(probeFlag)).split(path.sep).join("/");
      if (!baselineFile.startsWith("evals/reports/")) throw new Error(`a probe's baseline is a committed report under evals/reports/; ${probeFlag} is not`);
      const bytes = await readFile(path.join(labRoot, baselineFile));
      const parsed: unknown = JSON.parse(bytes.toString("utf8"));
      if (!isEvalReport(parsed)) throw new Error(`${baselineFile} is not an eval report`);
      if (isUninterpreted(parsed)) throw new Error(`${baselineFile} carries the placeholder interpretation; a probe is held to a report a person has read`);
      // The toolchain rule (#178): a baseline that names one is held to it in runProbe; one written before the field names none.
      if (!parsed.fingerprint.toolchain) console.log(`toolchain: ${baselineFile} records none (written before the field), so the probe's environment is not compared with the baseline's; the probe report records its own`);
      const advice: Record<string, string> = {};
      for (const value of rest.flatMap((a, i) => (a === "--advice" && rest[i + 1] ? [rest[i + 1]!] : []))) {
        const at = value.indexOf("=");
        if (at < 1) throw new Error(`--advice takes <profile>=<file>, not "${value}"`);
        const relative = path.relative(labRoot, path.resolve(value.slice(at + 1))).split(path.sep).join("/");
        if (relative.startsWith("..")) throw new Error(`the probe's advice file ${value.slice(at + 1)} is not under the definition; probe files live under evals/advice/`);
        advice[value.slice(0, at)] = relative;
      }
      const declaredProfiles = Object.keys(loadProfilesSync(path.join(labRoot, "profiles")));
      for (const profile of Object.keys(advice)) if (!declaredProfiles.includes(profile)) throw new Error(`--advice names profile "${profile}", which the definition does not declare (${declaredProfiles.sort().join(", ")})`);
      const obligationRef = flag("obligation");
      if (!obligationRef) {
        if (arms.length !== 1) throw new Error("an unbound probe names the one arm it reruns: --arm <name> (or bind it to a harness-edit with --obligation <id>)");
        return { baseline: { file: baselineFile, bytes }, baselineArm: arms[0]!, probeArm: flag("probe-arm") ?? "probe", advice };
      }
      // Bound: the harness-edit's prediction names the arms, and the report records which horizon it resolves.
      const instanceDir = path.resolve(flag("instance") ?? process.cwd());
      const o = await findObligation(new ObligationLedger(instanceDir), obligationRef);
      if (o.concern !== "policy-proposal" || o.consumer !== "S5" || (o.status !== "open" && o.status !== "acknowledged")) throw new Error(`obligation ${o.id.slice(0, 8)} is ${o.status} ${o.concern} owed to ${o.consumer}; a probe tests a proposal still owed to S5`);
      const message = (await readSignals(instanceDir)).find((m) => m.kind === "policy-proposal" && o.sources.includes(m.id));
      const edit = message?.kind === "policy-proposal" && isHarnessEdit(message.requestedChange) ? message.requestedChange : undefined;
      if (!edit) throw new Error(`obligation ${o.id.slice(0, 8)} is a plain proposal: it bets on no prediction, so there is no horizon to bind. Run an unbound probe with --arm`);
      const problems = await checkHarnessEdit(instanceDir, edit, { declaredProfiles });
      if (problems.length) throw new Error(`the proposal's harness-edit does not resolve against ${instanceDir}: ${problems.join("; ")}`);
      if (Object.keys(advice).join() !== edit.change.profile) throw new Error(`the harness-edit's change is against profile "${edit.change.profile}"; a bound probe overrides that one advice file and no other (--advice ${edit.change.profile}=<file>)`);
      const state = (await readPredictions(instanceDir)).find((p) => p.signal.id === edit.prediction)!;
      const horizon = state.horizons.find((h) => h.horizon.kind === "probe" && !h.horizon.report && h.status === "open");
      if (!horizon || horizon.horizon.kind !== "probe") throw new Error(`prediction ${state.signal.id} has no open probe horizon without a named report to bind (${state.horizons.map((h) => `[${h.index}] ${h.horizon.kind} ${h.status}`).join(", ")}); \`advice accept\` will refuse it under the probe rule`);
      const b = state.prediction.baseline;
      if ("report" in b && b.report !== reportFingerprint(bytes)) throw new Error(`prediction ${state.signal.id}'s baseline is the report with fingerprint ${b.report.slice(0, 12)}…, and ${baselineFile} is ${reportFingerprint(bytes).slice(0, 12)}…; the probe is held to the baseline the prediction named`);
      return { baseline: { file: baselineFile, bytes }, baselineArm: b.arm, probeArm: horizon.horizon.arm, advice, binding: { obligation: o.id, proposal: message!.id, prediction: state.signal.id, horizon: horizon.index }, metric: state.prediction.metric };
    })() : undefined;
    const common: Omit<Parameters<typeof runSuite>[1], "suite"> = {
      ...(reps === undefined ? {} : { repetitions: reps }),
      dispatcherFor: behaviour ? (suite.fixture === "fixture-service" && isServiceBehaviour(behaviour) ? serviceDispatchers(realExec, behaviour) : isBehaviour(behaviour) ? scriptedDispatchers(realExec, behaviour) : isPortfolioBehaviour(behaviour) ? portfolioDispatchers(realExec, behaviour) : serviceDispatchers(realExec, behaviour as never)) : (arm) => live!.host.dispatcher({ echo: false, extensions: arm.extensions.filter((e) => live!.host.extensions.includes(e)) }),
      owner: `${userInfo().username}@${hostname()}`, dispatcher: behaviour ? `scripted:${behaviour}` : "pi", model: behaviour ? "none" : evalPolicy.models.default.primary,
      policyPath: evalPolicyPath, ...(evalWritable || evalProtected ? { instance: { ...(evalWritable ? { writablePaths: evalWritable } : {}), ...(evalProtected ? { protectedPaths: evalProtected } : {}) } } : {}),
      interpretation, interpretedBy: flag("by") ?? (interpretationFile ? userInfo().username : UNINTERPRETED_BY), keepInstances: rest.includes("--keep"),
      onRun: (run, instance) => console.log(`  ${run.arm.padEnd(20)} rep ${run.repetition}  ${run.task.padEnd(12)} ${run.outcome.padEnd(8)} ${Object.entries(run.metrics).filter(([k]) => metricNames(suite.metrics).includes(k)).map(([k, v]) => `${k}=${v}`).join(" ")}${rest.includes("--keep") ? `  (${instance})` : ""}`),
    };
    const report = probeSetup
      ? await runProbe(realExec, { suite, suiteFile: suiteFile!, ...probeSetup, ...common })
      : await runSuite(realExec, { suite, ...(arms.length ? { arms } : {}), ...(suiteFile ? { suiteFile } : {}), ...common });
    console.log(`toolchain: ${describeToolchain(report.fingerprint.toolchain)}${report.fingerprint.toolchain ? ", read from the definition's repository before every run and once after the last" : " (no Nix or devenv shell, environment lock or package lock found)"}`);
    if (report.probe) {
      const p = report.probe;
      console.log(`probe: ${p.arm} (${p.advice.map((a) => `${a.profile} ← ${a.file} ${a.sha256.slice(0, 12)}…`).join(", ")}) beside ${p.baseline.arm}, held to ${p.baseline.file} under ${report.fingerprint.suite?.file} ${report.fingerprint.suite?.sha256.slice(0, 12)}…; cost ${p.cost.total} over ${p.cost.runs} run(s)${p.binding ? `; resolves prediction ${p.binding.prediction} horizon [${p.binding.horizon}] once interpreted and committed` : "; bound to no prediction"}${p.heldOut ? `; read over the held-out task(s) ${p.heldOut.tasks.map((t) => t.unitId).join(", ")}` : ""}`);
    }
    // A built-in is a count, read to one decimal; a declared rate or score needs its digits.
    for (const a of report.arms) console.log(`${a.arm}: ${a.runs} run(s); ${Object.entries(a.metrics).map(([m, s]) => `${m} ${formatSummary(s, isBuiltInMetric(m) ? 1 : 4)}`).join("; ")}`);
    for (const l of report.lifts) console.log(`  ${l.arm} vs ${report.probe?.baseline.arm ?? suite.baseline}: ${l.metric} ${l.delta >= 0 ? "+" : ""}${Number.isInteger(l.delta) ? l.delta : l.delta.toFixed(2)}${l.separated ? " (intervals separate)" : ""}`);
    // The per-task table (#201): means only, no interval at this n; a task's row includes what the earlier tasks left behind.
    if (report.tasks?.length) {
      console.log(`per task (the mean over repetitions; no interval: a task's mean is ${reps ?? suite.repetitions} number(s); tasks ran in order in one instance, so a row includes what earlier tasks left):`);
      const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
      for (const t of report.tasks) {
        const differing = t.differences.filter((d) => d.delta !== 0);
        console.log(`  ${t.task}: ${t.arms.map((a) => `${a.arm} n=${a.n}`).join(", ")}${differing.length ? "" : `; no arm differs from ${report.probe?.baseline.arm ?? suite.baseline}`}`);
        for (const arm of [...new Set(differing.map((d) => d.arm))]) console.log(`    ${arm} vs ${report.probe?.baseline.arm ?? suite.baseline}: ${differing.filter((d) => d.arm === arm).map((d) => `${d.metric} ${d.delta > 0 ? "+" : ""}${fmt(d.delta)}${d.leads ? ` (${d.leads} leads)` : ""}`).join("; ")}`);
      }
    }
    // A baseline that discriminates (#201): a report where the baseline failed on no outcome metric gave the gates nothing to catch.
    if (report.baseline) {
      const failed = report.baseline.metrics.filter((m) => m.failed);
      console.log(report.baseline.discriminates
        ? `baseline ${report.baseline.arm} failed on ${failed.map((m) => `${m.metric} (max ${m.max})`).join(", ")}: there was something to catch`
        : `nothing to catch: cost only — baseline ${report.baseline.arm} is 0 at its maximum on ${report.baseline.metrics.map((m) => m.metric).join(", ")}; its ablation arms are not evidence toward a retirement condition`);
    }
    const observedModels = report.fingerprint.modelsObserved ?? [];
    if (observedModels.length) console.log(`models observed: ${observedModels.join(", ")}${observedModels.length === 1 && observedModels[0] === report.fingerprint.model ? "" : ` — the run was declared on ${report.fingerprint.model}; the interpretation must say so`}`);
    for (const a of report.arms) if (a.route || (a.modelsObserved && Object.keys(report.fingerprint.modelsByArm ?? {}).length > 1)) console.log(`  ${a.arm}: ${a.route ? `route ${a.route.name} (${a.route.primary}); ` : ""}observed ${a.modelsObserved?.join(", ") || "none"}`);
    const out = flag("out");
    if (out) {
      await mkdir(path.dirname(path.resolve(out)), { recursive: true });
      await writeFile(path.resolve(out), `${JSON.stringify(report, null, 2)}\n`, "utf8");
      console.log(`report written to ${path.resolve(out)}${path.resolve(out).startsWith(REPORTS_DIR) ? " (committed reports are checked by `regulator check`)" : ""}`);
    }
  } else if (command === "spans") {
    const { projectSpans } = await import("@metacoding.io/regulator-core");
    const spans = await projectSpans(process.cwd());
    if (rest.includes("--json") || sub === "--json") for (const s of spans) console.log(JSON.stringify(s));
    else {
      for (const s of spans) console.log(`${s.startTime.slice(0, 19)}  ${s.parentSpanId ? "  " : ""}${s.name.padEnd(36)} ${s.status.padEnd(6)} ${s.attributes["vsm.regulator.id"] ?? ""}${s.attributes["vsm.redacted"] === true ? "  [redacted]" : ""}`);
      console.log(`${spans.length} span(s), ${new Set(spans.map((s) => s.traceId)).size} trace(s)`);
    }
  } else if (command === "misses") {
    const args = [sub, ...rest].filter((a): a is string => a !== undefined);
    const missFlag = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
    const definitionDir = missFlag("definition");
    const instanceDir = missFlag("instance") ?? process.cwd();
    const unitId = missFlag("unit");
    const view = await readSeamLedger({
      instanceDir,
      ...(unitId === undefined ? {} : { unitId }),
      ...(definitionDir === undefined ? {} : { definitionDir }),
    });
    if (args.includes("--json")) process.stdout.write(`${JSON.stringify(view, null, 2)}\n`);
    else process.stdout.write(renderSeamLedgerText(view));
  } else if (command === "review") {
    const { reviewDue } = await import("@metacoding.io/regulator-core");
    const { records } = await loadRegistry(path.join(labRoot, "registry"));
    const today = new Date().toISOString().slice(0, 10);
    const within = flag("within") ? Number(flag("within")) : 0;
    const due = rest.includes("--due") || sub === "--due" ? reviewDue(records, today, within) : records.filter((r) => r.status === "active").map((r) => ({ record: r, reviewBy: r.ownership.reviewBy, overdueDays: Math.round((Date.parse(today) - Date.parse(r.ownership.reviewBy)) / 86_400_000) }));
    for (const d of due) console.log(`${d.overdueDays > 0 ? `overdue ${d.overdueDays}d` : `due in ${-d.overdueDays}d`}`.padEnd(16) + `  ${d.reviewBy}  ${d.record.id}  ablation ${d.record.ablation?.switch ?? "—"}  retire when: ${d.record.retirement?.condition ?? "—"}`);
    console.log(`${due.length} record(s)${rest.includes("--due") || sub === "--due" ? ` overdue or due within ${within} day(s)` : ""}`);
  } else if (command === "check" || command === "docs") {
    // The definition check and the generated registry documents live in registry-cli.ts; reached from here so
    // `regulator check` and `regulator docs` are the commands the documentation names.
    process.argv = [process.argv[0]!, process.argv[1]!, command, ...[sub, ...rest].filter((a): a is string => a !== undefined)];
    await import("./registry-cli.js");
  } else if (command === "remind") {
    const delivered = await remindDue(process.cwd(), { policy: await interactionP() });
    for (const d of delivered) console.log(`${d.reminder ? "reminded " : "delivered"} ${describe(d.obligation)}`);
    console.log(`${delivered.length} delivered`);
  } else {
    usage();
  }
} catch (error) {
  console.error(`regulator: ${(error as Error).message}`);
  process.exit(1);
}
