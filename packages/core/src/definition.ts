/**
 * The definition check (lesson 12): a control plane is declared, not
 * assembled, so the declaration is checked as a whole. Profiles, the
 * workload, the policies and the identity are each validated, and the
 * references between them must resolve — a unit type's profile exists, a
 * policy's unit types exist, a check name is one the host runs, the identity
 * set is complete, every profile has its advice file and no file names a
 * profile nobody declared, and every directory of the definition falls in a
 * class of `DEFINITION_WRITERS` (#110), and a suite pre-registers only
 * metrics the definition carries — built in, or declared beside the workload
 * that owns them with a grader file the report can fingerprint (#129), and a
 * profile's consent grants name tools it grants and paths it may write, with
 * the shell bypass warned about (#60), and a unit type that runs a program
 * names a file under the definition and reaches only where its profile's
 * effect declaration lets a unit write and no yes is required (#122), and a
 * workload's declared tools carry an effect, a name of their own and a
 * program under the definition, with a profile judged by the effects it
 * grants, declared ones included (#121), and an intelligence policy's sensors
 * affect unit types a workload declares, write under their own provenance,
 * run a program under the definition that declares no outputs, and have one
 * trigger (#123). The registry has its own check; this is the rest.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  CapabilityProfileSchema, DEFINITION_WRITERS, EvalReportSchema, EvalSuiteSchema, HOST_CHECK_NAMES, PolicyDefinitionSchema, UNINTERPRETED_MARKER, WorkloadDefinitionSchema, assertValid, definitionClassOf, isIntelligencePolicy, isInteractionPolicy, isPolicyDefinition, isRecoveryPolicy, isRoutingPolicy, isUninterpreted, seedDirFor, type CapabilityProfile, type EvalReport, type EvalSuite, type IntelligencePolicy, type InteractionPolicy, type PolicyDefinition, type RecoveryPolicy, type RoutingPolicy, type WorkloadDefinition, CHECK_OPTIONS, checkName, checkNames, type CheckEntry,
  isBuiltInMetric, metricNames, optimisedMetrics, parseDeclaredMetric, isCommandRunner, isWorkloadDefinition, runnerOf,
} from "@metacoding.io/regulator-protocol";
import { adviceContextBudget, adviceMaxChars, readAdviceSet, type AdviceSet } from "./advice.js";
import { checkConsentGrants, consentBypassWarnings } from "./consent.js";
import { checkDeclaredTools, declaredEffectsOfWorkloads, declaredToolsOf } from "./declared-tools.js";
import { identityContextBudget, identityMaxChars, readIdentity, type IdentitySet } from "./identity.js";
import { readOnlyViolations, withDeclaredEffects } from "./effects.js";
import { declaredInstrumentMetricsOf, declaredMetricsOf, graderFile, instrumentHeldOutScore } from "./metrics.js";
import { loadInstruments } from "./registry.js";
import { namedRoute, routeFor, routeNames } from "./policy.js";
import { isReadOnlyProfile } from "./profiles.js";
import { checkCommandRunner, commandRunnerShapeHints } from "./runners.js";
import { checkIntelligencePolicy } from "./sensors.js";

export interface DefinitionProblem {
  file: string;
  message: string;
}

export interface CheckedDefinition {
  dir: string;
  profiles: CapabilityProfile[];
  workloads: WorkloadDefinition[];
  policies: PolicyDefinition[];
  recovery: RecoveryPolicy[];
  routing: RoutingPolicy[];
  interaction: InteractionPolicy[];
  /** The intelligence policies (#123): the sensors the watcher runs. None declared is a definition that watches nothing. */
  intelligence: IntelligencePolicy[];
  identity: IdentitySet;
  /** The advice files under advice/, one per declared profile (#110). */
  advice: AdviceSet;
  /** Eval suites under evals/ and committed reports under evals/reports/ (lesson 14). */
  evals: EvalSuite[];
  reports: EvalReport[];
  problems: DefinitionProblem[];
  /** What is true and worth knowing, and refuses nothing: the identity set or an advice file over its context budget. */
  warnings: DefinitionProblem[];
}

