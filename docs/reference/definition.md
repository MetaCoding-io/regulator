# Definition files

The definition is made of the files below, and each has a schema. The schemas are
TypeBox objects in `@metacoding.io/regulator-protocol`, and they are closed: an unknown
field is rejected, so a definition grows only when someone adds a field on purpose.
`regulator check` validates the whole set together, and the shipped definition under
`packages/regulator/` is the worked example for every file on this page.

## Workload

`workload/<name>.json` declares the kinds of work the orchestrator may dispatch, and what
each kind runs under. The loop itself is generic, so this file is where a workload's
behaviour lives.

| Field | Type | Meaning |
| --- | --- | --- |
| `name` | `^[a-z][a-z0-9-]*$` | the workload a contract names |
| `version` | integer ≥ 1 | bumped when the unit types change; a contract names the version as well as the name |
| `description` | string | |
| `unitTypes[]` | | |
| `unitTypes[].name` | string | the `unitType` a contract may name |
| `unitTypes[].description` | string | shown to the session |
| `unitTypes[].profile` | string | the capability profile the unit runs under; it must exist |
| `unitTypes[].checks` | [host check names](/reference/host-checks), each a name or `{ "name", "options" }` | the checks the host runs at the unit's revision to reach the technical verdict. Only `glossary-lint` takes an option, `commitMessages: "blocking" \| "advisory"`, and an option given to a check that does not take one fails the definition check |
| `unitTypes[].requiresContract` | boolean | `false` only for a type that may run without a contract; such a type must then run under a read-only profile |
| `unitTypes[].runner` | optional | how a unit of the type runs: `{ "kind": "session" }`, the default when the field is absent — a model under the profile's grant, opened by the host — or `{ "kind": "command", "argv", "timeoutMs"?, "outputs" }`, a program the control plane runs itself in the unit's worktree with no host and no model |
| `unitTypes[].runner.argv` | string[] | the program, in the shape a grader command has: the first argument that is a file under the definition is the program's file, made absolute when it runs and hashed into the attempt record so a report can say what produced the revision. A command naming no such file fails the definition check |
| `unitTypes[].runner.timeoutMs` | integer, optional | the program's own limit; the lesser of it and the policy's `wallClockMs` for the unit type is the timeout the program runs under. Wall-clock is a program's one budget: tokens, cost and turns are zero by construction |
| `unitTypes[].runner.outputs[]` | project-relative prefixes | the whole of what the program may write: a write anywhere else, found by diffing the worktree against itself before the run, is undone and refused as a dispatch error. Each prefix must fall inside the profile's writable paths and under none of its consent grants (a program cannot ask, so it may not write where a yes is required); the definition check refuses either. Empty means the program writes nothing |
| `metrics[]` | optional | the metrics this workload declares for the eval harness, each with its grader: a declaration, never an inference. A suite pre-registers a declared name as it does a built-in one |
| `metrics[].name` | `workload:<this workload>/<metric>` | namespaced to the workload that owns it; a declaration in another workload's name, or in an instrument's, fails the definition check |
| `metrics[].description` | string, required | what the number is, in a sentence; the status view and the report show it |
| `metrics[].kind`, `metrics[].direction` | `count` \| `rate` \| `score`; `lower` \| `higher` \| `none` | what the number is, and which way is better |
| `metrics[].instrument` | optional string | the instrument record whose judgment the metric is. Refused until that record exists with its held-out score; the record kind does not exist yet |
| `metrics[].grader.argv` | string[] | the command the host runs in the instance after each unit, with the first argument that is a file under the definition made absolute (the file's hash goes into the report's fingerprint; a command naming no such file fails the check). It reads the tree and writes one JSON line per metric, `{ "metric", "value", "observation"? }`; it never reads a unit's report, and it is never a model. `grader.timeoutMs` is optional |
| `tools[]` | optional | the tools this workload declares, each with its effect contract and the program that implements it: an action of the domain as a typed tool, not a path convention. The host registers a declared tool generically from the definition; a profile grants it by name, as it grants a built-in |
| `tools[].name` | `^[a-z][a-z0-9_]*$` | the name the model calls; may not be a built-in's, and one workload declares it |
| `tools[].description` | string | what the tool does, for the model; the host appends the consent rule when it derives one |
| `tools[].parameters` | JSON Schema, `"type": "object"` | the schema the model sees and the harness validates a call against, as for every tool |
| `tools[].effect` | `{ filesystem, execution, network, sideEffects }` | what happens in the world when it runs, on the [four axes](/concepts/coordination#profiles-grant-tools-by-effect) every built-in declares. The one thing the control plane derives from an effect: `sideEffects: "irreversible"` means a call needs a person's recorded yes before it runs, with no `consent[]` entry naming it ([Asking a person](/concepts/asking-a-person#the-consent-grant)). `execution: "arbitrary"` is refused: a declared tool is a program whose reach is its outputs |
| `tools[].program` | `{ argv, timeoutMs?, outputs }` | the program, in the command runner's shape: argv under the definition (hashed into the call's session entry), the prefixes it may write under as its whole reach — a write elsewhere is undone and the call refused — and an optional timeout. The outputs need not lie inside any profile's writable paths; a profile that grants an irreversible declared tool and may write under its outputs directly fails the check, since a plain write there would need no yes. It is run in the unit's worktree with the call's arguments on stdin as JSON, and its last stdout line (`{ "summary", "evidence"? }`, or the tail) is what the model is told |

The shipped `software-development` workload declares the unit types `plan`, `research`,
`implement`, `verify`, `integrate` and `close`. The `personal-finance` workload declares
the monthly close over a ledger, and the `portfolio` workload the period close of a
portfolio under management. A contract is loaded together with the workload it names,
so one instance may run several workloads. [Authoring a workload](/guide/authoring-a-workload)
says what a new one declares.

A unit type that runs a program keeps a `profile`, and it means something different
there: not a tool grant, since a program calls no tool, but the *effect declaration* the
definition check reads — where a unit of the type may write (`outputs` must fall inside
`writablePaths`), what needs a yes (`outputs` may not fall under `consent`), and that
nothing arbitrary runs beside it (a profile granting `bash` or any other
arbitrary-execution tool is refused on a command runner, since a program's reach is its
declared outputs and nothing wider). A program reports by its exit and its last stdout
line, so the profile need not grant `report_result`; its contract delegates nothing and
leaves nothing unresolved, since a program has no judgment to report, and the loop
refuses one that does. The `portfolio` workload's `plan-rebalance` and `harvest-losses`
are the shipped command runners; the [command runner](/reference/regulators#reg-control-command-runner-v1)
record says what the runner trusts and what it does not.

A workload may also declare *tools* (`tools[]`): the domain's own actions, each with an
effect contract. The `portfolio` workload declares `place_trade`, the one way a trade
list comes to exist under `trades/pending/`, whose program copies the proposed list byte
for byte after a person's yes. The [declared tool](/reference/regulators#reg-control-declared-tool-v1)
record says what the host does with a declaration and what it does not, and
[session tools](/reference/tools#tools-a-workload-declares) says how one runs.

A unit type and the profile it runs under are named separately on purpose, and the
names do not line up one to one. In the shipped workload, `implement` and `integrate`
both run under the `implement` profile. `plan`, `verify` and `close` run under
`research`, which is read-only. The `research` unit type runs under `intelligence`,
which is `research` plus `report_intelligence` and `ask_human`. The two names describe different
things: the profile is the grant, while the unit type is the kind of work and the
checks that judge it, so several kinds of work can share one grant.

## Capability profiles

`profiles/<name>.json` declares what a unit may use and where it may write. A profile is
a grant over the *effects* the tools declare, and the definition check reads it that
way: in a read-only profile every granted tool's declared effect must be read-only, and
the check refuses a profile that calls itself read-only while granting anything else.

Writing a record into the control plane's own stores does not count as a write to the
domain. `report_result`, `report_intelligence`, `propose_policy_change` and `remember`
all write there, so a read-only profile can grant them and still report. A profile that
a contracted unit type runs under must grant `report_result`, since without it no unit
of that type could close, and `regulator check` refuses a workload whose contracted unit
type runs under a profile that leaves it out. The grant belongs in the declaration; at
run time the contract extension also adds the tool to the session's surface as a
backstop, so a session that loads a contract can always report.

| Field | Type | Meaning |
| --- | --- | --- |
| `name` | string | the name a workload's unit type refers to |
| `description` | string | |
| `tools[]` | tool names | the active tool set of the session. Every tool declares its effect: filesystem, execution, network or side effects |
| `writablePaths[]` | path prefixes | where `write` and `edit` may land. The manifest's `--writable` overrides it for an instance, but never for a read-only profile |
| `thinkingLevel` | optional | the host's thinking setting for the session |
| `advice[]` | strings, optional for one release | the profile's advice, inline. It has moved to the [advice file](#advice) beside the profile; the field stays optional for one release so a definition migrates by moving the text, and `regulator check` refuses a profile that carries both the field and a file |
| `consent[]` | grants, optional | the calls that need a person's recorded yes before they run. Each entry names a `tool`; `paths[]` narrows `write` and `edit` to project-relative prefixes, `pattern` is a regular expression over a `bash` command, and an entry with neither guards every call of the tool. The host's interception refuses a guarded call until the ledger holds an accepted consent for the unit whose recorded call covers it ([Asking a person](/concepts/asking-a-person#the-consent-grant)) |

`regulator check` reads a consent grant against the profile's own grant: the guarded
tool must be one the profile grants, a guarded path must start with one of its writable
paths, a pattern must be a regular expression on a tool with arbitrary execution, and
one entry guards one way. A profile that guards a write and also grants `bash` is warned
about, naming the profile and the path, unless a `bash` entry's pattern covers that
path: the shell is not path-gated, so without one the grant is enforced on the named
tool's calls only. A grant is a declaration; the one thing derived from an effect is the
consent on a tool the workload declares with `sideEffects: "irreversible"`, which needs
no entry here (`tools[]`, above).

The shipped profiles are `implement`, `research`, `intelligence`, `bookkeeper`,
`manager` and `auditor`. `implement` may write and edit under `src/` and `test/`, and
its `bash` is not gated by path. `research` and `auditor` are read-only. `intelligence` adds `report_intelligence`, a
record, and `ask_human`, whose effect is irreversible, so it is not read-only by effect; all three may propose, since a
`propose_policy_change` record is admitted as read-only by effect. `bookkeeper` and `auditor` are the profiles for
the ledger, and `bookkeeper` guards `write` and `edit` under `payments/pending/`;
`manager` is the portfolio's, with no grant of its own: `trades/pending/` is outside its
writable paths, and the consent on a trade list is derived from `place_trade`'s declared
effect.
[Coordination](/concepts/coordination#profiles-grant-tools-by-effect) explains the
effect axes and what counts as read-only.

## Advice

`advice/<profile>.md` is what every unit of a profile is told beyond its grant, one
Markdown file per profile, with one `- ` bullet per line. It is advice: a model may
ignore it, and nothing a gate enforces lives here. It is a file of its own, and not a
field of the profile, so that a proposal can name it by path and a command can write it
without being able to write a grant. That is the accept-path split, and
`DEFINITION_WRITERS` in `@metacoding.io/regulator-protocol` declares it: identity lands
through `identity accept`, advice through `advice accept`, and everything that executes
or grants (a profile's tools and writable paths, a unit type, a check, a policy, a
suite) only through a merged change to the definition's repository. The
[enforcement boundary](/reference/boundary) renders the three classes as *Who writes the
definition*.

`regulator check` refuses an advice file that names no declared profile, a profile with
no advice file and no inline `advice[]`, a profile that carries both, and a definition
directory in none of the three classes. A profile may have an empty file: it says the
profile is told nothing beyond its grant. A file longer than the budget policy's
`advice.maxChars` is a warning, not a problem.

`init` copies the seed into an instance as `regulator/advice/<profile>.md`, beside
`regulator/identity/`, and from then on the instance's copy is what the profiles
extension renders into the session and what `advice accept` writes. `advice promote`
carries an accepted file back from the instance to the definition. The shipped
definition has one file per shipped profile, with the text the profiles carried inline
before the move; the rendered section is byte-identical.

## Budget and model policy

`policies/default.json`, with `finance.json` and `portfolio.json` beside it, set the ceilings per attempt, the
attempts per unit, and the models each unit type may use.

| Field | Type | Meaning |
| --- | --- | --- |
| `name`, `version`, `description` | | |
| `budgets.default` | ceiling | the ceiling applied to every unit type the policy does not list |
| `budgets.byUnitType.<type>` | partial ceiling | overrides the default field by field |
| `models.default` | route | `primary` and `fallback[]`, tried in that order; a model outside the route is never used |
| `models.byUnitType.<type>` | route | |
| `coordination.oscillationThreshold` | integer | the number of reversals of the same file within one unit before the thrash detector raises `oscillation` |
| `identity.maxChars` | integer, optional | the number of characters of rendered identity a unit's prompt carries before the rendering is cut; 12000 unless set. `check`, `doctor` and the session all measure against it and warn once it is passed, and nothing is refused |
| `identity.canary` | `{ marker, misses }`, optional | the behavioral canary: `marker` is what every reply must begin with (`{unit}` stands for the unit id), `misses` the consecutive replies without it before the host records an advisory `audit-finding`. Unset, nothing is rendered and nothing is read. The shipped `default` declares `[{unit}]` with 2 |
| `advice.maxChars` | integer, optional | the same for a profile's advice file; 4000 unless set. `check`, `doctor` and the session's status line warn with the size, the limit and the cut, and `advice accept` refuses a file over it rather than accept advice a unit would not see |
| `memory.maxChars` | integer, optional | the number of characters of operational memory a unit's prompt carries before older or unscoped facts are omitted; 4000 unless set. `doctor` and the session warn when current memory exceeds it, keeping scoped and newest facts first |

A ceiling is made of `tokens`, `cost` (which is optional), `wallClockMs`, `turns` and
`attempts`. The budget meter counts as the session runs and ends the attempt at the
first ceiling it reaches. The recovery policy then sees that failure under the cause
`budget-exhausted`.

## Recovery policy

`policies/recovery.json` says what S3 does with a blocked unit. Each rule is a list of
actions for one cause. The Nth failure of that cause on one unit takes the Nth action of
the rule, and once the rule runs out the last action repeats. `fallback` is the rule for
a cause no rule names, which covers `unknown` and any cause a shorter policy leaves out.
The one exception is `context-degradation`: with no rule for it, the attempt is routed as
`no-report`, and the shipped policy declares none
([Recovery](/concepts/recovery#from-cause-to-action)).

| Field | Meaning |
| --- | --- |
| `name`, `version`, `description` | the policy's name, its version and what it is for. A recovery decision cites the version it was taken under |
| `rules[]` | one rule per `cause`, with its `actions[]` in the order they are taken |
| `fallback` | the actions for a cause no rule names |

| Causes | Actions |
| --- | --- |
| `no-report`, `invalid-report`, `budget-exhausted`, `check-failure`, `tool-error`, `timeout`, `environment`, `conflict`, `oscillation`, `context-degradation`, `ambiguity`, `dispatch-error`, `unknown` | `retry`, `repair`, `remediate`, `replan`, `clarify`, `pause`, `escalate`, `abort` |

`retry` and `repair` spend an attempt, and once the unit's attempt ceiling is reached
either of them becomes `escalate`. The other five, every action except `abort`, are
*waiting* actions. For those, the loop records the decision and opens an obligation for
the consumer the routing policy names, and the unit holds until that obligation is
dispositioned. [Recovery, budgets and model routes](/concepts/recovery) explains how a
failure becomes a cause and how a cause becomes an action.

## Routing policy

`policies/routing.json` says what the instance owes for each message it records, and
who a unit waits on.

| Field | Meaning |
| --- | --- |
| `name`, `version`, `description` | the policy's name, its version and what it is for |
| `rules[]` | one rule per message `kind`: the `minSeverity` at which a message of that kind opens an obligation, and the `consumer` it is opened for (`S3`, `S5` or `human`). A message below that line is noted and stays in the trace |
| `impactSeverity` | maps the impact an uncertainty signal *reports* (`low`, `medium`, `high` or `critical`) to the severity the router uses. The mapping exists because a reported impact is a claim, and a claim is not a severity |
| `recovery` | the consumer for each waiting recovery action: `remediate`, `replan`, `clarify`, `pause` and `escalate` |
| `blocksAtOrAbove` | the severity at or above which an open obligation that names a unit vetoes that unit's dispatch and close |
| `floors[]` | each floor is a `pattern`, a regular expression over the message's subject and observation; the `severity` a matching message is raised to at least; and the `reason`. The shipped floor raises anything naming an invariant or the identity to `blocking` |

The severities, from lowest to highest, are `info`, `advisory`, `blocking` and
`critical`.

## Interaction policy

`policies/interaction.json` says how the instance interrupts a person, and who may
answer.

| Field | Meaning |
| --- | --- |
| `name`, `version`, `description` | the policy's name, its version and what it is for |
| `timeoutsMs` | a timeout per interaction kind (`recap`, `choice`, `clarification`, `consent`, `uat`). When one expires, the timeout is recorded and the unit pauses |
| `attention.blockingPerAttempt` | how many blocking interrupts an attempt may spend before `ask_human` refuses the next one. Attention is the scarcest budget |
| `reminderAfterMs` | an obligation owed to a person that is still open this long after its last delivery is delivered again; the minimum is one minute |
| `waitCeilingMs` | optional. A unit paused on a question nobody has answered for this long is routed under the recovery policy's `timeout` cause and its lease is released. The question itself stays open and keeps its veto. When the field is unset, which is the shipped default, the unit waits |
| `people[]` | one entry per person: `name`, `resolveUpTo` (the highest severity this person may disposition), `acceptRisk` and `actAsS5` |

Only `recap` continues without an answer. That rule is a protocol constant, so no policy
can make silence into consent. Every `--by` on the CLI is checked against `people[]`,
and a name that is not listed may disposition nothing. The check matches the name as it
was asserted; authenticating that the person is who they claim is the deployment's
responsibility.
[Asking a person](/concepts/asking-a-person) explains the kinds, the pause and the
attention budget.

## Intelligence policy

`policies/intelligence.json` declares the sensors `regulator watch` runs: S4 without a
model. A sensor is a program over the instance on a schedule, or a glob over its files,
and when it fires it raises the same `intelligence-signal` a `research` unit raises
through `report_intelligence`, with the sensor's provenance where the unit would be. The
router opens the obligation; nothing replans. The file is optional: a definition without
it declares no sensors, and the watcher runs none. A sensor belongs to the workloads
whose unit types it affects, and `regulator watch` runs only the sensors of the
workloads the instance runs — the workloads of its units, or the one `--workload <name>`
names — since a sensor over one workload's domain has nothing to read in another's
instance; `--intelligence <file>` reads a policy from elsewhere.

| Field | Meaning |
| --- | --- |
| `name`, `version`, `description` | the policy's name, its version and what it is for; all three are required |
| `programTimeoutMs` | the ceiling every sensor program runs under; the lesser of it and a program's own `timeoutMs` applies |
| `sensors[].name` | `^[a-z][a-z0-9-]*$`, once per policy |
| `sensors[].description` | required: what the sensor watches for, in a sentence |
| `sensors[].provenance` | what the signal is raised under: `sensor:<name>`, the sensor's own name. The definition check refuses any other |
| `sensors[].affects[]` | the unit *types* the signal bears on, each one some workload declares. The signal names them as `type:<unitType>`, the router opens one obligation per entry holding the type, and the progression veto matches it when a unit of the type is dispatched later, which is when the unit a sensor's signal concerns usually exists |
| `sensors[].severity` | the severity the signal is raised at: the declaration's claim about what the firing is worth; the router derives what it acts on. At or above the routing policy's `blocksAtOrAbove`, the obligation holds the type until a person dispositions it |
| `sensors[].expiresAfterMs` | how long a firing stays current, from the time it fires (at least a minute): the signal's `expiresAt`. A signal that expires while an obligation it opened is still open gets one advisory obligation saying so |
| `sensors[].schedule.everyMs` | the schedule trigger: the program runs when at least this long has passed since its last run (at least a second; no cron). Needs `program` |
| `sensors[].program` | the program a scheduled sensor runs, in the command runner's shape (`argv`, `timeoutMs`?, `outputs`): the first argument that is a file under the definition is the program's file, hashed into the signal's evidence. `outputs` must be empty — a sensor reads the instance and never writes it; a write is undone and the run refused. It runs in the instance (the base checkout, not a worktree) with nothing on stdin and `REGULATOR_SENSOR` in its environment |
| `sensors[].glob` | the glob trigger: a pattern over paths relative to the instance (`*` and `?` within a segment, `**` across them, `{a,b}`); a matching file the watcher's cursor has not seen is the event, and the signal's observation names it. The first tick seeds the cursor and fires on nothing. No program |

A sensor has one trigger, not two and not none. A scheduled program says whether it
fires on its last stdout line: `{ "fires": false }`, optionally with an `observation`,
or `{ "fires": true, "claim", "observation", "evidence": [...], "severity"?,
"confidence"?, "expiresAt"? }`, where the optional fields speak for this firing over
the declaration. Exit 0 with anything else, a non-zero exit, a timeout or a stray write
is a failed run: an advisory `operational-signal` naming the sensor, noted by the router
and never an obligation. A sensor that still fires on the next tick raises nothing while
an earlier signal with the same claim is current (unrouted, holding an open obligation,
or not yet expired), so there is one open obligation per sensor and claim.

The shipped policy declares the portfolio workload's three sensors, with their programs
under `workload/portfolio/sensors/`: `drift-band` (a weight further from the latest target
than `benchmark.json`'s band; affects `plan-rebalance`), `harvest-threshold` (an open lot
whose unrealised loss is worth more at the applicable rate in `tax.json` than the trading
and opportunity costs `harvest.json` prices, by the fixture's own `harvestEvaluation`;
affects `harvest-losses`) and `new-export` (a glob
over `positions/` and `prices/`; affects `ingest-positions`). The
[portfolio example](/examples/portfolio) runs them. Every threshold is the definition's
claim about what matters, not evidence that it does; the `sensor-intake` record says so.

## Work contracts

`contracts/**.json` are the work contracts, and each says what one unit is for. Only S3
writes contracts, and no model-facing path ever sets `provenance.createdBy`.

| Field | Meaning |
| --- | --- |
| `kind` | `task` |
| `id`, `version` | a new version is a new contract, and the report names the version it answered |
| `unitId`, `unitType` | the unit type must exist in the workload named by `workload.name`/`workload.version` |
| `objective`, `contribution` | what the unit is to do, and why that matters to the whole |
| `constraintRefs[]` | the regulator ids or invariant ids the unit runs under |
| `fixed[]` | decisions already made, each with `id`, `subject`, `decision`, `authorityRef` and an optional `rationale`. An authority reference takes one of four forms and must resolve, or the contract is refused: `INV-nnn` (an invariant the instance's identity declares), `reg.<area>.<name>.v<n>` (a registry record), `human:<name>` (a person the interaction policy names under `people[]`, with an optional note after the name), or `obligation:<id>` (an open obligation, typically an accepted decision) |
| `delegated[]` | decisions the unit may make, each with `id`, `subject` and `bounds`. A delegation without bounds is abdication. The choice the unit made must appear in the report unless `requiredReport` is `false` |
| `unresolved[]` | decisions nobody has made, each with `id`, `subject`, `reason`, a `handling` (`resolve-before-execution`, `defer`, `stub-boundary`, `research` or `policy-clarification`) and an optional `obligationRef` |
| `expectedEvidence[]` | each with `id`, `description`, a `class` (`file`, `command`, `test`, `runtime`, `semantic` or `model`), `required`, and optionally a `check` the host can observe, `{ kind: "export-signature", module, export, arity }`, `{ kind: "behaviour-probe", module, export, cases[] }` (each case specifying `args[]` and either `returns` or `throws`), `{ kind: "inherited-tests", exempt[] }`, or `{ kind: "identity-untouched", exempt[] }`, whose `exempt` names one or more of `flake.nix`, `flake.lock`, `devenv.nix`, `devenv.lock`, `devenv.yaml` the unit may change (#178). A `runtime`, `semantic` or `model` expectation without a check needs a human acceptance before it counts |
| `provenance` | `createdBy: "S3"`, `createdAt`, and optionally `sourceRevision` and `predecessor` |

The unit answers its contract with a result report, sent through `report_result` (see
[session tools](/reference/tools#report_result)). The report has these fields:

| Field | Meaning |
| --- | --- |
| `contractId`, `contractVersion`, `attempt`, `reportedAt` | which contract, at which version, on which attempt, and when. The host stamps them; the unit supplies the rest |
| `summary` | what was done |
| `evidence[]` | evidence references, each with a required `ref`, a `class` (`file`, `command`, `test`, `runtime`, `semantic` or `model`), an optional `observation` and an optional revision |
| `delegatedResults[]` | one per delegated decision: the `decisionId`, the `choice` and an optional `rationale`. An entry is required unless the delegation said `requiredReport: false` |
| `unresolvedOutcomes[]` | one per unresolved decision, by its `decisionId`, with a `note` and an `outcome`, either `preserved` (left as found) or `surfaced` (raised for someone else). There is no *settled* outcome, because settling an unresolved decision is not the unit's to do |
| `emergentDecisions[]` | decisions the contract did not allocate, each with a `subject`, a `choiceOrQuestion` and a `consequenceIfWrong` (`low`, `medium` or `high`) |
| `deviations[]` | departures from a `fixed-decision`, a `constraint`, the `scope` or an `interface`, each with a required `description` and an optional `ref` |
| `residualUncertainty[]` | each with a `subject`, a `reason` and a `consequenceIfWrong` |

A report is bound to one contract version and one attempt, and it is never revised. The
contract check refuses a report that leaves a delegated decision unreported or a
required expectation unaddressed. At close, each emergent decision and each deviation
becomes an `operational-signal`, and each residual uncertainty becomes an
`uncertainty-signal`; the router then treats them like any other message. [Work
contracts and reports](/concepts/contracts) explains why the contract is shaped this
way and how the verdict reads it.

## Eval suites

`evals/<name>.json` describes a suite. The harness runs a suite either headlessly,
against scripted behaviours, or live, through the host.

| Field | Meaning |
| --- | --- |
| `name`, `version`, `description` | the suite's name, its version and what it runs. The version bumps whenever `tasks[]`, `arms[]` or `metrics[]` change, and a report is comparable only with reports of the same suite version: a report records the version it ran, and the status and Assurance views mark one whose suite is now declared at a newer version |
| `fixture` | the fixture directory, relative to the definition |
| `tasks[]` | contract files, run in order in one instance per repetition |
| `arms[]` | each arm has a `name`, a `description`, the `extensions[]` the dispatcher loads for a live run, the `checks[]` the implement unit type runs under this arm (names, or names with options, as in the workload), and `identity`, which says whether the identity is seeded. An ablation arm also names the record it `ablates` and the `switch`: `none`, or one of `check:`, `extension:`, `loop:`, `policy:` and `tool:` followed by a target. Two optional fields make an arm differ from another in one thing alone. `route` names a model route of the budget policy (`default`, or a unit type the policy routes) that the arm's units are dispatched under in place of their own, so a model-tier arm tells the model's contribution from a gate's; the check refuses a name no budget policy declares. `advice` maps a declared profile to an advice file under `evals/advice/`, seeded into the arm's instances in place of the definition's `advice/<profile>.md`, which is what a probe of a `harness-edit` is; the check refuses an undeclared profile, a missing file and one over `advice.maxChars` |
| `repetitions`, `metrics[]`, `baseline` | how many runs each arm gets, the metrics the report summarizes, and the arm the others are compared against. A metric is one of the twenty-eight built-ins or a name a workload or instrument declares (`workload:<name>/<metric>` or `instrument:<id>/<metric>`, above); a declared name the definition does not carry fails the check. An entry is the name alone or `{ "name", "optimise": true }`, and at most one declared metric may be marked: it is the one an optimiser could select on, every other is reported only, and a built-in may not be marked. The metrics are pre-registered, so the interpretation of the result is a person's |
| `heldOut[]` | optional: task files, each one of `tasks[]`, that a probe reports its metric over and that a `harness-edit` probed under this suite may not be derived from. The tasks still run in order with the rest; only the probe's reading is restricted to them. It may not repeat a task or name every task. No shipped suite declares one |

The harness can throw a `check` or `extension` switch without a code change. A `loop`,
`policy` or `tool` switch on a record means the opposite: an ablation of that regulator
needs a code change.

Three directories sit beside the suites. `evals/reports/` holds the committed reports,
`evals/interpretations/` the interpretation a person wrote for each, and `evals/advice/`
the advice files a probe arm overrides with: inputs to an eval, never seeded into an
instance.

An eval report carries a fingerprint of what it ran on, together with a person's
interpretation:

| In the report | What it says |
| --- | --- |
| `generatedAt` | when the report was written |
| `fingerprint` | Node, platform and architecture; the Pi pin; the harness revision; the `dispatcher` (`scripted:<behaviour>` for a headless run, `pi` for a live one through the Pi host); the `model` the policy routed to and, for a live run, `modelsObserved` and `modelsByArm`, the models the units' ledgers name; the registry's size and the policy versions; the `suite` file and its hash; each declared metric's grader command with the hash of the file it ran from (and `judgeModel` for `model-judgment` instruments); `adviceByArm`, each advice override with its hash; and the `toolchain` every run ran under. A report over runs under different toolchains is refused |
| `arms[]`, `lifts[]`, `runs[]` | each arm's summary per metric with a 95% interval, each non-baseline arm's difference from the baseline with whether the intervals separate, and every run |
| `tasks[]` | the per-task table: per task, arm and metric, the mean over repetitions and the difference from the baseline. No interval: it is for reading where in the sequence a difference appears |
| `baseline` | whether the baseline arm failed at all on the pre-registered outcome metrics. When it did not, `discriminates` is false, the report is labelled cost-only, and its ablation arms are not evidence toward a retirement condition |
| `probe` | on a probe's report only: the committed report and arm it was run against, the arm under the change and its advice with hashes, the `harness-edit` it tests, and the held-out reading |
| `interpretation`, `interpretedBy` | required: a report without one is a table |

`regulator eval` writes a
placeholder in place of the interpretation when it is run without `--interpretation`,
and `regulator check` refuses a report under `evals/reports/` that still carries that
placeholder. [Evidence about the
regulators](/concepts/evidence-about-the-regulators) explains arms, ablation, the
metrics and the interpretation rule.

## Registry records

`registry/regulators/<id>.json` holds one record per regulator. A record without a
limitation does not pass the check, and a record whose `reviewBy` date has passed fails
it too.

| Field | Meaning |
| --- | --- |
| `id` | `reg.<area>.<name>.v<n>` |
| `name`, `status` | the status is `proposed`, `active` or `retired`. A retired record keeps its history and skips the implementation and evidence checks |
| `vsmFunction` | `S1` to `S5`, or `S3*` |
| `purpose`, `absorbs.failureClass`, `absorbs.description` | what the regulator is for, and the failure it absorbs |
| `mechanism.level` | one of `type`, `deterministic-gate`, `typed-tool`, `model-judgment` or `prompt` |
| `mechanism.implementation`, `mechanism.enforcementPoints[]` | the implementing file, and the places where the gate bites. Each enforcement point is `{ where, point, note? }`. `where` is one of `host` (a session event the Pi host subscribes to, or `dispatcher`), `tool` (a registered tool's execute), `loop` (a step of the S3 loop or the unit lifecycle), `cli` (a `regulator` subcommand) or `check` (`checkRegistry` or `checkDefinition`), and `point` comes from that place's closed list in `packages/protocol/src/registry.ts` (`ENFORCEMENT_POINTS`). A point that is not on its list fails the check |
| `authority.may[]`, `authority.mayNot[]` | |
| `evidence.tests[]`, `evidence.lastVerifiedRevision` | test files that must exist, and optionally the revision they were last verified at |
| `channels`, `scope`, `cost` | `channels.consumes[]` and `channels.emits[]`, what the regulator reads and writes; `scope.subjects[]` and `scope.resources[]`, what it applies to and what it claims; `cost.description`, with an optional `cost.measured`, what it costs to run |
| `limitations[]` | at least one is required, and a limitation that names later work has a row in [build debt](/DEBT) |
| `ownership.owner`, `ownership.introduced`, `ownership.reviewBy` | |
| `introducedIn` | the package version that first shipped the record, or `unreleased` for one added since the last release; the release commit rewrites `unreleased`, and the release workflow refuses to publish while a record still says it |
| `ablation.switch`, `ablation.note` | the eval arm that runs with this regulator off |
| `retirement.condition` | when the regulator may be retired, typically once ablation shows no significant regression across model versions and suites |

The [regulators](/reference/regulators) page, the
[enforcement boundary](/reference/boundary) and the [viability case](/reference/viability)
are all rendered from these records by `regulator docs`; the viability case also reads
`registry/pathologies.json`, the [pathology catalog](/PATHOLOGIES)'s rows, each naming the
regulators that absorb it by record id.

## Instrument records

`registry/instruments/<id>.json` holds one card per predictive or evaluative instrument
(an instrument informs rather than refuses, and is graded on calibration rather than an
enforcement boundary). An active instrument without `calibration` or an overdue `reviewBy`
date fails `checkRegistry`.

| Field | Meaning |
| --- | --- |
| `id` | `inst.<area>.<name>.v<n>` (or dotted segments ending in `.v<n>`) |
| `name`, `status`, `vsmFunction`, `purpose` | the instrument's name, status (`proposed`, `active` or `retired`), VSM function and purpose |
| `estimates` | the quantity the instrument estimates |
| `level`, `judgeModel` | mechanism level: `base-rate`, `smoothed`, `fitted` or `model-judgment`. When `level` is `model-judgment`, `judgeModel` is required and `checkDefinition` refuses a card whose `judgeModel` matches any budget-policy route's `primary` (Lanham collusion check) |
| `implementation` | path to the implementing file, verified in a source checkout |
| `evidence.tests[]`, `evidence.lastVerifiedRevision` | test files that cover the instrument, and optionally the revision last verified |
| `calibration.metric`, `calibration.heldOutScore`, `calibration.report`, `calibration.measuredAt`, `calibration.sampleSize`, `calibration.note` | held-out calibration score and the report that measured it; required for `active` instruments, and what `instrumentHeldOutScore` reads for judged metrics |
| `metrics[]` | optional `MetricDeclaration` entries owned by this instrument (`instrument:<id>/<metric>`), each with `name`, `description`, `kind`, `direction`, `grader` and optional `instrument` |
| `channels`, `scope`, `cost` | `channels.consumes[]` and `channels.emits[]`; `scope.subjects[]` and `scope.resources[]`; `cost.description` and optional `cost.measured` |
| `limitations[]` | at least one stated limitation is required |
| `ownership.owner`, `ownership.introduced`, `ownership.reviewBy` | ownership and calendar review date |
| `ablation.switch`, `ablation.note` | ablation switch and note |
| `retirement.condition` | when the instrument may be retired |
| `introducedIn` | semver version that first shipped the card, or `unreleased` |

## Identity seed

The four S5 files are `identity/IDENTITY.md`, `INVARIANTS.md`, `GLOSSARY.md` and
`BOUNDARIES.md`. A person writes them and the parser reads them. `init` copies the seed
into an instance, and from then on the instance's copy is what units see and what
`identity accept` writes. `identity promote` carries an accepted file back from the
instance to the definition. The [advice files](#advice) are the second seed, with the
same shape: seeded by `init`, protected in the instance, written by `advice accept`,
promoted by `advice promote`.

`INVARIANTS.md` declares one invariant per section. The parser refuses a file that
declares none, and it refuses a malformed heading. A section looks like this:

```markdown
## INV-005 — The statement is the bank's

No unit writes under `statements/`.

Checked by: the manifest's protected prefixes at the profile grant; `identity-untouched` at closeout.
```

The shipped seed declares four invariants. INV-001 says the identity is
write-protected, INV-002 says a proposal is not policy, INV-003 says audit is
independent of self-report, and INV-004 says memory is not identity. Each one names the
mechanism that checks it. A contract cites an invariant as `authorityRef: "INV-003"`,
and the routing policy's shipped floor raises any message that names one to `blocking`.

`GLOSSARY.md` has a section headed `## Words this instance does not use`, and
`glossary-lint` reads it. Each line in that section is a refused word, or a
comma-separated list of them, followed by the word to say instead:

```markdown
- task, job, ticket (say unit)
```

`BOUNDARIES.md` is the identity's own statement of what the system does not do, and it
is written by hand. It is a different document from the enforcement boundary
(`BOUNDARY.md`), which is rendered from the registry records.

## Instance manifest

The manifest is not part of the definition, since `init` writes it into the instance. A
person declares its contents, though, so it belongs beside the definition files. The
[instance layout](/reference/instance#the-manifest) describes its fields.