/**
 * The package's own code and tooling beside the definition: not definition files, so not placed in a class. Everything
 * else under the root that is a directory must be declared by `DEFINITION_WRITERS` before anything reads it.
 */
/** Directories beside the definition that are not it: the code, its build, and `figures/`, which `regulator docs --write` renders from the definition and nothing reads back. */
const NOT_DEFINITION_DIRS: ReadonlySet<string> = new Set(["src", "dist", "node_modules", "figures"]);

async function jsonFiles(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
}

/** The options a check entry carries that the check does not take. */
function unknownCheckOptions(entry: CheckEntry): string[] {
  if (typeof entry === "string") return [];
  const takes: readonly string[] = CHECK_OPTIONS[entry.name] ?? [];
  return Object.keys(entry.options).filter((o) => !takes.includes(o));
}

export async function checkDefinition(dir: string): Promise<CheckedDefinition> {
  const out: CheckedDefinition = { dir, profiles: [], workloads: [], policies: [], recovery: [], routing: [], interaction: [], intelligence: [], identity: await readIdentity(path.join(dir, seedDirFor("identity"))), advice: { dir: path.join(dir, seedDirFor("advice")), files: {}, problems: [] }, evals: [], reports: [], problems: [], warnings: [] };
  const problem = (file: string, message: string) => out.problems.push({ file, message });

  // The workloads are read before the profiles for the one thing a profile check needs from them (#121): the tools they
  // declare, whose effects a profile is judged by beside the built-ins. Their own problems are reported in their turn below.
  const workloadFiles: Array<{ file: string; value: unknown; error?: Error }> = [];
  for (const file of await jsonFiles(path.join(dir, "workload"))) {
    try {
      workloadFiles.push({ file, value: JSON.parse(await readFile(path.join(dir, "workload", file), "utf8")) });
    } catch (error) {
      workloadFiles.push({ file, value: undefined, error: error as Error });
    }
  }
  const declaredWorkloads = workloadFiles.map((w) => w.value).filter(isWorkloadDefinition);
  const effects = withDeclaredEffects(declaredEffectsOfWorkloads(declaredWorkloads));

  const profileFiles = await jsonFiles(path.join(dir, "profiles"));
  if (!profileFiles.length) problem("profiles/", "no profiles declared: the definition grants no capabilities");
  for (const file of profileFiles) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "profiles", file), "utf8"));
      assertValid(CapabilityProfileSchema, value, `profile ${file}`);
      if (value.name !== path.basename(file, ".json")) problem(`profiles/${file}`, `declares profile "${value.name}"; the file name must match`);
      if (value.description.toLowerCase().includes("read-only") && value.writablePaths.length === 0) {
        const violations = readOnlyViolations(value.tools, effects);
        if (violations.length && !/not read-only by declared effect/i.test(value.description)) problem(`profiles/${file}`, `says read-only but grants ${violations.join(", ")}, whose effects are not read-only`);
      }
      // Consent grants (#60): a declaration over the profile's own grant, so a guarded tool must be granted and a guarded
      // path writable; the shell bypass is true and worth knowing, and refuses nothing.
      for (const p of checkConsentGrants(value)) problem(`profiles/${file}`, p.message);
      for (const w of consentBypassWarnings(value)) out.warnings.push({ file: `profiles/${file}`, message: w.message });
      out.profiles.push(value);
    } catch (error) {
      problem(`profiles/${file}`, (error as Error).message);
    }
  }

  for (const { file, value, error: parseError } of workloadFiles) {
    try {
      if (parseError) throw parseError;
      assertValid(WorkloadDefinitionSchema, value, `workload ${file}`);
      out.workloads.push(value);
      for (const type of value.unitTypes) {
        const profile = out.profiles.find((p) => p.name === type.profile);
        const runner = runnerOf(type);
        // A command runner (#122): the program's file is under the definition, and its reach is its declared outputs — inside the
        // profile's writable paths, under no consent grant, with no arbitrary execution granted beside it.
        if (isCommandRunner(runner)) for (const message of await checkCommandRunner({ root: dir, type, runner, ...(profile ? { profile } : {}) })) problem(`workload/${file}`, message);
        if (!profile) problem(`workload/${file}`, `unit type "${type.name}" runs under profile "${type.profile}", which is not declared under profiles/`);
        // A unit nothing bounds may not change anything: a unit type that runs without a contract must run under a
        // profile whose every tool is read-only by declared effect. The flag is a grant, and this is where it is checked.
        else if (!type.requiresContract && !isReadOnlyProfile(profile, effects)) {
          problem(`workload/${file}`, `unit type "${type.name}" runs without a contract but its profile "${type.profile}" grants ${readOnlyViolations(profile.tools, effects).join(", ")}, whose effects are not read-only: a unit no contract bounds may not write`);
        }
        // A contracted unit closes only by reporting: a profile that does not grant the report tool makes every unit of
        // the type end as no-report (found by the first live drift run, 0.1.2). The grant is the profile's to declare.
        // A program's report is its exit and its output, read by the loop; no tool is called, so no grant is needed.
        else if (type.requiresContract && !isCommandRunner(runner) && !profile.tools.includes("report_result")) {
          problem(`workload/${file}`, `unit type "${type.name}" runs under a contract but its profile "${type.profile}" does not grant report_result: a contracted unit closes only by reporting, and the grant belongs in the declaration (the contract extension adds the tool as a backstop)`);
        }
        for (const entry of type.checks) {
          const check = checkName(entry);
          if (!(HOST_CHECK_NAMES as readonly string[]).includes(check)) problem(`workload/${file}`, `unit type "${type.name}" names check "${check}", which the host does not run (known: ${HOST_CHECK_NAMES.join(", ")})`);
          for (const option of unknownCheckOptions(entry)) problem(`workload/${file}`, `unit type "${type.name}" gives check "${check}" the option "${option}", which it does not take${CHECK_OPTIONS[check]?.length ? ` (it takes ${CHECK_OPTIONS[check]!.join(", ")})` : ""}`);
        }
      }
      // Declared metrics (#129): a declaration is data beside what owns it. The name must be this workload's, each name
      // once, the grader must be a file under the definition (what the report fingerprints), and a judged metric — one
      // with an instrument ref — waits until the instrument record exists with its held-out score.
      const declaredNames = new Set<string>();
      for (const metric of value.metrics ?? []) {
        const parsed = parseDeclaredMetric(metric.name);
        if (!parsed || parsed.owner !== "workload" || parsed.id !== value.name) problem(`workload/${file}`, `declares metric "${metric.name}", which belongs to ${parsed?.owner === "instrument" ? `instrument "${parsed.id}": an instrument's metric is declared on its record` : `workload "${parsed?.id}": a declaration lives beside the workload that owns it`}`);
        if (declaredNames.has(metric.name)) problem(`workload/${file}`, `declares metric "${metric.name}" twice`);
        declaredNames.add(metric.name);
        if (!(await graderFile(dir, metric.grader.argv))) problem(`workload/${file}`, `metric "${metric.name}" declares the grader \`${metric.grader.argv.join(" ")}\`, and no argument of it is a file under the definition: the grader's file is what the report fingerprints, and it is missing`);
        if (metric.instrument !== undefined && (await instrumentHeldOutScore(dir, metric.instrument)) === undefined) problem(`workload/${file}`, `metric "${metric.name}" is judged by instrument "${metric.instrument}", and no instrument record carries its held-out score: a judged metric waits on the record (open questions §4, #49)`);
      }
      // Declared tools (#121): a name of the tool's own, an object schema, an effect that agrees with its outputs and never
      // says arbitrary execution, a program under the definition; and, where consent is derived from the effect, no profile
      // that grants the tool and reaches its outputs by a plain write (refused) or a shell (warned).
      const elsewhere = new Map([...declaredToolsOf(declaredWorkloads.filter((w) => w.name !== value.name))].map(([name, d]) => [name, d.workload]));
      const declared = await checkDeclaredTools({ root: dir, workload: value, profiles: out.profiles, elsewhere });
      for (const message of declared.problems) problem(`workload/${file}`, message);
      for (const message of declared.warnings) out.warnings.push({ file: `workload/${file}`, message });
    } catch (error) {
      // The schema refuses a command runner without an argv as it refuses any shape fault; the fault is named when it is that one.
      const hints = commandRunnerShapeHints(value);
      problem(`workload/${file}`, hints.length ? `${(error as Error).message} ${hints.join("; ")}` : (error as Error).message);
    }
  }
  if (!out.workloads.length) problem("workload/", "no workload declared");

  for (const file of await jsonFiles(path.join(dir, "policies"))) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "policies", file), "utf8"));
      if (isPolicyDefinition(value)) {
        out.policies.push(value);
        const types = new Set(out.workloads.flatMap((w) => w.unitTypes.map((t) => t.name)));
        for (const name of [...Object.keys(value.budgets.byUnitType ?? {}), ...Object.keys(value.models.byUnitType ?? {})]) {
          if (!types.has(name)) problem(`policies/${file}`, `names unit type "${name}", which no workload declares`);
        }
      } else if (isRecoveryPolicy(value)) out.recovery.push(value);
      else if (isRoutingPolicy(value)) {
        out.routing.push(value);
        for (const floor of value.floors ?? []) {
          try { new RegExp(floor.pattern); } catch { problem(`policies/${file}`, `floor pattern "${floor.pattern}" is not a regular expression`); }
        }
      } else if (isInteractionPolicy(value)) {
        out.interaction.push(value);
        if (!value.people.length) problem(`policies/${file}`, "names nobody: no obligation owed to a person can ever be dispositioned");
      } else if (isIntelligencePolicy(value)) {
        // Sensors (#123): each affects a unit type some workload declares, writes under its own name, has one trigger, and a
        // scheduled one runs a program under the definition that declares no outputs.
        out.intelligence.push(value);
        const types = new Set(out.workloads.flatMap((w) => w.unitTypes.map((t) => t.name)));
        for (const message of await checkIntelligencePolicy({ root: dir, policy: value, unitTypes: types })) problem(`policies/${file}`, message);
      } else assertValid(PolicyDefinitionSchema, value, `policy ${file} (not a budget, recovery, routing, interaction or intelligence policy)`);
    } catch (error) {
      problem(`policies/${file}`, (error as Error).message);
    }
  }
  if (!out.policies.length) problem("policies/", "no budget policy declared");
  if (!out.recovery.length) problem("policies/", "no recovery policy declared");
  if (!out.routing.length) problem("policies/", "no routing policy declared");
  if (!out.interaction.length) problem("policies/", "no interaction policy declared: nothing says how long to wait for a person or who may answer");
  for (const p of out.identity.problems) problem("identity/", p);
  // A long set is valid and partly unseen (#51): a warning, not a problem, since the check refuses nothing over it. The limit is
  // the budget policy's (#91): the one named "default", as the software workload's units run under; a deployment raises it there.
  const defaultPolicy = out.policies.find((p) => p.name === "default") ?? out.policies[0];
  const budget = identityContextBudget(out.identity, identityMaxChars(defaultPolicy));
  if (budget.warning) out.warnings.push({ file: "identity/", message: budget.warning });

  // Advice (#110): a file per declared profile, no file for an undeclared one, and no profile carrying the text twice while
  // the inline field lasts its one release of overlap. Over the budget policy's `advice.maxChars` is a warning, as for identity.
  out.advice = await readAdviceSet(out.advice.dir, out.profiles.map((p) => ({ name: p.name, inline: (p.advice?.length ?? 0) > 0 })));
  for (const p of out.advice.problems) problem(p.file, p.message);
  for (const [profile, text] of Object.entries(out.advice.files)) {
    const cut = adviceContextBudget(profile, text, adviceMaxChars(defaultPolicy));
    if (cut.warning) out.warnings.push({ file: `advice/${profile}.md`, message: cut.warning });
  }

  // Evals (lesson 14): a suite is part of the declaration — its tasks must exist, its baseline must be an arm, its checks must be
  // ones the host runs, and an ablation arm must say which switch it throws. A committed report must validate, or it is a rumour.
  for (const file of await jsonFiles(path.join(dir, "evals"))) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "evals", file), "utf8"));
      assertValid(EvalSuiteSchema, value, `eval suite ${file}`);
      out.evals.push(value);
      if (!value.arms.some((a) => a.name === value.baseline)) problem(`evals/${file}`, `baseline "${value.baseline}" is not an arm`);
      const names = new Set<string>();
      for (const arm of value.arms) {
        if (names.has(arm.name)) problem(`evals/${file}`, `arm "${arm.name}" is declared twice`);
        names.add(arm.name);
        for (const entry of arm.checks) for (const option of unknownCheckOptions(entry)) problem(`evals/${file}`, `arm "${arm.name}" gives check "${checkName(entry)}" the option "${option}", which it does not take`);
        for (const check of checkNames(arm.checks)) if (!(HOST_CHECK_NAMES as readonly string[]).includes(check)) problem(`evals/${file}`, `arm "${arm.name}" names check "${check}", which the host does not run`);
        if (arm.ablates && !arm.switch) problem(`evals/${file}`, `arm "${arm.name}" ablates ${arm.ablates} but names no switch`);
        if (arm.switch?.startsWith("check:") && checkNames(arm.checks).includes(arm.switch.slice("check:".length))) problem(`evals/${file}`, `arm "${arm.name}" switches off ${arm.switch} but still runs that check`);
        // A model-tier arm (#201) names a route of a budget policy; a name no budget policy declares would dispatch on a guess.
        if (arm.route && !out.policies.some((p) => namedRoute(p, arm.route!))) problem(`evals/${file}`, `arm "${arm.name}" names route "${arm.route}", which no budget policy declares (${out.policies.map((p) => `${p.name}: ${routeNames(p).join(", ")}`).join("; ") || "no budget policy"})`);
        // A probe arm (#200) overrides a declared profile's advice with a file under the definition, inside the advice budget.
        for (const [profile, adviceFile] of Object.entries(arm.advice ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
          if (!out.profiles.some((p) => p.name === profile)) { problem(`evals/${file}`, `arm "${arm.name}" overrides the advice of profile "${profile}", which the definition does not declare (${out.profiles.map((p) => p.name).sort().join(", ") || "none"})`); continue; }
          const resolved = path.resolve(dir, adviceFile);
          if (path.relative(dir, resolved).startsWith("..") || path.isAbsolute(adviceFile)) { problem(`evals/${file}`, `arm "${arm.name}" overrides ${profile}'s advice with "${adviceFile}", which is not a file under the definition`); continue; }
          let text: string;
          try { text = await readFile(resolved, "utf8"); } catch { problem(`evals/${file}`, `arm "${arm.name}" overrides ${profile}'s advice with "${adviceFile}", which does not exist`); continue; }
          if (!text.trim()) { problem(`evals/${file}`, `arm "${arm.name}" overrides ${profile}'s advice with "${adviceFile}", which is empty`); continue; }
          const cut = adviceContextBudget(profile, text, adviceMaxChars(defaultPolicy));
          if (cut.truncated) problem(`evals/${file}`, `arm "${arm.name}" overrides ${profile}'s advice with "${adviceFile}", which renders to ${cut.chars} characters over the ${cut.max} a unit's prompt carries (\`advice.maxChars\`): a probe of advice a unit would not see whole measures the cut, not the edit`);
        }
      }
      // The held-out slice (#200): task files the suite runs, named once each.
      const heldOut = value.heldOut ?? [];
      for (const task of heldOut) if (!value.tasks.includes(task)) problem(`evals/${file}`, `holds out "${task}", which is not one of its tasks`);
      if (new Set(heldOut).size !== heldOut.length) problem(`evals/${file}`, "holds out a task twice");
      if (heldOut.length && heldOut.length === value.tasks.length) problem(`evals/${file}`, "holds out every task: a held-out slice is the part a proposal was not derived from, so something must be left to derive it from");
      // Pre-registration over declared metrics (#129): a declared name the definition does not carry is refused, not
      // warned about — a report summarizes only what was declared before the run. At most one declared metric is marked
      // as the optimisation target; the built-ins are reported only.
      const declared = declaredMetricsOf(out.workloads);
      const loadedInstruments = await loadInstruments(path.join(dir, "registry"));
      const instrumentMetrics = declaredInstrumentMetricsOf(loadedInstruments.instruments);
      const registered = new Set<string>();
      const judgedInstruments: Array<{ metric: string; id: string; judgeModel: string }> = [];
      for (const name of metricNames(value.metrics)) {
        if (registered.has(name)) problem(`evals/${file}`, `pre-registers "${name}" twice`);
        registered.add(name);
        if (isBuiltInMetric(name) || declared.has(name)) continue;
        if (instrumentMetrics.has(name)) {
          const entry = instrumentMetrics.get(name)!;
          if (entry.instrument.calibration?.heldOutScore === undefined) problem(`evals/${file}`, `pre-registers "${name}", whose instrument "${entry.instrument.id}" carries no held-out calibration score`);
          if (entry.instrument.judgeModel) judgedInstruments.push({ metric: name, id: entry.instrument.id, judgeModel: entry.instrument.judgeModel });
          continue;
        }
        const parsed = parseDeclaredMetric(name);
        if (parsed?.owner === "instrument") {
          const owner = loadedInstruments.instruments.find((inst) => inst.id === parsed.id && inst.status !== "retired");
          if (owner) problem(`evals/${file}`, `pre-registers "${name}", which instrument "${owner.id}" does not declare`);
          else problem(`evals/${file}`, `pre-registers "${name}", an instrument's metric, and no instrument record declares it: the instrument record kind does not exist yet (open questions §4)`);
        } else {
          const owner = out.workloads.find((w) => w.name === parsed?.id);
          problem(`evals/${file}`, `pre-registers "${name}", which ${owner ? `workload "${owner.name}" does not declare (it declares ${owner.metrics?.length ? owner.metrics.map((m) => m.name).join(", ") : "no metrics"})` : `no workload declares (no workload "${parsed?.id}")`}`);
        }
      }
      const targets = optimisedMetrics(value.metrics);
      if (targets.length > 1) problem(`evals/${file}`, `marks ${targets.length} metrics optimise (${targets.join(", ")}): at most one declared metric is the optimisation target, and every other is reported only`);
      for (const target of targets) if (isBuiltInMetric(target)) problem(`evals/${file}`, `marks "${target}" optimise, but a built-in is reported only: only a declared metric may be the optimisation target`);
      const taskRoutes: Array<{ unitType?: string; workload?: string }> = [];
      for (const task of value.tasks) {
        let raw: string;
        try { raw = await readFile(path.join(dir, task), "utf8"); } catch { problem(`evals/${file}`, `task "${task}" does not exist`); continue; }
        try {
          const parsedTask = JSON.parse(raw) as { unitType?: unknown; workload?: { name?: unknown } };
          taskRoutes.push({
            ...(typeof parsedTask?.unitType === "string" ? { unitType: parsedTask.unitType } : {}),
            ...(typeof parsedTask?.workload?.name === "string" ? { workload: parsedTask.workload.name } : {}),
          });
        } catch {
          taskRoutes.push({});
        }
      }
      // Lanham model-collusion rule (#49): a judge must not share the primary model of any task unitType or arm route it evaluates.
      if (judgedInstruments.length && out.policies.length) {
        const hasDefaultArm = value.arms.some((a) => !a.route);
        for (const { metric, id, judgeModel } of judgedInstruments) {
          const seen = new Set<string>();
          if (hasDefaultArm) {
            for (const { unitType, workload } of taskRoutes) {
              const policy = (workload ? out.policies.find((p) => p.name === workload) : undefined) ?? defaultPolicy;
              if (!policy) continue;
              const primary = unitType ? routeFor(policy, unitType).primary : policy.models.default.primary;
              if (primary === judgeModel) {
                const key = `unit:${policy.name}:${unitType ?? "default"}:${primary}`;
                if (seen.has(key)) continue;
                seen.add(key);
                problem(`evals/${file}`, `pre-registers "${metric}" (instrument "${id}") with judgeModel "${judgeModel}", which collides with primary model "${primary}" for ${unitType ? `unitType "${unitType}"` : "default route"} in policy "${policy.name}": Lanham model-collusion rule forbids judging a unit with its own primary model (#49)`);
              }
            }
          }
          for (const arm of value.arms) {
            if (!arm.route) continue;
            for (const policy of out.policies) {
              const route = namedRoute(policy, arm.route);
              if (route && route.primary === judgeModel) {
                const key = `arm:${arm.name}:${policy.name}:${arm.route}:${route.primary}`;
                if (seen.has(key)) continue;
                seen.add(key);
                problem(`evals/${file}`, `pre-registers "${metric}" (instrument "${id}") with judgeModel "${judgeModel}", which collides with arm "${arm.name}" route "${arm.route}" primary model "${route.primary}" in policy "${policy.name}": Lanham model-collusion rule forbids judging a unit with its own primary model (#49)`);
              }
            }
          }
        }
      }
      try { await readdir(path.join(dir, value.fixture)); } catch { problem(`evals/${file}`, `fixture "${value.fixture}" does not exist`); }
    } catch (error) {
      problem(`evals/${file}`, (error as Error).message);
    }
  }
  for (const file of await jsonFiles(path.join(dir, "evals", "reports"))) {
    try {
      const value: unknown = JSON.parse(await readFile(path.join(dir, "evals", "reports", file), "utf8"));
      assertValid(EvalReportSchema, value, `eval report ${file}`);
      out.reports.push(value);
      if (!out.evals.some((s) => s.name === value.suite.name)) problem(`evals/reports/${file}`, `reports on suite "${value.suite.name}", which evals/ does not declare`);
      // A report over the declared suite version says the same optimisation target the suite marks: what a run was selected on is not the report's to choose.
      const declaredSuite = out.evals.find((s) => s.name === value.suite.name && s.version === value.suite.version);
      if (declaredSuite && (optimisedMetrics(declaredSuite.metrics)[0] ?? undefined) !== value.suite.optimise) problem(`evals/reports/${file}`, `says the optimisation target was ${value.suite.optimise ? `"${value.suite.optimise}"` : "none"}, but suite ${value.suite.name} v${value.suite.version} marks ${optimisedMetrics(declaredSuite.metrics)[0] ? `"${optimisedMetrics(declaredSuite.metrics)[0]}"` : "none"}`);
      // The number is never the conclusion: a committed report without a person's reading of it is a table, not evidence.
      if (isUninterpreted(value)) problem(`evals/reports/${file}`, `carries the placeholder interpretation ("${UNINTERPRETED_MARKER}", by "${value.interpretedBy}"); re-run with --interpretation <file> --by <who>, or do not commit it`);
    } catch (error) {
      problem(`evals/reports/${file}`, (error as Error).message);
    }
  }

  // Who writes it (#110): a directory of the definition that no class of DEFINITION_WRITERS declares is refused, so a
  // new kind of definition file is declared — with the path an accepted proposal against it takes — before anything reads it.
  let entries: Array<{ name: string; isDirectory(): boolean }> = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { entries = []; }
  for (const entry of entries.filter((e) => e.isDirectory() && !e.name.startsWith(".") && !NOT_DEFINITION_DIRS.has(e.name)).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!definitionClassOf(entry.name)) problem(`${entry.name}/`, `is a definition directory in no class of DEFINITION_WRITERS (${DEFINITION_WRITERS.map((w) => w.class).join(", ")}): declare who writes it, and through which path, before anything reads it`);
  }
  return out;
}
