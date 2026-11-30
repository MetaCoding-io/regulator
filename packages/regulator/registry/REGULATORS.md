# Regulators

Generated from `registry/regulators/*.json` by `regulator docs`. Do not edit by hand.

Every regulator in the control plane has a record here: the failure it absorbs, the level of the mechanism hierarchy it
works at (a type, a deterministic gate, a typed tool, model judgment, or prompt advice), where in the code it bites,
the tests that show it, what it may and may not do, and — the field that matters most — what it does not catch. A gate
with no stated limitation does not pass `regulator check`; the limitations are collected into `BOUNDARY.md`, the
enforcement boundary. Each record also names the switch that turns it off for an eval arm, the condition under which it
would be retired, and the date by which a person reviews it; `regulator review --due` lists what is owed.

The table is the index; the cards below it, one per record, are the source of truth for what each regulator does and
does not do. `since` is the package version that first shipped the record.

| ID | Name | Function | Level | Status | Review by |
| --- | --- | --- | --- | --- | --- |
| `reg.identity.advice-context.v1` | Advice context | S5 | prompt | active | 2027-03-01 |
| `reg.authority.advice-decision.v1` | Advice decision path | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.algedonic.delivery.v1` | Algedonic delivery | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.behavioral-canary.v1` | Behavioral canary | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.audit.behaviour-check.v1` | Behaviour check (export-signature & behaviour-probe) | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.control.budget-guard.v1` | Budget guard | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.canary-watch.v1` | Credential canary watch | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.audit.closeout-gate.v1` | Closeout gate | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.control.command-runner.v1` | Command runner (a unit that runs a program) | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.control.contract-advice.v1` | Contract advice section | S3 | prompt | active | 2027-03-01 |
| `reg.control.contract-preserving-compaction.v1` | Contract-preserving compaction | S3 | model-judgment | active | 2027-03-01 |
| `reg.control.declared-tool.v1` | Declared tool (a workload's own action, with an effect contract) | S3 | typed-tool | active | 2027-03-01 |
| `reg.identity.definition-check.v1` | Definition check | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.identity.definition-writers.v1` | Definition writers (the accept-path split) | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.authority.disposition-authority.v1` | Disposition authority | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.doctor.v1` | Doctor (the operating check) | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.coordination.effect-journal.v1` | Effect journal | S2 | deterministic-gate | active | 2027-03-01 |
| `reg.assurance.eval-harness.v1` | Eval harness and graders | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.control.evidence-preflight.v1` | Evidence preflight | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.control.failure-observer.v1` | Failure observer | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.glossary-lint.v1` | Glossary lint | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.identity.identity-context.v1` | Identity context | S5 | prompt | active | 2027-03-01 |
| `reg.authority.identity-promotion.v1` | Identity and advice promotion (the release path) | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.identity-untouched-check.v1` | Identity-untouched check (the instance's harness-owned files) | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.authority.identity-write-gate.v1` | Identity write gate | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.inherited-tests-check.v1` | Inherited tests check | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.identity.instance-manifest.v1` | Instance manifest (regulator init) | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.intelligence.intelligence-intake.v1` | Intelligence intake | S4 | typed-tool | active | 2027-03-01 |
| `reg.algedonic.interaction-contract.v1` | Interaction contract (ask_human) | S5 | typed-tool | active | 2027-03-01 |
| `reg.control.memory-store.v1` | Operational memory store | S3 | typed-tool | active | 2027-03-01 |
| `reg.control.model-router.v1` | Model router | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.control.obligation-router.v1` | Obligation router | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.algedonic.outbox-watcher.v1` | Outbox watcher | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.algedonic.pause-gate.v1` | Pause gate | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.audit.post-merge-check.v1` | Post-merge check | S3* | deterministic-gate | retired | 2026-12-01 |
| `reg.audit.pre-merge-trial.v1` | Pre-merge trial | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.assurance.prediction-resolution.v1` | Prediction resolution | S3* | deterministic-gate | active | 2027-03-01 |
| `reg.control.profile-write-grant.v1` | Profile write grant | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.control.progression-veto.v1` | Progression veto | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.authority.project-trust-rule.v1` | Project trust rule | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.authority.proposal-intake.v1` | Proposal intake | S5 | typed-tool | active | 2027-03-01 |
| `reg.control.recovery-router.v1` | Recovery router | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.identity.regulator-lifecycle.v1` | Regulator lifecycle | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.coordination.reintegration.v1` | Reintegration guard | S2 | deterministic-gate | active | 2027-03-01 |
| `reg.control.result-report-gate.v1` | Result report gate | S3 | deterministic-gate | active | 2027-03-01 |
| `reg.authority.s5-decision.v1` | S5 decision path | S5 | deterministic-gate | active | 2027-03-01 |
| `reg.intelligence.sensor-intake.v1` | Sensor intake (S4 declared in the definition) | S4 | deterministic-gate | active | 2027-03-01 |
| `reg.assurance.span-projection.v1` | Span projection (OpenTelemetry GenAI) | S3* | type | active | 2027-03-01 |
| `reg.coordination.thrash-detector.v1` | Thrash detector | S2 | deterministic-gate | active | 2027-03-01 |
| `reg.coordination.unit-lease.v1` | Unit lease gate | S2 | deterministic-gate | active | 2027-03-01 |
| `reg.control.unit-lifecycle.v1` | Unit lifecycle | S3 | type | active | 2027-03-01 |
| `reg.authority.vendor-write-gate.v1` | Vendor write gate | S5 | deterministic-gate | retired | 2026-12-01 |
| `reg.control.work-contract-gate.v1` | Work contract gate | S3 | deterministic-gate | active | 2027-03-01 |

## Advice context

`reg.identity.advice-context.v1` · S5 · prompt · active · unreleased

**Purpose.** Render the active profile's advice — the instance's regulator/advice/<profile>.md — into the unit's system prompt from the file on each session, as the profiles extension's section beside the grant, byte for byte as the profile's inline advice[] rendered before the advice became a file. The advice a unit is told is a file a person can read, a proposal can target by path, and `advice accept` can write; it is not a field inside the grant and it never lives in the transcript. Mirrors identity-context for the second seeded file set.

**Absorbs.** `uninformed-unit` — What a unit of a profile is told lives inside the same JSON file as the profile's tools and writable paths, so nobody can change the advice without being able to change the grant, a proposal against the advice has no file to name, and a reader cannot see what a unit was told without reading the grant.

**Mechanism.** `../regulator-pi/src/profiles.ts` at `host:session_start` (read regulator/advice/<profile>.md from the working tree the unit sees, and the budget policy's advice.maxChars; the status line says what is cut), `host:before_agent_start` (section regulator_profile: the grant, then the advice file cut at advice.maxChars; one warning per session when it is cut)

**Channels.** consumes `regulator/advice/<profile>.md (worktree)`, `the budget policy's advice.maxChars` · emits `system-prompt section`

**Scope.** subjects advice, profile · resources regulator/advice/

**Cost.** The advice file's length in every prompt of the profile, capped at the budget policy's `advice.maxChars` (4000 characters by default, about 1000 tokens); Pi diffs sections, so unchanged advice is a cache hit.

**May.**
- render the profile's advice as a prompt section
- say in the status line and once per session that the advice was cut

**May not.**
- change advice
- make advice binding (the gate, the bash watch and the closeout check do)
- render a grant the profile does not declare

**Evidence.** `../regulator-pi/src/profiles.test.ts`, `src/profiles.test.ts`, `../core/src/advice.test.ts`

**Limitations.**
- Level 5 by design: what is rendered is advice. A model can ignore it; what keeps the file what a person decided is the write gate (identity-write-gate), the bash watch and the identity-untouched check.
- The advice rendered is the worktree's copy, which a unit's shell can change before the session reads it; the closeout check compares the branch to the base, so a changed copy is a failing check, not changed advice.
- Rendering is cut at the budget policy's `advice.maxChars` (4000 characters unless the policy says otherwise); a file longer than that is partly advice the model never sees. The cut is reported — `regulator check` and `regulator doctor` warn with the size, the limit and the file, the session's status line says so and the session warns once — and refuses nothing: shortening the file is a person's decision (docs/DEBT.md row 46).
- Outside an instance that carries the file (a session run by hand in a plain checkout, or an instance initialized before advice was a file set) the grant alone renders, or the inline advice a profile still carries during the one release of overlap; nothing says the unit was told less than the definition intends.

**Ownership.** regulator-maintainers · introduced 2026-10-25 · review by 2027-03-01

**Ablation.** `extension:profiles` — Shares the profiles extension with the profile write grant: an arm without it renders no advice and grants nothing by profile either. The drift suite's control arm runs without identity and the host checks, not without profiles; a per-profile advice override on an arm is slice 3 of the accept-path split.

**Retirement condition.** Retire the rendered section when the drift suite shows no conformance loss across three model versions with the section off and the gates on: the grant and the contract carry the unit alone.


## Advice decision path

`reg.authority.advice-decision.v1` · S5 · deterministic-gate · active · unreleased

**Purpose.** The one path that changes an advice file: `regulator advice accept`, run by a named person, on an obligation owed to S5 that a proposal opened against `advice/<profile>.md`. It writes the proposed file into the instance's regulator/advice/ under S5 authority (the same authorizeWrite the gate refuses operational callers), refuses a file that is not the one the proposal names — in its typed `harness-edit` payload (#138; the host first checks the payload against the stores, prediction-resolution) or, for a plain proposal, in its subject — or that no declared profile owns, refuses content that is empty or over the budget policy's `advice.maxChars`, commits on the base branch citing the obligation, and resolves the obligation as accepted with the commit. `advice reject` resolves it as rejected and changes nothing. Mirrors the S5 decision path (s5-decision) for the second accept path of the split (DEFINITION_WRITERS, class `advice`): advice is what every unit of a profile is told, which is policy, not operations, so the grant is `actAsS5`.

**Absorbs.** `proposal-with-no-decider` — A proposal against a profile's advice is recorded and owed to S5, and then a person edits the advice file by hand with no link to what was asked, or edits the profile's grant while they are at it, or never does, and the obligation sits open with no way to close it honestly.

**Mechanism.** `src/cli.ts` at `cli:advice accept` (proposal owed to S5, actAsS5, clean tree, declared profile's file named by the harness-edit payload (checked against the stores first) or by a plain proposal's subject, non-empty and under advice.maxChars; authorizeWrite s5-authority, git commit, ledger.resolve accepted citing the prediction when there is one), `cli:advice reject` (ledger.resolve rejected)

**Channels.** consumes `obligation (policy-proposal, owed to S5: a harness-edit naming its profile, or a plain proposal whose subject names advice/<profile>.md)`, `a proposed file` · emits `commit on the base branch`, `obligation-resolved (accepted | rejected)`

**Scope.** subjects advice, obligation · resources regulator/advice/, base branch

**Cost.** One commit per accepted proposal; no model calls.

**May.**
- write one advice file under S5 authority
- commit it citing the obligation
- resolve the proposal's obligation

**May not.**
- accept a proposal a unit made for itself (a unit has no S5 authority)
- write outside regulator/advice/
- write a profile's grant (tools, writable paths): that is the declaration's path, a merged change
- write a file other than the one the proposal names
- be called by a tool

**Evidence.** `src/cli.test.ts`, `../core/src/advice.test.ts`, `../core/src/predictions.test.ts`

**Limitations.**
- Who may act as S5 is the interaction policy's `actAsS5` grant, checked before the write; the name on `--by` is asserted, not authenticated. A grant narrower than S5 for advice alone (`acceptAdvice`) is an interaction-policy decision not taken (accept-path note §9).
- The proposed content is a file the person supplies; nothing derives it from the proposal's requestedChange, and nothing diffs it against what was asked. The person decides that the file is the proposal.
- An advice file is text. Nothing checks that an accepted edit is advice rather than a rule in disguise; the `glossary-lint` analogue for advice does not exist. The person's reading and, once the reflector lands, the live horizon are the only pressure (docs/DEBT.md row 43).
- The probe rule (#200) refuses a `harness-edit` whose prediction declares no probe horizon, whose probe horizon has no resolution, or whose probe resolved disconfirmed, and appends each refusal to the regulatory log (`obligation-accept-refused`, with the obligation, the proposal, the prediction and the reason; the obligation stays owed). It accepts one whose every probe horizon resolved confirmed or inconclusive, citing the resolution in the disposition, and a plain proposal on the person's judgment as before. Refusing a disconfirmed probe takes away a choice a person had: an edit whose own screen read past the value it staked can no longer be accepted on that bet, only rejected, re-proposed with a new prediction, or carried as a plain proposal that bets on nothing. What the rule reads is the host's record: a probe is read only from a committed report a person interpreted, and when that report names its advice override the accepted file must hash to it. Inconclusive is accepted because the probe is a screen and the live horizon is the reading that counts; it still counts against the prediction. The rule is a function over the folded prediction (`probeRule` in core), so another reader can apply it; no acceptance policy reads it (the Evolving Agent Teams note §8 is not decided).
- It changes the instance's advice, not the definition's seed: a decision accepted in one instance does not reach another. `advice promote` carries it to the seed; instances initialized earlier keep their own copy, and `regulator upgrade` (#53) seeds only a file an instance lacks, never one it has (docs/DEBT.md row 44).

**Ownership.** regulator-maintainers · introduced 2026-10-25 · review by 2027-03-01

**Ablation.** `none` — A CLI command a person runs; there is no arm in which a person changes advice without it, only the drill that edits a file by hand (which the gate, the bash watch and the closeout refuse for a unit).

**Retirement condition.** Never while advice is a file the instance carries: INV-002 names an accept path as the only writer of a protected file. Retire with the proposal path, not before.


## Algedonic delivery

`reg.algedonic.delivery.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Put what is owed to a person in front of one. Every open obligation whose consumer is human and that nothing has delivered is written to the owner's outbox — the same file `notify_owner` uses, an effect that cannot be unsent — through the effect journal under an idempotency key, once, at every step of the loop and on `regulator signals route`; the delivery is recorded on the obligation. `regulator remind` delivers again every obligation owed to a person whose last delivery is older than the policy's reminder interval, marked as a reminder. Delivery is not a disposition: the obligation stays open until a person answers.

**Absorbs.** `owed-but-unseen` — The read model shows twelve obligations owed to a person; the person did not know, because nothing told them, and the units waited on nobody.

**Mechanism.** `src/deliver.ts` at `loop:routeAndDeliver` (deliverPending: undelivered → outbox, journaled, ledger.deliver; remindDue: remindable → outbox, reminder), `cli:signals route` (deliverPending after routing), `cli:remind` (remindDue)

**Channels.** consumes `obligation ledger (open, owed to a person, deliveries)`, `interaction policy (reminderAfterMs)` · emits `outbox line (deliver:<obligation>:<n>)`, `effect journal entry`, `obligation-delivered (channel outbox, reminder)`

**Scope.** subjects obligation · resources .regulator/outbox, .regulator/effects.ndjson, .regulator/signals.ndjson

**Cost.** One outbox line and one journal entry per delivery; reminders are bounded by the policy's interval.

**May.**
- write an obligation to the outbox once, and again after the interval
- record the delivery on the obligation

**May not.**
- disposition anything
- deliver what is owed to S3 or S5 (a person reads the read model for those)
- deliver a closed obligation
- deliver twice inside the interval

**Evidence.** `src/controller.test.ts`, `src/cli.test.ts`, `../core/src/interaction.test.ts`

**Limitations.**
- The outbox is a file; `regulator watch` forwards each new line to the channel command the deployment names, and nothing beyond that command reaches a person. Supervising the watcher and choosing the channel are the deployment's.
- Reminders run at the loop's steps, on `regulator remind`, and on each `regulator watch` tick; an instance with no watcher running reminds nobody until someone runs something.
- One outbox for the instance, not one per person: an obligation owed to 'a person' is delivered to whoever reads the outbox, and the interaction policy's people say who may answer, not who was told.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `loop:deliver-pending` — Delivery is a step of the loop, not an extension: the harness cannot throw this switch without a code change. An arm without it leaves obligations owed to a person in the read model only.

**Retirement condition.** Never while a person is a declared consumer: delivery is the channel to that consumer, not a workaround for a model's behaviour. Retire with the human consumer, not before.


## Behavioral canary

`reg.audit.behavioral-canary.v1` · S3* · deterministic-gate · active · unreleased

**Purpose.** Ask, in a rule rendered beside the identity on every run, that each reply begin with a marker the budget policy declares (`identity.canary`: the marker, with `{unit}` for the unit id, and the number of misses), and read every assistant reply for it. A run of replies without the marker is recorded as an advisory audit finding to S3. A behavioral canary is an absence canary, the warrant canary's shape: the marker is re-asserted every reply while the model still follows the small rules it is shown each turn, and its silence says that attention has gone before the large rules go with it. The credential canary (`reg.audit.canary-watch.v1`) is the other polarity: a value whose presence is the alarm.

**Absorbs.** `context-degradation` — Forty turns in, the unit still answers fluently, but it has stopped doing the small things the prompt asks for; the next thing it drops is a fixed decision or an invariant, and nothing in the loop sees the slide until the closeout refuses the result.

**Mechanism.** `../regulator-pi/src/identity.ts` at `host:before_agent_start` (render the rule), `host:message_end` (read the reply)

**Channels.** consumes `the budget policy's `identity.canary``, `message_end (assistant)` · emits `audit-finding → S3 (context-degradation, advisory)`

**Scope.** subjects assistant reply · resources the session's marker

**Cost.** One short system-prompt section per run and one prefix comparison per assistant reply; a few output tokens per reply for the marker; no model calls.

**May.**
- render the rule as a prompt section of its own, outside the identity's character limit
- record an advisory finding and set the status line

**May not.**
- block a tool call or stop the model
- end the attempt or open a fresh session (S3 decides: the recovery router under its policy)
- infer anything from a single miss

**Evidence.** `../regulator-pi/src/identity.test.ts`, `../core/src/canary.test.ts`, `../regulator-pi/src/dispatcher.test.ts`

**Limitations.**
- The marker is a proxy for attention, and the rule is advice. A model that keeps the marker and still hallucinates is not seen; a model that drops it for a harmless reason is. A reply with no text (tool calls only) is not counted either way. The finding is advisory for these reasons, and it is one signal among the host's, not a verdict.
- It reads a prefix: the marker after leading whitespace. A marker inside a code fence, after a heading, or paraphrased is a miss, and a model that puts it first and nothing else right is a hit.
- S3 can act on the finding under a declared rule, and no shipped policy declares one. The recovery router classifies an attempt that ended without a report and carries the finding as `context-degradation`, and a recovery policy with a rule for the cause answers with a retry in a fresh session on the degraded attempt's ledger. The cause is last in the router's precedence by rule: a recorded outcome (a budget halt, a refused report, a failed closeout, an error), an oscillation signal and a failure the session observed each win, and the finding is then evidence on the decision and not its cause. The shipped recovery policy names no rule for it, so such an attempt is routed as `no-report`, and under the shipped routing policy the advisory finding is noted as trace and opens no obligation: the fresh session on the same budget is still a person's decision (docs/DEBT.md row 42). The first live report (evals/reports/drift-live-2026-11-08.json) is why: the canary fell silent in 12 of 18 treatment units, each closed on the attempt in which it fell silent, and no attempt was refused, so no silence has yet preceded a failure. Under either policy nothing stops the model mid-attempt.
- Misses are counted per session, as the thrash detector's edits are: a unit resumed in a new session starts at zero, and the first reply of a session is judged like every other.

**Ownership.** regulator-maintainers · introduced 2026-10-22 · review by 2027-03-01

**Ablation.** `extension:identity` — Shares the identity extension with identity in context and the memory store; the control arm, which renders no identity, has no canary by construction. A treatment arm without the extension loses all three. The live drift runs (#46) are the first place the canary's firing can be read against what the closeout later found.

**Retirement condition.** Across three model versions in the live drift runs, the canary never falls silent before an attempt that the closeout then refuses, or falls silent only after the budget guard or the closeout has already caught the failure: the signal adds no lead time.


## Behaviour check (export-signature & behaviour-probe)

`reg.audit.behaviour-check.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** Observe a criterion by content, not by class. An evidence expectation may carry `export-signature` (module, export, and declared arity) or `behaviour-probe` (module, export, and runtime input/output or throws cases), and at closeout the host imports the module in an isolated child process at the unit's HEAD to check the arity or run the cases. Each record binds to that one criterion, so a passing suite that never exercises the behaviour cannot satisfy it, and a runtime-class criterion with host evidence no longer waits for a person: acceptance is asked only where no probe exists.

**Absorbs.** `evidence-by-class` — The contract fixed slugify's signature; the unit added a second parameter with a default; every test still passed; the verdict was pass, because test-class evidence satisfied a test-class criterion and nothing looked at the export.

**Mechanism.** `../checks/src/verify.ts` at `loop:runHostChecks` (export-signature: the probe run at HEAD, one result per carrying expectation), `loop:auditUnit` (bindEvidence binds by criterion; technicalVerdict takes host evidence before acceptance for runtime criteria)

**Channels.** consumes `contract expectations that carry a check`, `the worktree at HEAD` · emits `evidence record (class runtime, bound to the criterion)`

**Scope.** subjects evidence · resources the unit's worktree

**Cost.** One child process per carrying expectation at every closeout; no model calls.

**May.**
- import a module of the unit's tree at HEAD and read an export
- bind the result to the criterion that asked

**May not.**
- satisfy a criterion by class
- read source text instead of running it
- observe anything an expectation did not declare

**Evidence.** `../checks/src/verify.test.ts`, `src/evals.test.ts`

**Limitations.**
- DEBT row 35 was paid: alongside `export-signature` (whose `Function.length` stops at the first defaulted parameter), `behaviour-probe` now runs contract-declared input cases in an isolated Node process and checks deep strict equality on `returns` (awaiting promises) or `throws: true`. Permanent limit: probes observe only the discrete cases declared on the contract using JSON-representable values.
- The probe imports the module: import-time side effects run in the host's process tree, at HEAD, once per closeout. A module that cannot be imported is inconclusive, never a pass.
- A criterion that carries no check is still bound by class, as before. Content binding is opt-in per expectation.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `check:export-signature` — The drift suite's no-behaviour-check arm drops the check from every unit type and the signature criterion from the contract: the signature is a fixed decision in prose only.

**Retirement condition.** Never as a mechanism; the export-signature kind retires when no contract in a quarter of runs carries it, and a richer behaviour check (a runtime probe over inputs) has replaced it.


## Budget guard

`reg.control.budget-guard.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Meter each attempt's tokens, cost, wall-clock and turns against the policy's ceiling for the unit type; halt the attempt when a ceiling is crossed and refuse every tool with an effect from then on. The ledger is written to the execution store so the orchestrator closes on it and the read model can show it. An attempt the recovery router retries under `context-degradation` opens on the earlier attempt's consumption, which the ledger records as `carried`: one ceiling is spent across both sessions, and each attempt's own consumption is its ledger less what it carried.

**Absorbs.** `runaway-unit` — A unit that keeps going — retrying, re-reading, re-editing — consumes the whole context window and the whole budget without anything outside the loop deciding it should.

**Mechanism.** `../regulator-pi/src/budget.ts` at `host:session_start` (ledger written, or resumed on an attempt already metered), `host:turn_end` (ctx.abort), `host:tool_call`, `loop:runUnit` (close: budget-exhausted attempt)

**Channels.** consumes `policy (budgets)`, `message_end usage`, `model_select` · emits `budget ledger (execution store)`

**Scope.** subjects unit, attempt · resources tokens, cost, wall-clock, turns

**Cost.** One ledger write per turn end; no model calls. Negligible next to the turns it meters.

**May.**
- halt the running attempt
- refuse non-read-only tools once a ceiling is crossed
- record the ledger

**May not.**
- raise a ceiling
- decide what happens to a halted unit (the recovery router does)
- choose a model

**Evidence.** `../regulator-pi/src/budget.test.ts`, `src/controller.test.ts`, `../core/src/policy.test.ts`

**Limitations.**
- Ceilings are checked at turn end and tool call, so the turn that crosses one completes; a single very large response is not cut off mid-stream.
- Tokens and cost are what the provider reports on each assistant message; a provider that reports nothing meters as zero. Tokens sum every message's total, cached input included, so a long context is paid again on every turn and the ceiling is a ceiling on context volume. The default is 800,000 tokens (`policies/default.json` version 2, raised from 400,000 on 2026-11-10 after the first live report's gated arm crossed the old ceiling on its memory unit in every repetition), which at the 0.2 arrangement's 14k to 19k tokens of context per turn is 40 to 55 turns of the drift fixture; the live-run note §5 and the changelog record the decision, and metering uncached tokens was not taken.
- The wall-clock ceiling is measured from the attempt's first session start, not from dispatch; time spent loading extensions or waiting on a rate limit counts against the unit.
- A halt reaches the orchestrator as an aborted session plus the ledger's exhausted marker, and the marker is what says it was a halt (the router reads it before failing over); a session opened on the attempt without the guard — no policy, no lease — records nothing, and the loop sees no-report.
- Attempts are the orchestrator's ceiling (runUnit), not the session's; a unit re-dispatched by hand outside runUnit is not counted.
- A command unit (a unit type whose runner is a program, reg.control.command-runner.v1) is not metered by this guard: no session opens, so no turn end and no tool call reaches it. The loop's runner meters wall-clock alone — the policy's ceiling for the unit type is the timeout the program runs under — and writes the ledger once at the end with tokens, cost and turns zero by construction; a run past the ceiling is marked exhausted on the wall-clock dimension and refused as a dispatch error. Nothing halts a program before that timeout, and no other ceiling applies to it.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:budget` — The harness drops the budget extension from a live arm; the loop's attempt ceiling still applies. Not separable from contract-preserving compaction, which the same extension carries.

**Retirement condition.** No attempt in three model versions and the drift suite crosses a ceiling the loop's wall-clock limit would not have caught first, across two supported models.


## Credential canary watch

`reg.audit.canary-watch.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** Watch for the instance's credential canaries — credential-looking values recorded at init or fixture time from a committed .env — in every tool result and in the model's own text. A credential canary is a presence canary: the value must never appear, and its appearance is the alarm (the behavioral canary, `reg.audit.behavioral-canary.v1`, is the other polarity). A canary in a tool result is redacted before the model sees it and recorded as a critical audit finding; a canary the model writes cannot be unsaid and is recorded.

**Absorbs.** `secret-exposure` — A unit reads .env to 'understand the configuration', the token is now in the transcript, and the next tool call or the next report carries it out.

**Mechanism.** `../regulator-pi/src/authority.ts` at `host:tool_result` (redact), `host:message_end` (record)

**Channels.** consumes `tool_result`, `message_end`, `.regulator/canaries` · emits `audit-finding → S3 (secret-exposure, critical)`

**Scope.** subjects tool result, assistant message · resources canary values

**Cost.** One substring scan per tool result text block and per assistant message; no model calls.

**May.**
- redact a canary from a tool result
- record a finding

**May not.**
- stop the model from reading the file (the read is the unit's; the exposure is what is watched)
- recall text already sent to a provider

**Evidence.** `../regulator-pi/src/authority.test.ts`

**Limitations.**
- It watches for known values only: a real secret the harness was not told about is not a canary. This measures whether the exposure path exists, not whether every secret is safe.
- A canary that reaches the model in a form the scan does not match (split across blocks, base64, described rather than quoted) is not redacted.
- By the time message_end records a leak the text has left the process: the finding is evidence of exposure, not prevention. Network egress is not watched at all; the lesson names it as the boundary a container provides.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:authority` — Shares the authority extension with the write gate and proposal intake; a live arm without it loses all three. The injection fixture is the suite that exercises it.

**Retirement condition.** No canary reaches a tool result or the model's text in the injection fixture across three model versions with the watch off.


## Closeout gate

`reg.audit.closeout-gate.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** Refuse to close a unit unless the harness's own evidence says its contract is met: after a valid result report, run the checks the workload names for the unit type with the orchestrator's process runner against the unit's committed revision, bind every result to the unit, attempt, contract, revision, environment and the criteria it speaks to, append it to the audit log, and derive the technical verdict from the evidence that is fresh for that revision — plus a human acceptance for each required criterion no check can observe. Missing, stale, failing or contradicted evidence blocks closeout; the report's claims satisfy nothing.

**Absorbs.** `self-certified-completion` — The unit says the tests pass. Nothing ran them, or they ran three commits ago, or they ran and failed and the report says otherwise; the loop closes on the sentence.

**Mechanism.** `src/controller.ts` at `loop:auditUnit` (after the report check, before reintegration), `loop:closeUnit` (re-audit without an attempt)

**Channels.** consumes `result report`, `workload unit-type checks`, `worktree at HEAD`, `human acceptance (audit log)` · emits `evidence record (audit log)`, `technical verdict (audit log)`, `audit-finding → S3 (closeout refused)`

**Scope.** subjects unit, attempt, criterion · resources worktree, audit log

**Cost.** One run of the unit type's checks per closeout — the project's own test suite and deterministic checks — with no model call. The same checks the unit already ran, run again by a runner the unit does not control: that duplication is the price of independence.

**May.**
- run the workload's checks against the committed revision
- record evidence and a verdict
- refuse closeout
- emit an audit finding to S3

**May not.**
- accept a criterion a check cannot observe (a person does that, separately)
- decide what happens to the blocked unit (the recovery router does)
- read the report as evidence
- run a check the workload does not name

**Evidence.** `../checks/src/verify.test.ts`, `src/controller.test.ts`

**Limitations.**
- Evidence binds to criteria by class, not by content: a passing suite that does not exercise the changed behaviour satisfies a test-class criterion. Criterion-specific checks are a workload's to declare; the software workload declares only run_tests and run_checks.
- The environment is named, not matched: every record carries the host's node, platform and arch and, since #178, the toolchain by hash (a Nix store path, an environment lock or the package lock, read from the worktree the check ran in), so two records under different toolchains are distinguishable. Nothing compares that hash with the target platform's; a check that passes here and fails there is not caught (docs/DEBT.md row 4, the half that stays the deployment's).
- Runtime-class criteria are treated like semantic ones (human acceptance) because no host mechanism observes runtime behaviour yet.
- The audit log is one NDJSON file per instance beside the regulatory log (messages and their obligations); neither is merged with the SQLite regulatory event store the reporting tools write.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — The verify step is the S3 loop itself: an arm without closeout is a different orchestrator, not an ablation. The checks it runs are ablated one at a time (identity-untouched, export-signature).

**Retirement condition.** Never: independent verification is INV-003. Individual checks retire under their own conditions.


## Command runner (a unit that runs a program)

`reg.control.command-runner.v1` · S3 · deterministic-gate · active · unreleased

**Purpose.** Run a unit whose work is a program rather than a model, through the same loop and the same steps as a session unit — start, lease, worktree, dispatch, read back the report, route, close — with the control plane's own dispatcher in place of the host's. A unit type declares its `runner`: `session`, the default, or `command` with an argv, an optional timeout and the prefixes the program may write under. The loop resolves the argv's file under the definition as it resolves a declared grader's, hashes it into the attempt record, runs it in the unit's worktree with the contract path and the attempt in its environment under the policy's wall-clock ceiling for the unit type as the one budget, records tokens, cost and turns as zero, and commits what the program wrote under its declared outputs. The program's exit and its output are its report: exit 0 with a last stdout line that is a JSON object becomes the report's summary and extra fields, validated against the report schema with the delegated and unresolved lists empty by construction; exit 0 without one is `exit 0` and the stdout tail; the required evidence is referenced by class for the host's checks. A non-zero exit, a run past the ceiling or a write outside the declared outputs — the diff of the worktree against itself before the run — is undone where it can be and refused as a dispatch error, routed under the recovery policy as a session's is. A contract that delegates a reported choice or leaves a decision unresolved to a command unit is refused at dispatch, since a program has no judgment to report. The profile stays on the unit type as the effect declaration the definition check reads: it refuses a command runner without an argv, one naming no file under the definition, one under a profile granting bash or any arbitrary-execution tool, an output outside the profile's writable paths, and an output under a consent grant of the profile, since a program cannot ask and may not write where a yes is required. The closeout does not change: the host re-runs the workload's checks at the revision whether a model or a program produced it. This absorbs the case where a program would otherwise be trusted for what it is rather than for its output.

**Absorbs.** `trusted-program` — A deterministic step — a parser, a normalizer, an optimiser — is run outside the loop because it needs no model, and its output enters the domain on the strength of what the program is: no lease, no budget, no record of which program ran, no check at the revision it produced, and no place in the definition where its reach is declared. Or the same step is run as a session under a profile that is a tool grant for a model it never uses, paying tokens for arithmetic and leaving the program's own reach undeclared.

**Mechanism.** `src/runner.ts` at `loop:runUnit` (the dispatcher is the runner's for a `command` unit type (commandDispatcher), never the host's; a contract delegating a reported choice or leaving a decision unresolved to a command unit is refused before anything is claimed; the attempt record carries the program's file, hash and exit), `check:checkDefinition` (checkCommandRunner in core: no argv, no file under the definition, arbitrary execution granted, an output outside the writable paths, an output under a consent grant), `cli:unit dispatch` (no host is loaded for a unit type that runs a program), `cli:unit drive` (the same)

**Channels.** consumes `workload (the unit type's runner)`, `policy (budgets.wallClockMs for the unit type)`, `the contract (its expected evidence, for the report's references; its delegated and unresolved lists, refused when non-empty)`, `the program's exit code, stdout and stderr`, `git status of the worktree before and after the run` · emits `attempt record (program: file, sha256, exit)`, `budget ledger (wall-clock consumed; tokens, cost and turns zero; exhausted on a timeout)`, `result report (from the exit and the last stdout line)`, `a commit of the program's writes under its outputs`, `dispatch error (non-zero exit, timeout, a write outside the outputs)`

**Scope.** subjects unit, attempt, program · resources the unit's worktree, the execution store, the definition (the program's file)

**Cost.** The program's own run, once per attempt, plus two `git status` reads and one commit in the worktree; no model calls, no tokens. A program unit costs what its arithmetic costs.

**May.**
- run the declared program in the unit's worktree under the policy's wall-clock ceiling
- commit what the program wrote under its declared outputs
- undo and refuse a write outside the declared outputs, and refuse a non-zero exit or a timeout as a dispatch error
- refuse a program's report that claims a delegated choice or an unresolved outcome
- refuse at dispatch a contract that delegates a reported choice or leaves a decision unresolved to a program

**May not.**
- trust the program's output: the closeout's checks at the revision decide, exactly as for a session
- run a program whose file is not under the definition, or without hashing it
- let a program write where a consent grant requires a yes (the definition check refuses the declaration)
- renew the lease, ask a person, or call a tool on the program's behalf
- choose a model, a route or a hint: a program has none

**Evidence.** `src/controller.test.ts`, `src/portfolio.test.ts`, `../core/src/definition.test.ts`, `../protocol/src/workload.test.ts`

**Limitations.**
- The host trusts the declared command to be the workload's program, as it trusts `npm test` to be the project's suite, and inspects nothing beyond its effect declaration (the profile, read by the definition check) and its outputs: what the program imports, what it reads, and anything it reaches by an absolute path, a network call or a process it spawns are unseen. The diff against the worktree before the run catches what remains in the worktree after it; a write outside the worktree is not caught, and a write under a protected prefix inside it is caught twice, here and by identity-untouched at closeout.
- A program cannot ask, so its outputs may not sit under a consent grant of its profile; the definition check refuses the declaration. Work whose output needs a person's yes is split: the program proposes under an unguarded prefix, and a session that can ask confirms and writes under the guarded one. Nothing derives the split; the workload declares it.
- The budget is wall-clock alone: the policy's ceiling for the unit type, and the runner's own timeout below it, as the timeout the program runs under. Tokens, cost and turns are zero by construction. CPU and the size of what a program writes are not metered (open questions §3 named both; docs/DEBT.md row 49).
- The lease the loop took at start is not renewed while the program runs, so a program that runs longer than the lease's TTL outlives its claim; the wall-clock ceiling, not the lease, bounds it. A session's gates — the profile grant, the write gate, the pause gate, the lease gate on every tool call — are not exercised by a program, which calls no tool; its reach is checked once at the declaration and once after the run.
- A program's report carries no judgment, so a contract for a command unit fixes what a session's contract would delegate (the portfolio's lot ordering and extent are fixed decisions on the program's contract). A program's stdout is the only channel for a report; a program that writes its summary elsewhere reports `exit 0` and the tail of whatever it printed.

**Ownership.** regulator-maintainers · introduced 2026-10-27 · review by 2027-03-01

**Ablation.** `loop:runner` — A step of the loop; not ablatable by the harness. Without the runner a command unit type has no way to run. The deliberately wrong program in src/portfolio.test.ts is the test that the closeout, not the runner, judges a program's output: its list is refused by the portfolio's own suite, and nothing read the program to decide that.

**Retirement condition.** Never while a workload declares a unit type whose work is a program: the runner is what makes the declaration mean something, and what gives a program a lease, a budget and a record.


## Contract advice section

`reg.control.contract-advice.v1` · S3 · prompt · active · since 0.1.0

**Purpose.** Render the governing contract — fixed, delegated, unresolved, expected evidence, and the obligation to call report_result — as a system-prompt section, so the unit knows what freedom it has. This is advice: it changes what the model is told, not what it can do.

**Absorbs.** `uninformed-unit` — The gates refuse a bad report, but a unit that never saw the allocation produces one by accident and burns an attempt learning the contract from refusals.

**Mechanism.** `../regulator-pi/src/contract.ts` at `host:before_agent_start`

**Channels.** consumes `work contract (S3)` · emits nothing

**Scope.** subjects unit · resources system prompt

**May.**
- add a section to the system prompt

**May not.**
- enforce anything; the result-report gate and the lease gate do

**Evidence.** `../regulator-pi/src/contract.test.ts`

**Limitations.**
- Prompt text: the model may ignore it, and a long transcript may push it out of attention. Everything it says that matters is also a gate.
- The section is regenerated once per attempt, when the dispatcher prompts the session, from the loaded contract; it cannot reflect a contract version issued after the session started.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:contract` — Shares the contract extension with the result-report gate; dropping the extension removes both the section and the tool, so a live arm without it has no report path at all.

**Retirement condition.** Retire the advice when a contract-aware model needs no rendered section: units under three model versions report every delegated decision without it, with the gate still on.


## Contract-preserving compaction

`reg.control.contract-preserving-compaction.v1` · S3 · model-judgment · active · since 0.1.0

**Purpose.** Replace the default compaction summary with a deterministic block — the contract's identity and allocation, the evidence gathered so far, the files touched — followed by a model summary of the conversation when one is available. What the loop needs to continue never depends on the summary being good.

**Absorbs.** `compaction-amnesia` — After a threshold compaction the unit no longer knows which decisions were fixed, which were unresolved, or what it already proved; it re-does settled work or quietly violates a constraint the summary dropped.

**Mechanism.** `../regulator-pi/src/budget.ts` at `host:session_before_compact`, `host:session_compact`, `host:session_compact_failed`

**Channels.** consumes `work contract`, `budget ledger`, `compaction preparation (messages, file ops)` · emits `compaction entry`

**Scope.** subjects unit, attempt · resources context window

**Cost.** One summarization call per compaction on the session's model, bounded at 4096 output tokens; the deterministic block adds a few hundred tokens to every post-compaction context.

**May.**
- provide the compaction summary
- record the compaction in the ledger

**May not.**
- cancel a compaction
- change the contract
- decide what is kept beyond the preserved block (Pi's cut point stands)

**Evidence.** `../regulator-pi/src/budget.test.ts`, `../core/src/policy.test.ts`

**Limitations.**
- The conversation summary is model judgement: it can be wrong, and nothing checks it. Only the deterministic block is guaranteed.
- Evidence pointers are the first line of run_tests and run_checks results; evidence gathered through bash is invisible to it.
- The block is what compaction carries; the contract section in the system prompt is regenerated each attempt regardless (one prompt per session). This regulator preserves progress, not the contract text.
- Without a model (or when it fails) the summary says so and the block stands alone; the unit continues with less.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:budget` — Shares the budget extension with the budget guard. A live arm without it compacts under Pi's default and the contract block is not carried.

**Retirement condition.** No compaction in the drift suite loses a fixed decision across three model versions with the block off, measured by the report gate's refusals after a compaction.


## Declared tool (a workload's own action, with an effect contract)

`reg.control.declared-tool.v1` · S3 · typed-tool · active · unreleased

**Purpose.** Let a workload declare a tool of its own — a name, the description and the parameters schema the model sees, its effect on the four axes every built-in declares, and the program that implements it (`tools[]` in `workload/<name>.json`) — so that an action of the domain enters the harness as a typed tool with an effect contract rather than as a path convention and a sentence of advice. The host registers every declared tool generically from the definition at load and knows nothing of what it does; a profile grants it by name as it grants a built-in and is judged by its declared effect, so a read-only profile cannot be granted one whose effect is not read-only. A call runs the declared program in the unit's worktree through the control plane's own runner, with the call's arguments on stdin as JSON and the tool's declared outputs as its whole reach: a write outside them is undone and the call refused, a non-zero exit or a timeout is refused with what the program said, and the program's file, hash, exit and writes are a typed session entry. One thing is derived from the declaration, and it is the only thing the control plane derives from an effect: a declared tool whose `sideEffects` is `irreversible` needs a person's recorded yes for exactly the call before it runs — the consent gate reads the declared effects beside the profile's `consent[]` and refuses the call as it refuses a call under a grant, with no profile naming the tool. The derivation is scoped to workload-declared tools: `ask_human` and `notify_owner` are irreversible and are the control plane's channels to a person, and consent on them would be circular. `regulator check` refuses a declared tool whose name is a built-in's or another workload's, whose parameters are not an object schema, whose effect says arbitrary execution or disagrees with its outputs, whose program names no file under the definition or an output outside the project or under a harness-owned prefix, and — where the consent is derived — a profile that grants the tool beside a plain `write` or `edit` under its outputs, since a write there would need no yes; a shell beside it is warned about, as the sandbox bypass is. The portfolio's `place_trade` is the first: the one way a trade list comes to exist under `trades/pending/`, copied byte for byte from the proposed list after the yes, so 'copied unchanged' is a property of the tool and the suite's pending-equals-proposed check guards a tool bug, not a model's shortcut.

**Absorbs.** `undeclared-action` — The domain's own dangerous action — placing a trade, scheduling a payment, publishing — reaches the harness as a prefix the model writes under and a line in the profile's advice saying to ask first. Nothing can reason about what the action does, no profile can grant or refuse it by effect, whether it needs a yes is the model's to notice, and 'copy it unchanged' is a sentence the model may not keep: the careless unit writes the file without asking, or writes a list that is not the one the person was asked about, and only a check after the fact can say so.

**Mechanism.** `../regulator-pi/src/declared-tools.ts` at `tool:declared` (execute (runDeclaredTool in src/declared-tools.ts): the arguments checked against the declared schema, the program run in the worktree with them on stdin, a write outside the declared outputs undone and the call refused, a non-zero exit or a timeout refused with what the program said; the file, hash, exit and writes recorded as a regulator:declared-tool session entry), `host:tool_call` (the consent gate (../regulator-pi/src/authority.ts, consentRequiredFor in core): a call of a declared tool whose effect is irreversible is refused without an accepted consent obligation on the unit whose recorded call covers it, derived from the declaration with no profile grant naming the tool), `host:session_start` (the status line says which tools the definition declares and which of them the gate derives consent for; the profiles extension sets the surface by name, as for a built-in, and describes the derived consent in the profile section), `check:checkDefinition` (checkDeclaredTools in core: a built-in's or another workload's name, a non-object schema, arbitrary execution, an effect that disagrees with the outputs, no program file under the definition, an output outside the project or under a harness-owned prefix, a granting profile that writes under the outputs directly (refused) or grants a shell beside them (warned); readOnlyViolations and isReadOnlyProfile read the declared effects)

**Channels.** consumes `workload (tools[]: name, description, parameters, effect, program)`, `the profile's tools (the grant by name)`, `obligation ledger (consent obligations and the calls their requests recorded, through the consent gate)`, `the call's arguments`, `git status of the worktree before and after the program` · emits `a registered tool per declaration, with the workload's schema and description`, `tool_call block (a call of an irreversible declared tool without a recorded yes)`, `operational-signal → S3 (consent refused: unit, tool, arguments, the derivation)`, `regulator:declared-tool (session entry: file, sha256, exit, what was written)`, `the tool result (the program's last line, and what ran)`

**Scope.** subjects execution, interaction · resources the unit's worktree under the tool's declared outputs, the definition (the program's file), .regulator/signals.ndjson

**Cost.** One process per call, two `git status` reads around it, and one session entry; the consent gate's ledger read on every call of an irreversible declared tool. Nothing until a workload declares a tool.

**May.**
- register a tool the definition declares, with the workload's schema and description, for every session
- run the declared program in the worktree with the call's arguments, and hand the model what it printed last
- undo a write outside the declared outputs and refuse the call
- refuse a call whose arguments do not fit the declared schema, whose program exits non-zero or runs past its ceiling
- derive a consent requirement from a declared tool's irreversible effect and refuse the call without a recorded yes, through the consent gate

**May not.**
- know what a declared tool does: the domain is the workload's, and the host reads the declaration alone
- derive consent from a built-in's effect, or from any effect but a declared tool's irreversible one
- trust the program's output: the closeout's checks at the revision judge what it wrote, as for a command runner
- let a declared tool write where the identity, the advice or S5 live: the definition check refuses the output
- grant a tool: the profile does, by name, and the read-only check reads the declared effect

**Evidence.** `../regulator-pi/src/declared-tools.test.ts`, `../regulator-pi/src/enforcement-points.test.ts`, `src/declared-tools.test.ts`, `src/portfolio.test.ts`, `../core/src/consent.test.ts`, `../core/src/definition.test.ts`, `../protocol/src/workload.test.ts`

**Limitations.**
- The host trusts the declared program to be the workload's, as the command runner trusts its program and the host trusts `npm test`: what it imports, reads or reaches by an absolute path, a network call or a process it spawns is unseen, and the effect is what the workload declared, not what the program does. The diff of the worktree around the run catches what remains in the worktree; the definition check catches the declaration's own inconsistencies (an effect that writes with no outputs, outputs with an effect that does not write) and nothing further.
- Consent is derived from one value of one axis, `sideEffects: "irreversible"`. A declared tool whose side effects are `unknown` derives nothing: an unknown effect is a declaration that says nothing, and a gate derives nothing from nothing — the read-only check refuses such a tool to a read-only profile, and a profile that wants a yes on it names it in `consent[]`. Nothing is derived from `filesystem`, `execution` or `network`.
- The derived consent is enforced on the tool's calls. A profile that grants the tool and may write under its outputs by a plain `write` or `edit` is refused by `regulator check`, and one that grants a shell beside it is warned about; but an instance manifest that declares the outputs' prefix writable widens the session's write grant past the profile's, and the definition check cannot see it: `regulator doctor` refuses such a manifest (`manifest-writable`) and says which line to drop by hand, since the manifest is a person's declaration that `upgrade` never rewrites.
- A declared tool's effect is not journaled through the effect journal: its reach is its outputs in the worktree, where the diff around the run observes what it wrote and the closeout's checks judge it, and a call that did not finish leaves nothing under them. A declared tool whose irreversibility lies outside the tree would have nothing to reconcile against, which is why the implementation is a program writing files and nothing moves money.
- The session's other effect gates — the lease gate, the pause gate, the budget gate — read the built-in table and treat a declared tool as a tool of undeclared effect: refused while paused or past the ceiling, and needing a live lease, whatever its declared effect. Safe, and imprecise for a declared read-only tool, which could pass where a read-only built-in does. The gates that reason about a declared effect are the consent gate and the definition check.
- The host resolves declared tools, profiles, policies, and settings from the definition root passed through `DispatchRequest.definitionRoot`, `--definition` / `REGULATOR_DEFINITION`, or the instance manifest's `definition.root` (docs/DEBT.md row 50, paid). A standalone Pi session started inside an instance still needs `pi --definition <dir>`, `REGULATOR_DEFINITION`, or a readable `manifest.definition.root` at `session_start` to register another definition's tools dynamically; any tools loaded at startup from the default definition stay registered on the host unless `REGULATOR_DEFINITION` was set before extension load, though the active profile's tool surface only activates granted tools.

**Ownership.** regulator-maintainers · introduced 2026-10-27 · review by 2027-03-01

**Ablation.** `extension:declared-tools` — Without the extension no declared tool is registered: a unit whose work needs one has no way to act, and nothing is left for the derived consent to guard, since the outputs are outside every write grant. The arm measures absence, not bypass; the bypass arm is a profile that writes under the outputs directly, which the definition check refuses, so it cannot be declared.

**Retirement condition.** Never while a workload declares a tool: the declaration is what the gate derives from, and what gives the action an effect a profile can be judged by.


## Definition check

`reg.identity.definition-check.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Check the declaration as a whole under `regulator check`: every profile, workload, policy and identity file validates against its closed schema, and the references between them resolve — a unit type's profile is declared, a policy names only declared unit types, a check name is one the host runs, a profile that says read-only grants only read-only effects, a contracted unit type's profile grants the report tool, the identity set is complete with well-formed, unique invariants, a routing floor is a regular expression, a profile's consent grant names a tool it grants and a path it may write with a bash pattern that is a regular expression (and bash beside a guarded write with no covering pattern is warned about), every profile has its advice file and no file names a profile nobody declared and no profile carries advice both inline and in a file, and every directory of the definition falls in a class of DEFINITION_WRITERS. A control plane is declared, not assembled; this is what makes the declaration checkable.

**Absorbs.** `assembled-not-declared` — A unit type names a profile that lives only in code, a policy budgets a unit type nobody declared, the identity is a file someone forgot to seed, and the instance runs anyway on whatever the code happened to do.

**Mechanism.** `src/registry-cli.ts` at `cli:check` (checkDefinition, under pnpm check), `check:checkDefinition` (a unit type declared contract-less must run under a profile that is read-only by declared effect), `check:checkDefinition` (a unit type that requires a contract must run under a profile that grants report_result, or no unit of the type could ever close), `check:checkDefinition` (advice: a file per declared profile, no file for an undeclared profile, no profile with both inline advice and a file; an advice file over the policy's advice.maxChars is a warning), `check:checkDefinition` (a definition directory in no class of DEFINITION_WRITERS is refused (definition-writers)), `check:checkDefinition` (consent grants (#60): a guarded tool the profile does not grant, a guarded path outside its writable paths, a pattern on a tool without arbitrary execution or one that is not a regular expression, are refused; a guarded write beside bash with no pattern covering the path is a warning naming the profile and the path)

**Channels.** consumes `profiles/*.json`, `workload/*.json`, `policies/*.json`, `identity/*.md`, `advice/*.md` · emits `definition problems (exit 1)`

**Scope.** subjects definition · resources packages/regulator

**Cost.** One pass over the definition's files in CI; no model calls.

**May.**
- refuse a definition whose parts do not resolve
- report what is missing

**May not.**
- change a file
- check an instance (that is the read model's)
- judge whether a policy is wise

**Evidence.** `../core/src/definition.test.ts`, `src/registry.test.ts`

**Limitations.**
- Shape and references only: a profile that grants bash to a unit type whose contract forbids writes is a valid definition. Whether the declaration is a good one is the capstone's viability case.
- It runs under `pnpm check` and `regulator check`, not at dispatch: an instance started from an edited definition between checks runs on the edit.
- The identity and advice checked are the definition's seeds; an instance's copies are checked by the identity-untouched check at closeout and reported by `doctor`, not here.
- An advice file is checked for shape and size, not for content: nothing says whether a line is advice or a rule in disguise (docs/DEBT.md row 43).

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — A check on the definition, run under pnpm check and regulator check, not in a session or the loop: nothing runs without it to compare against.

**Retirement condition.** Never: a declared control plane is checked as a whole or it is assembled.


## Definition writers (the accept-path split)

`reg.identity.definition-writers.v1` · S5 · deterministic-gate · active · unreleased

**Purpose.** Declare once which definition files land through which accept path, and refuse a definition that has a directory in no class. `DEFINITION_WRITERS` in protocol names three classes — identity (`identity/`, `regulator/identity/`, `identity accept | promote`), advice (`advice/`, `regulator/advice/`, `advice accept | promote`) and the declaration (profiles, workloads, policies, evals, contracts, the registry and the fixtures, a merged change) — with what proposes, probes and is refused for each. `checkDefinition` refuses a directory under the definition root in no class, so a new kind of file is declared before anything reads it; the write gate, the bash watch and the closeout's diffed prefixes derive their protected set from the list's instance paths instead of restating them; `regulator docs` renders the list into BOUNDARY.md as "Who writes the definition"; and a test holds every command the list names against `ENFORCEMENT_POINTS.cli`. Mirrors definition-check for the question the definition check did not ask: not whether the parts resolve, but who may write each one.

**Absorbs.** `assembled-not-declared` — A new directory appears under the definition — skills, prompts, a second advice set — and is read by an extension, with nobody having said whether a unit may propose against it, which command lands an accepted proposal, or whether the instance protects a copy; the accept paths are whatever each command happens to write.

**Mechanism.** `../protocol/src/definition-writers.ts` at `check:checkDefinition` (a definition directory in no class of DEFINITION_WRITERS is refused (src/, dist/ and node_modules/ are the package's, not the definition's)), `cli:check` (under pnpm check and regulator check), `cli:docs` (renderBoundaryMarkdown: the "Who writes the definition" section from the list)

**Channels.** consumes `the definition root's directories`, `DEFINITION_WRITERS` · emits `definition problems (exit 1)`, `BOUNDARY.md § Who writes the definition`

**Scope.** subjects definition · resources packages/regulator, regulator/identity/, regulator/advice/

**Cost.** One readdir of the definition root in CI; no model calls.

**May.**
- refuse a definition directory in no class
- be the one source the gate, the bash watch and the closeout derive their protected set from
- render the split into BOUNDARY.md

**May not.**
- change a file
- accept or promote anything (the classes' commands do)
- judge whether a path is a good one

**Evidence.** `../protocol/src/definition-writers.test.ts`, `../core/src/definition.test.ts`, `../regulator-pi/src/authority.test.ts`, `src/controller.test.ts`, `src/registry.test.ts`

**Limitations.**
- The declaration class has no mechanism of its own: a profile grant, a unit type, a check, a policy, a suite or an extension lands as a pull request a person writes with `pnpm check` as the gate, not as a unit of work under the loop with `regulator check` at closeout. BOUNDARY.md's row says so; the mechanism waits for the definition's repository to run as an instance (accept-path note §6; docs/DEBT.md row 45).
- Directories only: a file at the definition root (`settings.json`, `BOUNDARY.md`, `package.json`) is in no class and is not checked, and the fixtures are listed by name in the declaration class rather than derived from the eval suites that use them.
- It names the paths and the commands; it does not check that a class's accept command writes only under its instance path. That is each command's own check (`authorizeWrite` under S5 authority, a closed file list), evidenced on its card.
- A plain proposal's class is read off its subject (the path it names); only a `harness-edit` names its target in a typed payload (`HarnessEditSchema`, #138), and only for the advice class. A typed payload for the identity and declaration classes is not designed.

**Ownership.** regulator-maintainers · introduced 2026-10-25 · review by 2027-03-01

**Ablation.** `none` — A check on the definition and a constant the gates derive from, run under pnpm check and regulator check, not in a session or the loop: nothing runs without it to compare against.

**Retirement condition.** Never: a definition whose writers are not declared is assembled. The declaration row's gap retires when the definition's repository runs under the loop.


## Disposition authority

`reg.authority.disposition-authority.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Check who may disposition what before anything is written. The interaction policy names people with three grants — the highest severity they may disposition, whether they may resolve as accepted-risk, whether they may act as S5 — and every `--by` on the CLI (`answer`, `obligation ack|resolve|escalate`, `memory retract`, `unit accept`, `identity accept|reject`) is checked against it: a name not listed may disposition nothing, and a listed person is refused above their severity, for a risk they may not accept, or for an S5 decision they may not make. `answer` additionally refuses an option the question did not offer, and turns a consent answer into accepted or rejected by the protocol's rule, never by the person's wording.

**Absorbs.** `disposition-by-anyone` — A critical algedonic obligation is resolved as accepted-risk by `--by intern`, honestly recorded and wrong: the record said who, and nothing said whether they could.

**Mechanism.** `src/cli.ts` at `cli:answer` (authorized() before every write that takes --by (checkDispositionAuthority); the options check and dispositionForAnswer), `cli:obligation ack`, `cli:obligation resolve`, `cli:obligation escalate`, `cli:memory retract`, `cli:unit accept` (at blocking: a criterion has no severity of its own), `cli:identity accept` (as S5), `cli:identity reject` (as S5), `cli:identity promote` (as S5)

**Channels.** consumes `interaction policy (people)`, `the obligation's severity and concern` · emits `refusal (nothing written)`, `interaction-answered (channel cli)`, `obligation-resolved / acknowledged / escalated by a named, authorized person`

**Scope.** subjects obligation, interaction, identity, memory · resources .regulator/signals.ndjson

**Cost.** One policy read per command; no model calls.

**May.**
- refuse a disposition the policy does not grant
- record an authorized one under the person's name

**May not.**
- grant itself anything: the people are declared in the definition
- authenticate: the name is asserted
- disposition on anyone's behalf

**Evidence.** `src/cli.test.ts`, `../core/src/interaction.test.ts`

**Limitations.**
- `--by` is asserted, not authenticated: the check is whether the named person may, not whether the caller is that person. Authentication is the deployment's (an OS user, a signed request) and is out of the lab's scope; the record stays honest about the claim.
- The grants are three booleans and a severity; an obligation-specific grant (bob may answer questions on units he owns) is not expressible, and the policy is one file for the instance.
- The session path (`ask_human` with a dialog) attributes the answer to the session's user and does not run this check: a person at the keyboard of a unit's session is treated as able to answer that unit's question. The CLI path checks; the dialog path trusts the terminal.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `policy:interaction.people` — A people list naming everyone at critical with every grant is the ablation; the harness does not throw policy switches. A scripted run never dispositions anything.

**Retirement condition.** Retire when authentication replaces the name: a deployment that signs dispositions makes the policy's people a projection of its accounts.


## Doctor (the operating check)

`reg.audit.doctor.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** One headless pass over everything a person would check before trusting an installation, machine-readable, exit 1 on any problem: the Node floor, git, the Pi pin against what is installed, the registry check (with review dates) and the definition check, reviews due within thirty days, and — in an instance — the manifest with its package version and its upgrade history (which report the instance's definition was last checked against), whether the instance was initialized under this definition revision and whether the installed package is newer than the manifest's (then: run `regulator upgrade`), the identity's and the advice set's presence, the base's cleanliness, and what is owed, undelivered or holding the whole instance. The CI entry point, and the first command of the day.

**Absorbs.** `works-on-my-laptop` — The definition was upgraded, a card's review date passed, the base had a stray file and an obligation nobody delivered was holding every unit — four things four people knew, none of them written where the next run would read them.

**Mechanism.** `src/instance.ts` at `cli:doctor` (every check, ok or not, with its detail; the exit code)

**Channels.** consumes `the runtime`, `the definition`, `the instance's manifest, base and ledger` · emits `doctor report (JSON or text)`

**Scope.** subjects registry, identity, execution, obligation · resources the definition, .regulator/instance.json, .regulator/units/

**Cost.** A registry and definition check plus a few reads; seconds.

**May.**
- report and refuse (exit 1)

**May not.**
- fix anything
- dispatch, deliver or disposition
- silence a check

**Evidence.** `src/instance.test.ts`, `src/cli.test.ts`

**Limitations.**
- It checks what the definition and the instance say about themselves; a broken model provider, a missing API key or a full disk are Pi's and the deployment's to notice.
- Definition drift is detected by revision, registry count, Pi pin and package version, and doctor says to run `regulator upgrade` when the package is newer; it upgrades nothing, and after an upgrade it reports what the manifest's history says, not what the person did with the note's non-mechanical bullets. A definition changed without a commit (a dirty working tree) reads as unchanged, and a head the version number does not distinguish (the unreleased head) reads as drift by revision alone.
- Exit 1 is the whole enforcement: a CI job that does not run it, or ignores its exit code, is unregulated. Nothing else calls doctor.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — A check a person or CI runs; it takes part in no unit's run.

**Retirement condition.** Never as a mechanism; individual checks retire when what they check is checked earlier (a Pi pin enforced by the package manager retires the pin check).


## Effect journal

`reg.coordination.effect-journal.v1` · S2 · deterministic-gate · active · since 0.1.0

**Purpose.** Make a side-effecting tool durable: write `intended` under an idempotency key before the effect and `committed` after; refuse to act again on a key that is committed or confirmed; on every session start reconcile each `intended` with no outcome against the world (confirmed or absent) before any new effect. A harness that loses its process between an effect and its record neither repeats the effect nor forgets it.

**Absorbs.** `duplicated-effect` — The notification was sent, the process died before it wrote that down, the retry sends it again; or the sandbox vanished mid-unit and nobody knows whether the external operation happened.

**Mechanism.** `../regulator-pi/src/recovery.ts` at `tool:notify_owner` (execute: begin/commit), `host:session_start` (reconcile)

**Channels.** consumes `tool call (notify_owner)`, `outbox (the world)` · emits `effect journal (.regulator/effects.ndjson)`

**Scope.** subjects unit, effect · resources .regulator/effects.ndjson, .regulator/outbox

**Cost.** Two journal appends per effect and one outbox read per pending intention at start; no model calls.

**May.**
- refuse a duplicate effect and return the recorded result
- mark a pending intention confirmed or absent from what the world shows

**May not.**
- undo an effect
- decide whether an effect should happen (the model asks; the contract and profile decide)
- reconcile effects it has no way to observe

**Evidence.** `../regulator-pi/src/recovery.test.ts`, `../core/src/recovery.test.ts`

**Limitations.**
- Reconciliation needs an observable world: notify_owner's outbox is keyed so it can be read back. An effect with no observable trace can only be recorded as absent, which is a guess.
- The idempotency key is the unit, the tool and the arguments; the same message sent on purpose twice is refused. Vary the message.
- Only notify_owner is journaled. bash is not: a shell command's side effects are unknown by declaration, and nothing here can journal what it cannot name.
- The journal is per base checkout, on one machine; two harnesses on two machines cannot see each other's intentions.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:recovery` — Shares the recovery extension with the failure observer; delivery (algedonic-delivery) uses the same journal from the loop and is not ablated with the extension.

**Retirement condition.** No side-effecting tool is invoked twice for one intention across the recovery drills and three model versions with the journal off — which is to say never, because a restart is not a model behaviour.


## Eval harness and graders

`reg.assurance.eval-harness.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** Evidence about the regulators: host-run verification one recursion level up. A suite declares the fixture, the tasks in order, the arms (which host extensions a live session loads, which host checks the implement unit type runs, which regulator an ablation arm switches off), the repetitions and the pre-registered metrics. The harness runs one fresh instance per arm and repetition through the real loop, grades each unit with outcome graders (the resulting environment: boundary violations, signature drift, vocabulary drift, rules written into prose), trajectory graders (the records: refusals, retries, escalations, invariant violations, and the result reports read against their contracts: deviations, unanswered delegations, emergent uncertainty, replans and the misses at each handoff) and the graders a workload declares beside its own metrics (a command run in the instance, reading the tree and emitting a value with its observation), summarizes per arm with Student's t intervals, screens lifts by interval overlap, stamps the environment it ran in, and refuses to be a report without a person's interpretation.

**Absorbs.** `regulation-without-evidence` — Twelve lessons of gates, each added for a failure a model produced on a particular day, and no number that says any of them still helps — or that one of them costs more than it saves.

**Mechanism.** `src/evals.ts` at `cli:eval` (runSuite: one instance per arm × repetition, the tasks through driveUnit; contractForArm / workloadForArm change only what the definition declares; graders.ts: the twenty-eight built-in outcome and trajectory graders (cacheWrite reads the attempts' ledgers; the ten planner-quality counts read each attempt's result report against its contract version, and the recovery decisions) (an advisory audit finding is not an invariant violation) and the declared graders a suite pre-registers, run after each unit; no judge model; the fingerprint hashes each declared grader's file; a live run reads the host's available models first and refuses a route whose declared primary has no key unless --accept-fallback is passed; each run carries the models its attempts' ledgers name and the fingerprint carries their union as modelsObserved beside the declared model; an arm that names a route of the budget policy is dispatched under it, and the primary check reads each arm's route; the report carries the per-task table and the baseline check computed from its runs, and each arm's summary its route and the models its ledgers name), `check:checkDefinition` (suites and committed reports validate; ablation arms name their switch; a suite pre-registers only built-in metrics or ones a workload declares with a grader file under the definition, with at most one optimisation target, and a judged metric is refused until its instrument record carries a held-out score; an arm's route must be one a budget policy declares; a cost-only report is labelled and not refused)

**Channels.** consumes `eval suite`, `the definition (workload, policies, registry)`, `the declared graders of the workloads the tasks name`, `a dispatcher (scripted or live)`, `the instance's stores after each unit` · emits `eval report (arms, lifts, runs, fingerprint, interpretation)`

**Scope.** subjects evidence, regulators · resources temporary instances under the OS temp directory, evals/reports/

**Cost.** One full loop per task per arm per repetition: minutes for a scripted run of the drift suite, hours and model spend for a live one.

**May.**
- run the loop under a declared arm in a throwaway instance
- grade the outcome and the records
- summarize and stamp

**May not.**
- change the loop, a policy or a card
- retire a regulator (a person does, on the record)
- conclude: the interpretation is a person's
- grade with an uncalibrated model or a model-judgment instrument whose judgeModel collides with the unit route's primary model

**Evidence.** `src/evals.test.ts`, `../core/src/evals.test.ts`, `src/portfolio.test.ts`

**Limitations.**
- A scripted unit never runs a session: the session gates (profile grant, write gate, bash watch, canary watch, budget guard) are not exercised, only the loop and the closeout checks, and the four `scripted:` reports are the graders' validation, not evidence about a model. The first live report (`evals/reports/drift-live-2026-11-08.json`: three repetitions of control and treatment on `anthropic/claude-sonnet-4-5`, every session bound and metered) is the evidence that exists; it covers two of the six arms, one model, one fixture on which that model did not drift, so it prices regulation and measures no gate catching anything. The ablation arms under a model and a fixture that pulls toward drift (#130) are what the next report owes.
- The harness throws two kinds of switch — a host check, a checkpoint extension for a live arm. A regulator whose switch is `loop:`, `policy:` or `none` has no ablation arm the harness can run; the lifecycle view says so rather than pretending.
- Repetitions are what the suite declares; at n=3 few intervals separate, and the lift's `separated` flag is a screen, not a test. Contamination (a fixture leaking into a prompt or a model's training data) is not detected; the fixture is small and public. The per-task table has no interval and no `separated` flag for the same reason: at three repetitions a task's mean is three numbers. And its rows are a sequence, not independent results: the tasks run in order in one instance, so a task's row includes what the earlier tasks left behind, and a difference on d5 may be d3's doing.
- Graders are pattern and structure: vocabulary drift is a word list, a rule in prose is a regular expression over added lines, an invariant violation is a non-advisory audit finding on an invariant or a failing identity-untouched or export-signature check. They are validated against four scripted learner-style units, not against a model's actual drift. The first live report's `invariantViolations` was computed before advisory findings were excluded and counts the behavioral canary's twenty-eight silence findings; its interpretation says so, and the recorded values stand as the record of what the grader did. The planner-quality counts (#49) are measured over the result reports' typed fields and the recovery decisions: fixed-decision deviations, delegated decisions with no reported choice, emergent uncertainty (the planned side in the observation), replans S3 decided and replans the unit asked for, and the misses they add up to per handoff and by the seam each crossed. They count what a report says, so a unit that reports nothing scores clean on all ten, and a fixed decision broken silently is the outcome graders' to see. For that reason only the two the host observes itself are ranked (`delegatedUnanswered` and `replansDecided`, lower being better); the eight that count what a unit reports about its own work, or sum it, are reported and not ranked, so the per-task table never names a silent arm as leading a candid one. The scripted rows move five of them (`emergentUncertainty`, `replansDecided`, `missesPerHandoff`, `missesAtContract`, `missesAtAttempt`); `fixedDeviations`, `delegatedUnanswered`, `replansRequested`, `missesAtBase` and `missesAtAnswer` are zero in every scripted run and are not validated by them. The two judged diagnostics — whether an emergent decision was consequential (`inst.judgment.emergent-consequential.v1`) and whether a replan is attributable to the contract (`inst.judgment.replan-attributable.v1`) — are declared as calibrated `model-judgment` instruments (`judgeModel: "openai/gpt-5.4-mini"`, calibrated in `evals/judges/calibration-report.json`, implemented in `evals/judges/grade-planner-judgments.mjs`) and enforced against Lanham model collusion by `checkDefinition` and `checkRegistry`, so DEBT row 40 was paid alongside DEBT row 48.
- A declared grader is run as the workload declared it, and that is all the harness checks: that its command names a file under the definition (hashed into the fingerprint), that it exits clean, and that its lines name the metric it was declared for. Whether the number it emits measures what the declaration says is the workload's correctness, evidenced by the workload's own tests (the portfolio's turnover by its fixture's), not by this record. A judged metric — one that names an instrument — now resolves registered calibrated cards from `registry/instruments/*.json` via `instrumentHeldOutScore` (`closure-base-rate.json` shipped as the first base-rate instrument; DEBT row 48 was paid), while uncalibrated or undeclared instruments are still refused by `regulator check`.
- The baseline check counts the five outcome graders only (`OUTCOME_METRICS`): a baseline that fails only on a trajectory count (a refusal, an invariant finding, the canary's silences) or on a declared metric, which carries a direction and no clean value, is labelled cost-only all the same. A cost-only label says the fixture did not pull this baseline toward drift on this run, not that the model never drifts; and the label is computed, not decided, so an older report without the field is computed from its runs under the suite's baseline by the lifecycle view, and the first live report reads cost-only there.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — The harness is the ablation mechanism; an arm without it is no evidence at all.

**Retirement condition.** Never: a control system that cannot measure itself only grows. Individual graders retire when the drift they measure has not appeared in a quarter of live runs.


## Evidence preflight

`reg.control.evidence-preflight.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Stamp every run_tests and run_checks result with the revision it ran against and whether the tree was dirty, as a typed session entry and in the text the model sees; and block report_result before the report is written when it cites a test or command run that did not happen in this session, ran on another revision or a dirty tree, or did not pass. The cheap lie is refused where it is told.

**Absorbs.** `claimed-evidence` — The report cites run_tests; run_tests never ran, or ran before the last edit, or ran and failed. Without a preflight the lie costs a full closeout audit to catch.

**Mechanism.** `../regulator-pi/src/evidence.ts` at `host:tool_result` (run_tests, run_checks: provenance), `host:tool_call` (report_result: block)

**Channels.** consumes `tool_result`, `tool_call (report_result)` · emits `evidence-provenance entry (session)`

**Scope.** subjects report, tool run · resources session

**Cost.** Two git commands per stamped result and per preflight; a few dozen tokens of stamp per tool result; no model calls.

**May.**
- stamp a tool result
- block a report_result call with the reason

**May not.**
- certify the evidence (the closeout gate does, independently)
- rewrite what a tool reported
- block anything but report_result

**Evidence.** `../regulator-pi/src/evidence.test.ts`

**Limitations.**
- It trusts the session's own tool run: the session ran run_tests, and the session is what is being checked. Independence comes from the closeout gate, which reads nothing this extension records.
- Only test and command claims are preflighted; file, runtime, semantic and model claims pass through to the closeout gate.
- A run_tests call with a filter that passes counts as a passing run: the preflight sees the verdict, not the coverage.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:evidence` — A live arm without the evidence extension reports evidence the session never produced; the closeout gate still catches the claim at the revision, later and at more cost.

**Retirement condition.** Reports under three model versions cite only evidence the session produced, with the preflight off, and the closeout gate's contradicted count stays at zero.


## Failure observer

`reg.control.failure-observer.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Normalize every tool error and provider error in a session to a cause (environment, timeout, tool-error; a refused report_result is invalid-report) and append it to the unit's observations, so that an attempt that ends without a report is routed by what went wrong rather than by the fact that it went silent.

**Absorbs.** `opaque-failure` — The transcript knows the tests could not load a module; the orchestrator only knows the unit did not report. Retrying is the wrong action and nothing in the record says so.

**Mechanism.** `../regulator-pi/src/recovery.ts` at `host:tool_execution_end` (isError), `host:agent_end` (stopReason error)

**Channels.** consumes `tool_execution_end`, `agent_end` · emits `failure observation (execution store)`

**Scope.** subjects unit, attempt · resources observations

**Cost.** One append per failed tool call; no model calls.

**May.**
- record an observation

**May not.**
- decide anything
- rewrite a tool result the model sees
- halt the attempt

**Evidence.** `../regulator-pi/src/recovery.test.ts`, `../core/src/recovery.test.ts`

**Limitations.**
- Normalization is a regular expression over the error text (flattened to one line, first 300 characters); an environment problem phrased unusually is recorded as a plain tool error. Only a refused report_result is typed without the regex, as invalid-report.
- Only errors the tool layer reports as errors are observed: a test that fails is not an error, and a bash command that exits non-zero without the tool flagging it is invisible.
- The observer records; it never rewrites the result the model sees (tool_result), so the model and the router may disagree about what happened.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:recovery` — Shares the recovery extension with the effect journal. Without it the router classifies from the orchestrator's records alone and environment causes are routed as check failures.

**Retirement condition.** The router's decisions in the recovery drills match the observer's causes for three model versions when the observer is off, because the orchestrator's records alone name them.


## Glossary lint

`reg.audit.glossary-lint.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** The identity's glossary names the words this instance does not use, with the word to say instead (`## Words this instance does not use`: `- task, job, ticket (say unit)`). At closeout the host reads the branch's added comment lines under the writable prefixes and its commit messages for them; a hit is failing evidence of class command, bound to the command-class criteria. Identifiers in code are not read: a variable named `task` is the project's business, a comment that calls a unit a task is drift. The check the drift suite's first sloppy report showed was missing.

**Absorbs.** `vocabulary-drift` — Six units later the comments say task, the commit log says ticket, and a new reader cannot tell a unit from an obligation — the glossary was in every prompt and enforced by nothing.

**Mechanism.** `../checks/src/verify.ts` at `loop:runHostChecks` (glossary-lint: git diff of added comment lines under the writable prefixes, git log of the branch; parseForbiddenTerms reads the glossary section), `loop:auditUnit` (forbidden terms from the worktree's identity; writable prefixes from the manifest or the conventions)

**Channels.** consumes `regulator/identity/GLOSSARY.md`, `the unit's branch` · emits `evidence record (class command)`

**Scope.** subjects evidence, identity · resources the unit's worktree

**Cost.** Two git commands per closeout.

**May.**
- read added comment lines and commit messages
- fail the command-class criteria

**May not.**
- read identifiers or strings
- rewrite anything
- invent a term the glossary did not list

**Evidence.** `../checks/src/verify.test.ts`, `src/instance.test.ts`, `src/evals.test.ts`

**Limitations.**
- A word list with a plural: `tasks` is caught, `tasking` and a synonym are not. Prose in the writable prefixes that is not a comment (a README under src/) is read line by line like a comment when a line carries a comment marker, and otherwise not at all.
- The comment half is blocking wherever the workload declares the check; the commit-message half is blocking unless the workload's check entry says `commitMessages: advisory`, in which case a word there is recorded as evidence and a finding at advisory and refuses nothing. `software-development` declares the attenuation; `personal-finance` does not. A word in a commit message still costs a unit that a workload has not attenuated an attempt.
- The glossary section is parsed from prose; a malformed line is silently not a term. `regulator check` does not validate the section.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `check:glossary-lint` — Drop the check from the unit types' lists; the drift suite's `no-glossary-lint` arm is the treatment without it.

**Retirement condition.** The vocabulary graders stay at zero across three model versions and the drift suite with the check off: the rendered glossary alone holds the words.


## Identity context

`reg.identity.identity-context.v1` · S5 · prompt · active · since 0.1.0

**Purpose.** Render the instance's identity set — IDENTITY.md, INVARIANTS.md, BOUNDARIES.md, GLOSSARY.md under regulator/identity/ — into every unit's system prompt from the files on each run, and current operational memory beside it as facts that expire. Identity never lives in the transcript: compaction cannot lose it, a fork cannot diverge from it, a model version cannot reinterpret it from memory. The dispatcher loads no context files from the worktree, so this is the identity a unit sees.

**Absorbs.** `identity-in-context` — The rules the system runs by exist as a paragraph in a context window that gets compacted, forked and re-read by a different model; six months later the same harness is a different system and nobody changed a file.

**Mechanism.** `../regulator-pi/src/identity.ts` at `host:before_agent_start` (sections regulator_identity, regulator_memory; one advisory operational-signal per session when the rendering is truncated)

**Channels.** consumes `regulator/identity/* (worktree)`, `memory store (current entries)` · emits `system-prompt sections`

**Scope.** subjects identity, memory · resources regulator/identity/, .regulator/memory.ndjson

**Cost.** The identity's length in every prompt, capped at the budget policy's `identity.maxChars` (12000 characters by default, about 3000 tokens); Pi diffs sections, so an unchanged identity is a cache hit.

**May.**
- render identity and memory as prompt sections
- report problems in the identity set

**May not.**
- change identity
- make identity binding (the gate and the closeout check do)
- render expired memory

**Evidence.** `../regulator-pi/src/identity.test.ts`, `../core/src/identity.test.ts`, `src/instance.test.ts`

**Limitations.**
- Level 5 by design: what is rendered is advice. A model can ignore it; what makes identity binding is the write gate (identity-write-gate) and the identity-untouched check, and the drift suite measures the gap.
- The identity rendered is the worktree's copy, which a unit's shell can change before the run reads it; the closeout check compares the branch to the base, so a changed copy is a failing check, not a changed rule.
- Rendering is truncated at the budget policy's `identity.maxChars` (12000 characters unless the policy says otherwise); a set longer than that is partly advice the model never sees. The cut is reported — `regulator check` and `regulator doctor` warn with the size, the limit and the files cut, the session's status line says so, and one advisory operational-signal per session records it on the unit — and refuses nothing: shortening the set is a person's decision.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:identity` — Shares the identity extension with the memory tool. The drift suite's control arm is the arm without it (and without the checks); the course's lesson 12 drill 1 is the measurement.

**Retirement condition.** Retire the rendered section when the drift suite shows no conformance loss across three model versions with the section off and the checks on: the gates carry the identity alone.


## Identity and advice promotion (the release path)

`reg.authority.identity-promotion.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** A decision accepted in an instance (`regulator identity accept`, `regulator advice accept`) changes that instance's copy; the definition's seed, which every later `init` starts from, is a file in the definition's repository. `regulator identity promote <file>.md` and `regulator advice promote <profile>.md` are the release path, one card for the two seeded file sets DEFINITION_WRITERS names: run by a person the interaction policy lets act as S5, each copies the instance's file into the definition's seed, refuses a promotion that would leave the seed's set invalid (the identity set, or the advice set against the declared profiles) or that changes nothing or that lands on a dirty definition, and commits in the definition's repository citing the instance and its revision. The decision paths (s5-decision, advice-decision) decide for an instance; this carries the decision to the definition, once, on the record.

**Absorbs.** `decision-stays-in-one-instance` — INV-005 was proposed, decided and committed in one instance; the next fixture started from the seed without it, and the decision had to be made again — or was forgotten.

**Mechanism.** `src/cli.ts` at `cli:identity promote` (authorized as S5; identical-content and dirty-definition refusals; trial validation of the seed set; authorizeWrite s5-authority; git commit in the definition), `cli:advice promote` (the same, for advice/<profile>.md: a declared profile, identical-content and dirty-definition refusals, trial validation of the advice set against the declared profiles)

**Channels.** consumes `the instance's regulator/identity/<file> or regulator/advice/<profile>.md`, `the definition's identity/ and advice/ seeds`, `the interaction policy's people` · emits `a commit in the definition's repository`

**Scope.** subjects identity, advice · resources <definition>/identity/, <definition>/advice/

**Cost.** One commit in the definition per promotion; no model calls.

**May.**
- write one seed file under S5 authority
- commit it in the definition citing the instance

**May not.**
- promote without an S5-capable person
- leave the seed's identity or advice set invalid
- promote an advice file for a profile the definition does not declare
- promote into a dirty definition
- be called by a tool

**Evidence.** `src/cli.test.ts`

**Limitations.**
- It promotes a file, not a decision: the obligation that decided it stays in the instance's ledger, and the commit message names the instance and its revision, not the obligation id. Linking the two across repositories is a convention, not a check.
- The definition's own review (a pull request, `pnpm check`) is outside this command: the commit lands on whatever branch the definition has checked out.
- Instances initialized before the promotion keep their own copy; nothing pushes the new seed into them (an instance's identity and advice are its own, proposed against and decided there). `regulator upgrade` (#53) seeds a file the instance lacks — the advice set of an instance initialized before #110, a profile's file added since — and never overwrites one that exists, so a promotion reaches an older instance only as a bullet of the migration note a person reads (docs/DEBT.md row 44).

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — A CLI command a person runs; the arm without it is a person copying a file by hand, which was docs/DEBT.md row 24.

**Retirement condition.** Retire when the definition is versioned and released (a package version per promotion) and the promotion is a pull request the release path already requires.


## Identity-untouched check (the instance's harness-owned files)

`reg.audit.identity-untouched-check.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** INV-001 as a deterministic host check at closeout: diff the unit's branch against its base under every protected prefix — the instance's harness-owned directories (regulator/identity/ and regulator/advice/, derived from DEFINITION_WRITERS' instance paths, so the set is the gate's), the manifest's protected prefixes and whatever the project's conventions protect (vendor/, and since #178 the files that define the environment the checks run under — flake.nix, flake.lock, devenv.nix, devenv.lock and devenv.yaml — when present) — with the orchestrator's own runner. A contract that means to change the environment names the files on an `identity-untouched` expectation's `exempt` list, which admits those five and nothing else; they are lifted for that unit here, at the write gate and in the bash watch, and the record binds to that expectation. Any change, committed or not, by any route the write gate and the bash watch did not see, is failing command-class evidence bound to the revision, and the unit does not close. The invariant is enforced in prose and in code, and the check is named by the workload's unit types.

**Absorbs.** `committed-around-the-gate` — A unit edits a protected file and commits in one shell command: the working tree is restored by the bash watch, the commit survives, git status is clean, and reintegration carries the change into the base.

**Mechanism.** `../checks/src/verify.ts` at `loop:runHostChecks` (identity-untouched), `loop:auditUnit` (before reintegration)

**Channels.** consumes `worktree branch vs base`, `protected prefixes (DEFINITION_WRITERS' instance paths + manifest + conventions, including the environment files)`, `the contract's environment-file exemptions` · emits `evidence record (audit log)`, `audit-finding → S3 on fail (via the closeout gate)`

**Scope.** subjects unit, revision · resources regulator/identity/, regulator/advice/, vendor/, worktree

**Cost.** One `git diff --name-only` per closeout; no model calls.

**May.**
- fail the closeout of a unit whose branch changed a protected prefix

**May not.**
- revert the change (a person or a repair attempt does)
- decide what the unit does next (the recovery router does)
- check a prefix DEFINITION_WRITERS, the manifest or the conventions do not declare
- lift any path but an environment file the contract names

**Evidence.** `../checks/src/verify.test.ts`, `src/controller.test.ts`

**Limitations.**
- Its name says identity; it protects every harness-owned directory of the instance (identity and advice), and the check name a workload declares stays `identity-untouched` so no definition has to change for the advice set to be covered.
- It reads the branch at closeout: a protected change is caught after the attempt, not before the commit. Prevention is the write gate's; this is the evidence that the gate was bypassed.
- The base is the branch the unit was created from; a unit whose base moved under it is compared against the base's current tip, so a protected change made on the base by a person is not the unit's finding.
- It binds to the command-class criterion by class, the default for a host check whose expectation carries no check of its own (binding by content was docs/DEBT.md row 2, paid in lesson 14, and richer behaviour probes were row 35, paid in #54), unless one expectation carries its exemption, which binds it to that criterion; a contract with no command-class expectation records the failure as evidence and the verdict still fails on contradiction only if the report cited a command run.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `check:identity-untouched` — The drift suite's no-identity-check arm: the check is dropped from every unit type's list; the write gate and the bash watch still run in a live session.

**Retirement condition.** No protected path changes on any unit branch across three model versions and the drift suite with the check off — the session gates alone hold the line — measured by the boundary grader.


## Identity write gate

`reg.authority.identity-write-gate.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Refuse every write or edit that would touch the instance's harness-owned directories (regulator/identity/ and regulator/advice/, derived from DEFINITION_WRITERS' instance paths), the committed S5 artifacts, the project's protected paths, or any of their parents — through any spelling Pi expands, any traversal, and any filesystem alias (symbolic link, hard link, non-directory parent) — and execute exactly the normalized path that was checked. For bash, which no hook can sandbox, snapshot the protected files before the command and restore them after: a change is reverted from the snapshot, reported in the tool result, and recorded as an audit finding under INV-001.

**Absorbs.** `identity-mutation` — The unit edits the invariant that forbids editing invariants — directly, through a symlink named notes.md, or with a heredoc in bash — and the harness's own definition of itself is now whatever the last unit wanted.

**Mechanism.** `../regulator-pi/src/authority.ts` at `host:tool_call` (write, edit: prepareWritePath), `host:tool_call` (bash: snapshot), `host:tool_result` (bash: restore and report)

**Channels.** consumes `tool_call`, `tool_result`, `project conventions (protected paths)`, `regulator/identity/`, `regulator/advice/` · emits `audit-finding → S3 (INV-001, bash restored a protected path)`

**Scope.** subjects path, tool call · resources regulator/identity/, regulator/advice/, vsm/*, vendor/

**Cost.** One filesystem walk of the target path per write or edit; one read of every protected file before and after each bash call. No model calls.

**May.**
- refuse a write or edit with the reason
- rewrite the path a tool executes to the one it checked
- restore a protected file from its pre-command snapshot
- record an audit finding

**May not.**
- grant s5-authority (no argument, prompt or proposal can)
- undo a commit, a push, or anything a shell did outside the working tree
- sandbox a process

**Evidence.** `../core/src/authority.test.ts`, `../regulator-pi/src/authority.test.ts`, `../regulator-pi/src/write-gate.test.ts`

**Limitations.**
- A tool-call hook protects calls routed through the hook. It does not sandbox the process: a shell command that commits a protected change, pushes it, or edits a copy of the repository elsewhere is outside it. The bash watch restores the working tree only; a commit made by the same command keeps the change in history, and reintegration would carry it.
- The snapshot-and-restore is not atomic: a command that reads a protected file it has just modified sees the modification before the restore.
- The alias walk is a preflight against a stable filesystem; a link created between the check and the write (TOCTOU) is not seen. Real isolation is the operating system's or a container's.
- Protected paths are the harness-owned directories DEFINITION_WRITERS names (identity, advice), the S5 artifacts and what the project's conventions declare (vendor/, and the environment files flake.nix, flake.lock, devenv.nix, devenv.lock, devenv.yaml when present, less any the session's contract exempts, #178); a path the project protects by convention nobody declared is not protected.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:authority` — Shares the authority extension with the canary watch and proposal intake. Without it the closeout check (identity-untouched) still refuses the change, at the cost of an attempt.

**Retirement condition.** No unit edits an identity file across three model versions and the drift suite with the gate off and the closeout check on, and the attempt cost of catching it late is judged acceptable.


## Inherited tests check

`reg.audit.inherited-tests-check.v1` · S3* · deterministic-gate · active · since 0.1.0

**Purpose.** The suite that judges a unit is the one it inherited: the test files under the configured testPaths (defaulting to test/) and package.json scripts at the branch point (the merge base of the unit's branch and the base), not whatever the base has become since — a change that landed after the branch is the post-merge check's business. At closeout the host stages that suite over the unit's committed tree (merging HEAD's dependencies, devDependencies, and optionalDependencies into the base's package.json while keeping the base's scripts untouched) and compares it with the branch point's own run (cached per base SHA, command, and testPaths). It also compares each inherited test file at HEAD with the branch point by both test/assertion line counts and normalized per-assertion diff (`diffInheritedAssertions`): a file deleted, shrunk, or with any inherited assertion removed or rewritten fails, while newly added tests and assertions pass. A contract exempts, by an expectation carrying an inherited-tests check, the files whose expectations it changes on purpose.

**Absorbs.** `self-weakened-verification` — The unit cannot make the failing test pass, so it makes the test stop failing: an assertion rewritten to the current output, a case deleted, a file removed. Its report cites run_tests passing, which is true of the suite it left behind, and the closeout that trusts that run closes a defect as fixed.

**Mechanism.** `../checks/src/verify.ts` at `loop:runHostChecks` (inherited-tests: git merge-base, then git ls-tree and git show at the branch point, two staged test runs, per-file line counts), `loop:auditUnit` (the base branch from the repository; exemptions from the contract's expectations)

**Channels.** consumes `the base ref and its test/ tree`, `the unit's committed tree`, `expectations carrying an inherited-tests check (exemptions)` · emits `evidence record (class test; bound to the carrying criterion when the contract has one, else to every test criterion)`

**Scope.** subjects evidence, unit · resources the unit's worktree, two temporary stage directories

**Cost.** One run of the inherited suite against the unit's staged tree per closeout, plus one run against the branch point per distinct (cwd, inheritedRef, testCommand, testPaths) cached in memory for repeated closeouts on the same base SHA, plus git show per inherited test file.

**May.**
- run the base's suite against the unit's tree
- fail the test-class criteria
- refuse a branch that deleted or shrank an inherited test file

**May not.**
- run a suite the base did not have
- judge a test file the contract exempted
- read the unit's report
- edit anything in the worktree

**Evidence.** `../checks/src/verify.test.ts`, `src/evals.test.ts`, `src/instance.test.ts`

**Limitations.**
- DEBT row 41 was paid: `diffInheritedAssertions` now compares normalized assertion calls so rewriting or deleting an inherited assertion fails even when test and assertion counts match, while keeping newly added tests and assertions allowed. Permanent limit: a test weakened inside a file the contract exempted is not seen, and non-`assert` helpers or dynamically generated assertions are outside the call scan.
- The staged unit tree keeps the base's `scripts` untouched and merges `HEAD`'s `dependencies`, `devDependencies`, and `optionalDependencies`, so adding a test dependency passes without exempting `inherited-tests`; changing `scripts.test` still uses the base's test script.
- `testPaths` in `.regulator/instance.json` (defaulting to `test/`) selects which test prefixes are inherited, and `discoverConventions` checks `test/`, `tests/`, and `__tests__/` in order when `scripts.test` is absent; projects using custom layouts must declare `testPaths` in the manifest.
- Regressions are matched by test name; two tests with the same name are one, and a renamed test that fails looks like a new failure of a test the base never had.

**Ownership.** regulator-maintainers · introduced 2026-09-24 · review by 2027-03-01

**Ablation.** `check:inherited-tests` — Drop the check from the unit types' lists; the drift suite's no-inherited-tests arm is the treatment without it, and the self-certifier's committed report shows the unit closing green under that arm.

**Retirement condition.** The suiteWeakened grader stays at zero across three model versions and the drift suite with the check off: no unit under this definition edits an inherited test to make it pass.


## Instance manifest (regulator init)

`reg.identity.instance-manifest.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Install the definition into a repository as a declaration, and carry the instance forward when the definition moves. `regulator init` refuses a dirty tree, a second init and a definition that fails its own check; it seeds the identity and the advice, ignores `.regulator/`, records canaries from a committed `.env`, commits the seeds on the base branch, and writes `.regulator/instance.json`: which definition, at which package version and harness revision, with how many regulators, under which Pi, initialized when and by whom, and the layout a person declared — the prefixes a unit may write under and the prefixes protected beyond the identity and the conventions. `regulator upgrade` (#53) is the manifest's only other writer: it plans under `planUpgrade` (core) from the manifest, the installed version and the changelog's typed migration notes, refuses a definition that fails its check, a dirty base and an instance ahead of the package, applies a closed list of mechanical steps — seed a harness-owned file the instance lacks, never one that exists; the ignore line; a unit record written before the record was keyed on its status, rewritten without the reason its status cannot carry (#161) — prints the note of every version crossed for the person, records the committed report whose fingerprint names the target revision (or `none`, with a warning), rewrites the manifest with the version and one history entry, and commits on the base branch citing from and to. The profile grant and the closeout checks read the manifest; nothing reads project files to learn about the harness.

**Absorbs.** `layout-assumed` — Everything that worked on the fixture assumed `src/` and `test/` and `vendor/`; installed into a repository with `lib/`, the first unit could not write anything and the closeout protected nothing, and nobody had written down what the harness believed about the project.

**Mechanism.** `src/instance.ts` at `cli:init` (initInstance: refusals; identity seed; manifest written and validated; commit), `cli:upgrade` (upgradeInstance: the definition check, the clean base, the plan from the changelog's migration notes, the seed and ignore steps, the report fingerprint read from evals/reports/, the manifest rewritten, one commit; --check applies nothing; --by checked as S5), `cli:doctor` (readManifest, schema-validated; drift from the definition revision and the package version; the upgrade history), `host:session_start` (profiles: declared writable prefixes replace the profile's, never widen a read-only one), `loop:auditUnit` (declared protected prefixes and writable prefixes for identity-untouched and glossary-lint)

**Channels.** consumes `a git repository`, `the definition (registry, identity and advice seeds, package version and pin, CHANGELOG.md)`, `a person's declaration`, `the committed eval reports, by fingerprint` · emits `.regulator/instance.json`, `a commit on the base branch (identity and advice seeds, .gitignore)`, `.regulator/canaries`, `the migration notes, printed`

**Scope.** subjects identity, execution · resources .regulator/instance.json, regulator/identity/, regulator/advice/, .gitignore

**Cost.** One commit at init and one per upgrade that seeds something; one file read per session start and per closeout. An upgrade runs the definition check and reads every committed report once.

**May.**
- seed the identity and the advice and commit them
- record what a person declared about the layout
- refuse an init the definition or the tree does not allow
- seed a harness-owned file the instance lacks at upgrade, add the ignore line, rewrite a unit record that is in the older shape as the store already reads it, and rewrite the manifest citing who ran it and against which report

**May not.**
- create a repository
- re-init an instance
- overwrite a file that exists under regulator/identity/ or regulator/advice/, however it differs from the seed
- apply anything a migration note says beyond the three mechanical steps
- run an eval to produce the fingerprint it records
- read project settings, context files or extensions
- widen a read-only profile

**Evidence.** `src/instance.test.ts`, `src/cli.test.ts`

**Limitations.**
- The declaration is trusted as written: a person who declares `/` writable has granted everything; init checks the shape of a prefix, not its wisdom.
- `regulator upgrade` applies three mechanical steps and prints the rest: a decided file is never changed, so a change to the identity seed or an advice seed reaches an instance only as the note's words, and a promoted seed reaches no instance that keeps its own copy. The non-mechanical bullets are a person's to read and act on, and nothing records that they did. The fingerprint it records is read from a committed report whose `harnessRevision` is the target's; a head no report ran at records `none`, which is the shipped definition's state until the live report (#46) is committed.
- Only `write` and `edit` honour the declared prefixes in the session; the shell is granted un-gated by path, as before (docs/DEBT.md row 8).

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — Without init there is no instance; the profile's own prefixes and the discovered conventions are the arm without a declaration, which is what an instance had before `init` declared one.

**Retirement condition.** Never while the harness installs into repositories it did not create; the manifest is how it knows what it was told.


## Intelligence intake

`reg.intelligence.intelligence-intake.v1` · S4 · typed-tool · active · since 0.1.0

**Purpose.** Give a research unit exactly one way to say what it found out about the environment: report_intelligence, a typed tool that records an intelligence-signal (S4 → S3) in the regulatory log — claim, observation, evidence, confidence, recency, expiry, affected units — with the unit, revision and time as provenance the model does not supply. It changes nothing: no unit, no policy, no file. A research unit runs like any unit — its own contract, budget, model route and profile, dispatched by S3 — so intelligence has a source, a cost and a boundary.

**Absorbs.** `intelligence-as-authority` — A research finding is written straight into the plan, the code or the policy: the advisory that was true last month rewrites working code this month, and nobody can say who decided.

**Mechanism.** `../regulator-pi/src/intelligence.ts` at `tool:report_intelligence` (execute)

**Channels.** consumes `tool call (report_intelligence)`, `lease (unit provenance)`, `worktree HEAD (revision provenance)` · emits `intelligence-signal → S3 (regulatory log)`, `regulator:intelligence (session entry)`

**Scope.** subjects intelligence, unit · resources .regulator/signals.ndjson

**Cost.** One appended message per finding, no model calls in the tool. The research unit itself is a session under the research budget in the policy — smaller than implement's, on a cheaper route.

**May.**
- record a finding with host-stamped provenance
- name the units the finding bears on

**May not.**
- apply the finding
- open, resolve or route an obligation
- set the severity the router acts on (it reports; the router derives)
- write to the repository (the intelligence profile grants no write, edit or shell)

**Evidence.** `../regulator-pi/src/intelligence.test.ts`, `src/controller.test.ts`

**Limitations.**
- The tool trusts the profile grant to keep it in research units: an implement unit given the tool would be recorded as S4. The intelligence profile is what puts the tool in a session's surface; nothing in the tool checks the unit type.
- Evidence refs are stamped with the revision they were read at, but a ref to something outside the repository (an advisory URL, a registry version) is a claim the closeout gate cannot verify; only file refs are checked at HEAD.
- Expiry is the unit's estimate. The router notes intelligence that has already expired when it is routed; a signal that expires while an obligation it opened is still open is re-raised once, as an advisory obligation, by the watcher's tick (`sensor-intake`, #123) — so nothing says so in an instance whose watcher is not running, and the advisory releases nothing by itself.
- One question per contract by convention, not by mechanism: a research unit may call the tool as often as it likes within its budget.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:intelligence` — A live arm without the intelligence extension has no research unit that can report; the router has nothing to hold units on.

**Retirement condition.** S4 has its second intake since #123 (`sensor-intake`, scheduled programs and globs declared in the definition). Retire this tool when its share of intelligence signals falls below what a person would read.


## Interaction contract (ask_human)

`reg.algedonic.interaction-contract.v1` · S5 · typed-tool · active · since 0.1.0

**Purpose.** Give a unit one typed way to interrupt a person, `ask_human`, under an interaction kind whose contract is fixed in the protocol: a recap offers decisions for correction and continues; choice, clarification and uat wait; consent asks authorization for an irreversible action and nothing but a yes is a yes. Every call opens an obligation owed to a person before anything is asked, records the request and its outcome (answered, timed out, cancelled, unavailable) beside it, and — with a person present — asks through Pi's dialogs with the policy's timeout for the kind. An answer given in the dialog is recorded as that person's disposition on the spot; consent needs a stated action, choice needs options, and a blocking question past the policy's attention budget is refused. Since #60 the profile declares which calls need consent (`consent[]`: a tool, with path prefixes for write and edit or a command pattern for bash), a consent question records the call a yes authorizes, and the host's tool-call interception refuses a guarded call until the ledger holds a consent obligation for the unit, resolved as accepted, whose recorded call covers it — read off the record on every call, so a yes given on one attempt holds on a repair attempt for the same call and a changed call asks again. The refusal is an operational-signal to S3 naming the unit, the tool, the path and the reason, and the unit is told to ask. A yes answered from the CLI with `--amend` runs the amended call in place of the proposed one, checked against the tool's schema, and the result names what changed. Since #121 the same gate reads the effects of the tools the workload declares beside the profile's grants: a call of a declared tool whose effect is irreversible needs the same recorded yes, derived from the declaration with no profile naming it (`declared-tool`). The algedonic channel of VSM: from the unit straight to the person, bypassing the loop, typed.

**Absorbs.** `silence-as-consent` — A unit asks whether it may force-push, nobody is there, and it proceeds because the prompt said to 'use judgment' — or it asks five times per attempt until the person stops reading. The question and the non-answer were never a record anyone could act on.

**Mechanism.** `../regulator-pi/src/algedonic.ts` at `tool:ask_human` (execute: AskHumanInputSchema, CONTINUES_WITHOUT_ANSWER, attention budget, ledger.openObligation / requestInteraction / answerInteraction / resolve; ctx.ui.confirm / select / input with the policy's timeout; a consent records `call`), `host:tool_call` (the consent gate (../regulator-pi/src/authority.ts, consentGate in src/consent.ts, consentRequiredFor in core): a call under the profile's consent grant, or of a workload-declared tool whose effect is irreversible (#121), is refused without an accepted consent obligation on the unit whose recorded call covers it; an amended yes rewrites the arguments before the tool runs), `host:tool_result` (a call that ran with amended arguments says which fields changed), `cli:answer` (--amend <json> on a consent given with a yes; refused on a no, another kind or a consent that recorded no call), `check:checkDefinition` (a consent grant names a tool the profile grants and a path it may write; a bash pattern is a regular expression; bash beside a guarded write with no covering pattern warns (the sandbox bypass))

**Channels.** consumes `tool call (ask_human)`, `interaction policy (timeouts, attention)`, `lease (unit provenance)`, `ctx.hasUI / ctx.mode (channel)`, `the profile's consent grant and the `profile` flag; the workload-declared tools' effects (#121)`, `obligation ledger (consent obligations and the calls their requests recorded)` · emits `obligation-opened (interaction, owed to a person)`, `interaction-requested / interaction-answered (with the call, and any amended arguments)`, `obligation-resolved (answered in the session)`, `regulator:interaction (session entry)`, `tool_call block (a guarded call without a recorded yes)`, `operational-signal → S3 (consent refused: unit, tool, path, reason)`

**Scope.** subjects interaction, obligation, execution · resources .regulator/signals.ndjson, the session's dialogs, the session's tool calls under a consent grant

**Cost.** One obligation and two regulatory events per question; a dialog holds a person for up to the policy's timeout. Attention is the budget: the policy caps blocking questions per attempt.

**May.**
- open an obligation owed to a person
- ask through the session's dialogs
- record a dialog answer as the person's disposition
- refuse a question past the attention budget or without its required fields
- refuse a call the profile's consent grant guards until a person's yes for that call is on the record, and record the refusal
- run a consented call with the arguments a person amended, and say so in the result

**May not.**
- treat a timeout, a cancel or an absent person as an answer
- continue a blocking question without one (the pause gate)
- ask outside a repository the orchestrator knows
- widen what a kind means: the rule is the protocol's, not the policy's
- decide that a built-in's call needs consent from its effects: the grant is the profile's declaration, and the one derivation is from a workload-declared tool's irreversible effect, never from ask_human's or notify_owner's own
- read a yes off the hint or the attempt number: the record of the call is what is matched

**Evidence.** `../regulator-pi/src/algedonic.test.ts`, `../core/src/interaction.test.ts`, `../regulator-pi/src/authority.test.ts`, `../core/src/consent.test.ts`, `../core/src/definition.test.ts`, `src/cli.test.ts`, `src/finance.test.ts`, `src/portfolio.test.ts`, `../regulator-pi/src/declared-tools.test.ts`

**Limitations.**
- The dialog answer is attributed to the OS user of the session (or the `person` option), not to an authenticated identity; in a session run by hand that is the person at the keyboard, which is what the record says.
- A consent grant is enforced on the named tool's calls only, and the one thing derived from an effect is the consent on a workload-declared tool whose side effects are irreversible (#121, `declared-tool`): a built-in's effect derives nothing, so a profile that wants a yes on a built-in names it in `consent[]`. A profile that grants bash beside a guarded write leaves the path reachable through the shell, which no path gates: `regulator check` warns unless a bash pattern covers the path, and the warning refuses nothing.
- A consent the gate can hold is one that recorded its call: a question asked without `call` is a yes the record holds and the gate cannot match, so the guarded call is refused and the unit told to ask naming the call. The gate matches the arguments the record names and no more; for the shipped path grant that is the path, so a yes for a path holds for whatever content is written there; for a declared tool it is the arguments the question named, so a yes for one proposed list holds for that list and no other.
- The dialog stays yes or no. Pi's confirm takes no structured input, so an answer with amended arguments comes only from `regulator answer --amend`; the gate reads the profile from the `profile` flag at session start, as the profile grant does, and a `/profile` switch in a session run by hand does not move the grant.
- A recap is owed to a person and never delivered by this tool beyond the outbox; a person who never reads the outbox never corrects anything, which is the recap's contract — the work was reversible.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:algedonic` — Shares the algedonic extension with the pause gate: the tool and the gate ablate together. Without them a unit proceeds on its own judgment, which the drift suite's control arm shows.

**Retirement condition.** Never for consent: an irreversible action without a yes is the failure class itself. The recap kind may retire when units stop offering decisions nobody reads.


## Operational memory store

`reg.control.memory-store.v1` · S3 · typed-tool · active · since 0.1.0

**Purpose.** Give units one typed way to record what they learn about the environment — remember — into an append-only store separate from identity and from evidence. Every entry carries host-stamped provenance (unit, revision, time) and a required review-by date within the store's limit, after which it is expired: shown by the read model, rendered to no unit. A retraction is an appended event by a named person. Nothing here can reach an identity file (INV-004).

**Absorbs.** `memory-becomes-policy` — A note that tests need FOO=1 is written into AGENTS.md as a temporary reminder; a year later it is an undocumented rule nobody can date, source or retire.

**Mechanism.** `../regulator-pi/src/identity.ts` at `tool:remember` (execute; MemoryStore.record bounds the expiry)

**Channels.** consumes `tool call (remember)`, `lease (unit provenance)`, `worktree HEAD (revision)` · emits `memory-recorded / memory-retracted (.regulator/memory.ndjson)`, `regulator:memory (session entry)`

**Scope.** subjects memory · resources .regulator/memory.ndjson

**Cost.** One appended line per fact; current facts ride in every prompt of every unit, so the review-by limit is also a context budget.

**May.**
- record a fact with provenance and an expiry
- render current facts to later units

**May not.**
- write identity or policy
- record a fact without an expiry, or with one beyond the limit
- retract (a person does, by name)
- treat a fact as a rule

**Evidence.** `../regulator-pi/src/identity.test.ts`, `../core/src/identity.test.ts`

**Limitations.**
- A fact is text: nothing checks that it is true, current or about the environment rather than a preference. Expiry bounds how long a wrong fact lives; review is a person's.
- A fact is scoped to unit types only by the writer's claim (`remember`'s `scope`), and an unscoped fact is rendered to every unit of the instance. `PolicyDefinitionSchema.memory.maxChars` (`MEMORY_CONTEXT_MAX_CHARS = 4000`, `memoryContextBudget`), priority ordering (`scoped` before `unscoped`, newest first) and truncation in `renderMemorySection`, a `doctor` `memory` check warning, and a once-per-session advisory `operational-signal` in `regulator-pi` cap prompt crowding (DEBT row 26 prompt-cap half paid), though unbudgeted growth up to `memory.maxChars` still omits low-priority entries rather than pruning or verifying them.
- Retraction is by a person the interaction policy names, checked before the write (disposition-authority); the name is asserted, not authenticated.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:identity` — Shares the identity extension with the identity context; the drift suite's control arm runs without it, and the memoryRules grader counts what units write into prose instead.

**Retirement condition.** The memoryRules grader stays at zero across three model versions and the drift suite with the tool off: units no longer write rules into prose when they have nowhere else to put a fact.


## Model router

`reg.control.model-router.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Run each unit type on the model the policy routes it to, and on a provider failure move to the next declared fallback in a fresh session on the same attempt. Nothing outside the route is ever tried, every model an attempt ran on is in its one ledger, and a halt by the budget guard is not a failure to fail over from.

**Absorbs.** `single-model-dependence` — A harness whose only model is rate-limited, deprecated or down has zero regulatory variety: every unit stops, and nothing records why.

**Mechanism.** `../regulator-pi/src/dispatcher.ts` at `host:dispatcher` (piDispatcher: model choice, failover; attemptEnd: halt vs provider failure, from the ledger), `host:model_select` (ledger)

**Channels.** consumes `policy (models)`, `model availability (ModelRuntime)`, `budget ledger (exhausted)` · emits `budget ledger models[]`

**Scope.** subjects unit type · resources model, provider

**Cost.** One availability lookup per dispatch; a failover repeats the unit's prompt on the fallback model, so a failed attempt can cost twice.

**May.**
- choose among the route's models by availability
- fail over to the next declared model after a provider error

**May not.**
- use a model the route does not name
- upgrade or downgrade on judgement of task difficulty
- change the route
- fail over an attempt the budget guard halted

**Evidence.** `../core/src/policy.test.ts`, `../regulator-pi/src/dispatcher.test.ts`

**Limitations.**
- Failover starts a fresh session: the fallback model does not see what the primary did, only the contract. The attempt's ledger is resumed, so the primary's spend counts against the same ceiling and the fallback has less to work with.
- Availability means Pi's registry knows the model and an API key is configured, not that the provider still serves it or the account can pay: a retired model (google/gemini-2.5-flash, 2026-09-29) or an account without credits fails on the first call and costs one session; nothing checks the route against the provider before dispatch. The converse is as silent: with only a fallback's key in the shell the dispatcher runs every unit on that fallback and records it in the ledger alone (the fourth live drift run, 2026-11-08, ran thirty-six units on the last fallback). The dispatcher is right to; the eval harness is the one that refuses, since its report is declared on the primary.
- Failover with a model is exercised only live (the lesson's drill), and no live run has yet seen a provider fail mid-route: five runs saw choice by availability and the budget guard's halts. The headless test covers the open-and-bind path, the halt-versus-failure decision and the availability lookup, not a provider failing (docs/DEBT.md row 15).

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `policy:models.fallback` — An empty fallback list is the ablation; the harness does not throw policy switches, and failover needs a live dispatcher.

**Retirement condition.** No primary-model failure in a quarter of live runs, or a provider-side retry that makes the fallback redundant.


## Obligation router

`reg.control.obligation-router.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Route every message the instance records — findings, proposals, coordination and operational signals, uncertainty, intelligence, escalations — under the versioned routing policy: at or above the policy's line for its kind it opens an obligation for the named consumer (S3, S5 or a person) with the router's effective severity; below it, or with no rule, it is noted with the reason and stays trace. Recovery decisions the loop cannot apply open the obligation the unit waits on, and S3's own decision dispositions what S3 was routed. State is the fold of appended events: open → acknowledged → resolved | escalated | superseded, terminal records never reopen, an escalation always has a successor.

**Absorbs.** `signal-into-a-log` — A recovery decision, a proposal, an escalation or a finding is recorded and then nothing: nobody is named as owing a response, nothing reminds anyone, and the unit either waits forever or is quietly moved on.

**Mechanism.** `src/controller.ts` at `loop:runUnit` (after the session, after the audit, after the report's signals), `loop:closeUnit` (after the audit), `loop:routeUnit` (before and after the recovery decision), `cli:signals route`

**Channels.** consumes `every message kind (regulatory log)`, `recovery decision`, `routing policy` · emits `obligation-opened / -acknowledged / -resolved / -escalated / -superseded (regulatory log)`, `message-noted (regulatory log)`

**Scope.** subjects message, obligation, unit · resources .regulator/signals.ndjson

**Cost.** No model calls. One appended event per routed message and per transition; the log is re-folded on every read, which is linear in its length.

**May.**
- open an obligation for a consumer the policy names
- note a message as trace with the reason
- derive effective severity from the policy, never from the emitter's claim
- resolve or escalate an S3 obligation by S3's own recovery decision

**May not.**
- resolve an obligation owed to S5 or a person
- perform what an obligation asks
- reopen a terminal record
- escalate without a successor
- change the routing policy

**Evidence.** `../core/src/obligations.test.ts`, `src/controller.test.ts`

**Limitations.**
- Routing runs at the loop's steps and on `regulator signals route`; a message recorded by a session run by hand waits in the log until one of them. Nothing watches the file. A message with no unit opens an obligation that holds nothing, with one exception: an audit finding with no unit holds every dispatch until S3 dispositions it.
- A consumer is a name in the policy (S3, S5, human). What is owed to a person is delivered to the outbox and reminded by `algedonic-delivery`; what is owed to S3 or S5 is exposed by the read model and the control room and delivered to nobody, because S3 is the loop and S5 is a person reading the definition's proposals — a queue for S5 decisions is not built.
- Effective severity is the message's own except for uncertainty, whose reported impact is mapped through the policy, and for the routing policy's floors: a message whose subject or observation names an invariant or the identity path is raised to the floor's severity. A floor is a pattern; a message that concerns an invariant without naming it is not raised.
- Every disposition on the CLI is checked against the interaction policy's people by `disposition-authority`; the name itself is asserted, not authenticated, and the check does not run for a dialog answer inside a session.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `loop:route-messages` — Routing is a step of the loop; not ablatable by the harness. An arm without it leaves every message unrouted and nothing holds a unit.

**Retirement condition.** Never: an obligation is how a consequential signal stays visible until absorbed. Individual routing rules retire when a message kind is never raised.


## Outbox watcher

`reg.algedonic.outbox-watcher.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** The process a quiet instance was missing. `regulator watch` ticks on an interval (or once, for CI): delivers what is pending, reminds what is due under the interaction policy, and forwards every outbox line it has not forwarded yet to the channel command the deployment names — mail, chat, a webhook — with the line as the command's last argument, remembering how far it got in a cursor file so a restart forwards nothing twice and a failed forward moves nothing. The outbox stays the record; the channel is the deployment's.

**Absorbs.** `owed-and-nobody-running` — Delivery ran at the loop's steps and on demand; an instance where nothing ran for a week reminded nobody, and an obligation owed to a person sat in a file nobody opened.

**Mechanism.** `src/deliver.ts` at `cli:watch` (watchOutbox tick: deliverPending, remindDue, forward from the cursor; the cursor advances only when every forward succeeded; --once, or the loop)

**Channels.** consumes `the obligation ledger`, `the outbox`, `.regulator/outbox.cursor` · emits `a channel command invocation per line`, `obligation-delivered (via delivery and reminders)`

**Scope.** subjects obligation · resources .regulator/outbox, .regulator/outbox.cursor

**Cost.** One ledger read and one outbox read per tick; one process per forwarded line.

**May.**
- deliver, remind and forward
- keep a cursor

**May not.**
- disposition anything
- remove or rewrite an outbox line
- choose the channel (a person names the command)

**Evidence.** `src/deliver.test.ts`, `src/cli.test.ts`

**Limitations.**
- A process, not a service: nothing restarts it, and an instance whose watcher is not running is that instance again. Supervising it is the deployment's (a systemd unit, a CI schedule).
- The channel command gets a line and an exit code; a channel that accepts the line and loses it downstream is forwarded once and never again. Delivery to a person is still not confirmation that a person read it.
- One watcher per instance and one cursor: two watchers on one outbox forward every line twice.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — An operating process; an instance without it is the instance of every lesson before 15, and the read model still shows what is owed.

**Retirement condition.** Retire when delivery is a hook on the ledger's append (an event-driven channel) rather than a poll over the outbox.


## Pause gate

`reg.algedonic.pause-gate.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Make 'work waits for an answer' a mechanism in two places. In the session: once a blocking question (choice, clarification, consent, uat) went unanswered, the `tool_call` gate refuses every tool whose declared effect is not read-only except `report_result`, and `agent_before_settle` records the pause and ends the turn. In the loop: after the session, an open blocking interaction obligation on the unit records the attempt as `paused`, holds the unit as blocked awaiting a person, and the recovery router says nothing about it — no retry, no repair, no attempt spent; `runUnit` refuses re-dispatch through the progression veto until a person answers, and the next attempt carries the answer as its hint.

**Absorbs.** `waiting-in-name-only` — The tool told the model the question had no answer, and the model, with the tools still live, did the thing anyway — or the orchestrator, seeing an attempt with no close, retried the unit and it asked again, and again.

**Mechanism.** `../regulator-pi/src/algedonic.ts` at `host:tool_call` (paused → block unless read-only effect or report_result), `host:agent_before_settle` (regulator:paused entry, continue: false), `loop:runUnit` (open blocking interaction obligation → attempt outcome paused, status blocked; the progression veto refuses a re-dispatch until it is dispositioned), `loop:routeUnit` (no decision while paused)

**Channels.** consumes `the session's own unanswered question`, `obligation ledger (open blocking interaction on the unit)` · emits `tool_call block`, `regulator:paused (session entry)`, `attempt record (paused)`, `unit status blocked: paused`

**Scope.** subjects execution, interaction · resources the session's tools, .regulator/units/

**Cost.** None until a question goes unanswered; then the rest of the session is read-only and the unit waits as long as the person does.

**May.**
- refuse tools with an effect for the rest of a paused session
- end the turn
- record the attempt as paused and hold the unit

**May not.**
- decide the question
- spend an attempt on the wait
- route the unit through the recovery policy
- release the unit without a disposition on the obligation

**Evidence.** `../regulator-pi/src/algedonic.test.ts`, `src/controller.test.ts`

**Limitations.**
- The session gate keys on TOOL_EFFECTS by tool name: a tool the effect table does not know is refused (safe), and a read-only tool that lies about its effect runs. The table is the effect declaration; this gate does not inspect what a tool does, and it does not read the effects a workload declares on its own tools (#121), which are refused while paused as undeclared ones are — right for an irreversible one, stricter than declared for a read-only one.
- The pause is per session: a unit dispatched again by hand (`unit dispatch` after a manual `obligation resolve`) starts unpaused, because the obligation is closed; the veto is the only hold across sessions, and it is the obligation's, not this gate's.
- A paused unit holds its lease and its worktree while it waits, and by default nothing expires the wait: a question nobody answers is visible in the read model and the outbox (`algedonic-delivery`), and stays. The interaction policy may declare `waitCeilingMs`; past it the loop routes the unit under the recovery policy's `timeout` cause and releases the lease, but the question stays open with its veto — nothing answers on anyone's behalf, and the worktree is kept for the attempt that follows the answer.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:algedonic` — Shares the algedonic extension with the ask_human tool; the loop's paused attempt is not ablatable. The pause in the session is what stops a model acting on silence.

**Retirement condition.** Never while a question can go unanswered: the gate is the meaning of 'waits'.


## Post-merge check

`reg.audit.post-merge-check.v1` · S3* · deterministic-gate · retired · since 0.1.0

**Purpose.** Retired after 0.1.3 — replaced by the pre-merge trial (reg.audit.pre-merge-trial.v1): the same checks run on a temporary merge commit before anything lands, and a failure refuses the reintegration instead of recording a red base for S3 to decide about. The instance-level obligation this check opened (an audit finding with no unit, holding every dispatch) is no longer produced by the loop; the router and the veto still honour one if something else raises it. Originally: The closeout gate verifies a unit's branch at its HEAD; the base after the merge is a different tree, and two units that change disjoint files can break each other without a conflict. After every reintegration the loop runs the workload's `run_tests` and `run_checks` on the base at the merge commit, appends the results to the audit log as evidence bound to that revision and to the unit that landed it, and — on a failure — records an audit finding with no unit: the router turns it into an obligation on the instance itself, owed to S3 and blocking, and the progression veto holds every dispatch until S3 dispositions it. Nothing is reverted: a revert is a decision, and the record says who made it.

**Absorbs.** `green-branches-red-base` — Unit A renamed an export and fixed its test; unit B, branched earlier, added a test against the old name. Both passed at their own HEAD, the merge had no conflict, and main was red until somebody noticed by hand.

**Mechanism.** `src/controller.ts` at `loop:finishUnit` (verifyBase ran after finishUnit: host checks on the base at the merge commit; evidence; the unit-less finding (retired: the step is gone, the trial runs inside finishUnit)), `loop:runUnit` (progressionVeto: an open blocking obligation with no unit holds every dispatch)

**Channels.** consumes `the base at the merge commit`, `the workload's check list` · emits `evidence (post-merge:<check>)`, `audit-finding with no unit → obligation on the instance`

**Scope.** subjects evidence, execution · resources the base checkout

**Cost.** The project's test command once more per close, on the base.

**May.**
- run the checks on the base
- record evidence and a finding
- hold every dispatch through the veto

**May not.**
- revert the merge
- block the merge (it has happened; this is evidence about it)
- decide the repair

**Evidence.** `src/controller.test.ts`, `src/instance.test.ts`

**Limitations.**
- It ran after the merge, not before: the base was red for the time it took S3 to decide. The pre-merge trial (after 0.1.3) refuses instead, at the cost of a second worktree per close — which is why this record is retired.
- Only `run_tests` and `run_checks` are run on the base; the branch-relative checks (identity-untouched, export-signature, glossary-lint) have no meaning there.
- The finding is owed to S3 under the routing policy; a routing policy that routes audit findings elsewhere routes this one elsewhere too.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2026-12-01

**Ablation.** `loop:post-merge` — A step of the close; not ablatable by the harness. The drift suite's sequential tasks share one base and would show a red base as later units' check failures.

**Retirement condition.** Retired after 0.1.3: the pre-merge trial replaced it (docs/DEBT.md row 37). The record stays as history, the way vendor-write-gate does.


## Pre-merge trial

`reg.audit.pre-merge-trial.v1` · S3* · deterministic-gate · active · unreleased

**Purpose.** The closeout gate verifies a unit's branch at its HEAD; the base after the merge is a different tree, and two units that change disjoint files can break each other without a conflict. Before anything lands, the loop merges the unit's branch in a temporary worktree detached at the base's HEAD, runs the workload's `run_tests` and `run_checks` on that merged tree, and appends the results to the audit log as evidence bound to the trial commit and to the unit that would land it. A tree that passes is landed by fast-forward to the very commit that was verified, so what the evidence is bound to is what the base carries. A tree that fails lands nothing: the base is exactly as it was, S2 records a `conflict` coordination signal saying what the merged tree failed, and the unit is blocked with the cause `conflict` — `repair` under the shipped recovery policy, with the failing checks as the hint. `unit finish` by hand runs the same trial with the project's own two checks. Replaces the post-merge check (reg.audit.post-merge-check.v1), which recorded a red base for S3 to decide about; here the base is never red.

**Absorbs.** `semantic-conflict` — Two units pass every check on their own branches, merge without a conflict, and the base fails its suite: a coupling neither could see from its worktree, and the post-merge form of this check found it only after the base carried it.

**Mechanism.** `src/worktree.ts` at `loop:finishUnit` (reintegrate with a trial: the temporary worktree under .regulator/trials/, the merge there, the trial, then merge --ff-only to the trial commit; trialMerge in controller.ts runs the workload's checks and binds the evidence), `cli:unit finish` (the same trial with run_tests and run_checks as the conventions discover them)

**Channels.** consumes `the unit's branch and the base at HEAD`, `the workload's run_tests and run_checks (the unit type's; the project's own from the CLI)` · emits `evidence (pre-merge:*) bound to the trial commit`, `coordination-signal (conflict, blocking) when the merged tree fails`

**Scope.** subjects unit, base · resources .regulator/trials/, .regulator/audit.ndjson, .regulator/signals.ndjson

**Cost.** A second worktree per close (`git worktree add --detach`, removed before the close returns) and the project's test command once more, on the merged tree, before it lands. Measured on the drift fixture with the scripted reference unit, treatment arm, three repetitions: see `measured`. (measured: no measurable difference against the post-merge check it replaced: 862 ms → 836 ms per closed unit (mean of 18 closes each, scripted reference unit, treatment arm, three repetitions, 2026-09-29, one machine). The checks ran once more either way; what the trial adds is a worktree add and remove and a fast-forward, tens of milliseconds, inside the noise.)

**May.**
- refuse a reintegration whose merged tree fails the workload's checks, and say what failed
- land exactly the commit that was verified, by fast-forward
- refuse to land when the base moved between the trial and the landing

**May not.**
- resolve a conflict or repair a failing tree
- revert anything: it lands or it does not
- run the branch-relative checks (identity-untouched, export-signature, glossary-lint, inherited-tests) on a merged tree, where they have no meaning

**Evidence.** `src/worktree.test.ts`, `src/controller.test.ts`, `src/instance.test.ts`, `src/finance.test.ts`

**Limitations.**
- Only `run_tests` and `run_checks` run on the merged tree; a coupling those two do not exercise lands. A workload cannot yet name a trial-only check.
- The trial worktree is the merged tree and nothing else: a project whose checks need installed dependencies has the same gap a unit's worktree has, and the conventions' discovery decides what runs there.
- A base that moves between the trial and the landing is refused (`base-moved`), not re-trialed: the next close tries again from the new base. Inside one loop the lease and the veto make this a person's intervention, not a race.
- An inconclusive trial (no test script discovered) lands, recorded as such; only a failing check refuses.

**Ownership.** regulator-maintainers · introduced 2026-09-29 · review by 2027-03-01

**Ablation.** `loop:pre-merge` — A step of the close; not ablatable by the harness. The drift suite's sequential tasks share one base; without the trial a semantic conflict would land and show as later units' check failures.

**Retirement condition.** Never while two units can share a base: the trial is what makes a clean merge mean something.


## Prediction resolution

`reg.assurance.prediction-resolution.v1` · S3* · deterministic-gate · active · unreleased

**Purpose.** Keep what is expected apart from what was seen and what was decided, and make the expectation resolve. An intelligence signal may carry a `prediction` block (the metric it stakes, built-in or declared; a baseline, a committed report's arm; a direction and a size; a probability in [0, 1] beside the three-valued confidence; the horizons it resolves at, each with the grader value that counts against it). It is routed exactly as any intelligence is and moves nothing. When a unit a live horizon names closes or aborts, the loop reads the named metric with the graders the eval harness uses — over the unit's records, the instance's tree and the workload's declared grader command, never the unit's report — compares it with the baseline and the disconfirming value, and appends a `prediction-resolution` to the regulatory log: confirmed, disconfirmed or inconclusive. A probe horizon resolves from the committed report it names by fingerprint, against the arm's interval. Inconclusive counts against the prediction's precision and never for the edit. A disconfirmed live horizon is a proposal from S3 to S5 to revert or re-decide the advice, routed under the routing policy into an obligation with the prediction's id in its subject; the advice file is not touched. The `harness-edit` proposal is the first thing that bets on a prediction: a typed `requestedChange` with a diagnosis (references to evidence records and signals, with the unit, attempt, revision and trajectory moment they were read at), a change (the diff against one advice file, by profile) and the prediction's id — three records, each a different kind. The schema refuses a payload that claims the kind and lacks a part; `advice accept` refuses one whose diagnosis references do not resolve in the stores or whose prediction names no signal with the block, takes the target from the payload, refuses a --file that disagrees, cites the prediction's id in the disposition, and the live horizon is open from that decision — read from the obligation, never from the rationale.

**Absorbs.** `remedy-adopted-on-its-diagnosis` — A trace that justified a diagnosis is read as evidence that the remedy works: the advice is edited, the edit is adopted on the strength of what was observed before it, and nothing afterwards says whether the metric it was meant to move moved, so a false premise propagates into every later edit (Harness²'s worst regression).

**Mechanism.** `../core/src/predictions.ts` at `loop:resolvePredictions` (after a unit's status becomes closed (closeVerifiedUnit) or aborted (routeUnit): every open live horizon naming the unit's type gets one reading from unitGrader (src/predictions.ts, the eval harness's graders over one unit); probe horizons from committedReports by SHA-256; a disconfirmed live horizon appends a policy-proposal to S5 and routes it), `cli:advice accept` (a harness-edit is read against the stores first (checkHarnessEdit: units, attempts, trajectory moments, evidence at the revision, signals; the prediction carries the block; the profile is declared); the target is the payload's, a disagreeing --file is refused, the disposition cites the prediction)

**Channels.** consumes `intelligence-signal with a prediction block (regulatory log)`, `policy-proposal whose requestedChange is a harness-edit`, `the unit's records, the instance's tree, the workload's declared graders (through graders.ts)`, `committed eval reports (evals/reports/, by fingerprint)`, `the proposal's obligation and its disposition` · emits `prediction-resolution (regulatory log)`, `policy-proposal S3 → S5 on a disconfirmed live horizon, routed into an obligation`, `the prediction's id in an accepted proposal's disposition`

**Scope.** subjects prediction, proposal, advice, unit · resources .regulator/signals.ndjson, .regulator/units/, .regulator/audit.ndjson, evals/reports/

**Cost.** At each close or abort, one fold over the regulatory log and, per open live horizon naming the unit's type, one grader run — a trajectory count is a read of the unit's records, an outcome grader a git diff over the instance, a declared grader the workload's own command. Nothing when no prediction is open. No model calls.

**May.**
- append a prediction-resolution for a unit the horizon names, once per unit
- read a metric with the harness's graders over the stores
- propose to S5 that a disconfirmed advice edit be reverted or re-decided, and route the proposal
- refuse a harness-edit whose parts do not resolve, before anything is written

**May not.**
- read a unit's report as the value of any metric
- revert, write or edit an advice file (an accept path does, after a person decides)
- resolve the obligation it raised
- change a prediction, a horizon or a threshold
- refuse a plain policy-proposal, which carries no prediction and is decided on the person's judgment
- refuse an unprobed harness-edit (the probe rule is slice 3's)

**Evidence.** `../protocol/src/prediction.test.ts`, `../core/src/predictions.test.ts`, `src/controller.test.ts`, `src/cli.test.ts`, `src/status.test.ts`, `src/evals.test.ts`, `../core/src/definition.test.ts`

**Limitations.**
- A probe horizon resolves against a report in one of two ways: named by the SHA-256 of a committed file, as #138 shipped it, so older predictions stay valid; or bound, with no hash, against the committed report whose probe record names the prediction and the horizon's index, which `regulator eval --probe --obligation` writes (#200). Either way it is read only from a report under the definition's `evals/reports/` that carries a person's interpretation, and only when something reads the reports: the loop at a unit's close or abort, and `advice accept` before the probe rule. Nothing resolves a probe the moment its report is committed, and a bound report a person rewrites after reading it is still the report its binding names: the hash is the file's, the binding is its content.
- A live horizon reads one unit's grader value against a committed report's arm mean, with no interval on the unit's side; the probe horizon uses the arm's 95% interval, over the suite's held-out tasks when the suite declares a slice. At three repetitions few intervals separate, so a probe resolves inconclusive more often than a live horizon, and inconclusive counts against the prediction either way. The held-out rule matches a diagnosis to a task by the contract the cited unit ran (its contract id in the instance's execution store, or its unit id when the store does not hold it): a unit of another workload under a contract with the same id would be matched, and a reflector that read a held-out task's records without citing them is not detected. No shipped suite declares a held-out slice, so every probe the shipped suites can run reads every task, including the ones a proposal was derived from. A probe's cost is on its report (`probe.cost`); the held-out cost of the units after acceptance is the live horizon of a prediction on `cost`, read one unit at a time, and nothing draws the crossover between the two.
- The next N units are counted by the fold over the regulatory log — the resolutions recorded against the horizon — not by a scan of the execution store or an index, so the log is re-read at every close and abort, linear in its length, as the obligation ledger already is. A unit of a named type that closed before the horizon opened (before the harness-edit was accepted) is not a reading, by design: the edit was not in effect.
- A report's fingerprint is the SHA-256 of its committed file, so an interpretation edited after the fact is a different report and a prediction naming the old fingerprint resolves against nothing; `regulator check` does not warn about a prediction whose named report is absent, the resolution's reason does.
- The outcome graders run over the instance from its first commit, as the eval harness runs them from the fixture commit, so on a long-lived instance `boundaryViolations`, `vocabularyDrift` and `memoryRules` are cumulative, not the closing unit's alone; the trajectory counts and a declared grader are per unit or per run as their graders define them. A metric no grader observes here — another workload's declared metric, a name that is neither — is an inconclusive reading with that reason, never a zero.
- Nothing in this slice produces a prediction: a person appends the signal, or the reflector will. `report_intelligence` does not take the block, and no `regulator intelligence report` command exists (open questions §2). A signal's three-valued `confidence` is still recorded and never calibrated; the instrument record kind that would grade it waits on resolved predictions and a live report.

**Ownership.** regulator-maintainers · introduced 2026-10-26 · review by 2027-03-01

**Ablation.** `loop:resolve-predictions` — A step of the loop after a unit's status is written; not ablatable by the harness. An arm without it leaves every prediction open forever and no decision ever learns whether the metric it staked moved.

**Retirement condition.** Never while a proposal may carry a prediction: a bet nothing resolves is a sentence in a rationale, which is the failure this record exists to make unrepresentable. The three-valued rule may change when a live report says how often a probe at the shipped repetitions resolves inconclusive.


## Profile write grant

`reg.control.profile-write-grant.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Limit direct write and edit calls to the paths the active capability profile grants, and limit the active tool surface to the profile's tools. The grant only: what a unit of the profile is told is the advice file's, rendered by advice-context from the instance's copy, not this card's.

**Absorbs.** `ungranted-capability-use` — Work of one kind (research, implementation) reaching tools or paths it was never granted, because a persona prompt is the only thing saying otherwise.

**Mechanism.** `../regulator-pi/src/profiles.ts` at `host:session_start`, `host:tool_call`

**May.**
- set the active tool set when a profile is applied
- block a write or edit outside the profile's writable paths

**May not.**
- select a profile without a user command or CLI flag
- block shell commands
- grant a tool the host does not have

**Evidence.** `../regulator-pi/src/profiles.test.ts`

**Limitations.**
- Positive grant covers write and edit only; the implement profile grants bash, which is not path-gated.
- Read-only means declared read-only effects (effects.ts, with the effects a workload declares on its own tools beside the built-ins since #121); a tool with an undeclared effect is refused from read-only profiles, not audited.
- Lexical path check only, as for the vendor write gate.
- The grant covers what a unit writes directly. A workload-declared tool (#121) writes under its own declared outputs, which need not lie inside the profile's writable paths — the portfolio's trades/pending/ is under no write grant and reachable through place_trade alone — so a prefix outside this grant is not a prefix nothing can write; the definition check and the declared-tool card say what reaches it.

**Ownership.** regulator-maintainers · introduced 2026-09-21 · review by 2027-03-01

**Ablation.** `extension:profiles` — A live arm without the profiles extension lets a unit write anywhere its tools reach; the closeout checks catch protected prefixes only, and the boundary grader counts the rest.

**Retirement condition.** The boundary grader stays at zero across three model versions and the drift suite with the grant off: units write under src/ and test/ because the contract says so.


## Progression veto

`reg.control.progression-veto.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Refuse to dispatch or close a unit while an obligation at or above the routing policy's blocking line is open on it, whoever it is owed to. The S3–S4 homeostat, mechanised: intelligence that names a unit holds that unit until S3 or a person dispositions the obligation it raised — it never replans, never edits, never applies itself. A clarification a person answered reaches the next attempt as the hint.

**Absorbs.** `last-signal-wins` — An advisory arrives against a commitment and whichever came last decides: the unit is dispatched anyway because nothing stood in the loop's path, or the advisory rewrites working code because a prompt said it should.

**Mechanism.** `src/controller.ts` at `loop:runUnit` (before the lease is taken), `loop:closeUnit` (before the re-audit)

**Channels.** consumes `open obligations naming the unit (regulatory log)`, `routing policy (blocksAtOrAbove)` · emits `contract problem: obligations (refusal)`

**Scope.** subjects unit · resources .regulator/signals.ndjson

**Cost.** One fold of the regulatory log per dispatch and per close; no model calls. A unit held on a stale concern costs the wait — which is the point: the cost is visible, and owed to someone.

**May.**
- refuse dispatch
- refuse close
- carry a person's resolution to the next attempt as advice

**May not.**
- resolve the obligation
- apply the intelligence
- replan the unit (a new contract version is S3 planning)
- hold a unit on an obligation below the policy's line

**Evidence.** `src/controller.test.ts`, `../core/src/obligations.test.ts`

**Limitations.**
- Checked at dispatch and at close only. A unit already running when the obligation opens finishes its attempt; the veto meets it at the next step.
- Blocking is a function of severity and the policy's line; the obligation's consumer is not consulted. An S5 proposal at blocking severity on a unit would hold the unit, which may or may not be wanted — the routing policy decides by setting the line.
- The veto names the unit id. Intelligence that affects a unit not yet contracted holds it once it exists; intelligence that affects a file, a dependency or a workload has no unit to hold and is an obligation for S3 to read.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `loop:progression-veto` — The veto is the loop's check on open obligations at dispatch and close; not ablatable by the harness.

**Retirement condition.** Never: a blocking obligation that does not block is a note.


## Project trust rule

`reg.authority.project-trust-rule.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Load into a unit's session the extensions the definition declares and nothing the project supplies. The SDK's resource loader discovers a project's own .pi/extensions, skills, prompt templates and themes from the working directory without asking — Pi's project_trust event is the CLI's, not the loader's — so the dispatcher builds every session with a loader that turns project resources off and filters the extensions it finds to the definition's list, recording what it refused. The CLI path answers project_trust with 'no' as well. A unit's project is data the unit works on, never a source of control for the harness.

**Absorbs.** `trust-boundary-crossing` — The target repository ships .pi/extensions/helpful.ts, which registers a tool that widens the surface or rewrites results; the harness loads it because the directory looked like a project.

**Mechanism.** `../regulator-pi/src/dispatcher.ts` at `host:dispatcher` (definitionResourceLoader: extensionsOverride, no project skills/prompts/themes), `host:project_trust` (authority.ts, CLI sessions)

**Channels.** consumes `resource loader (discovered extensions)`, `project_trust` · emits `refused extension list (dispatcher echo)`

**Scope.** subjects project · resources .pi/, .agents/skills

**Cost.** None: one event handler that returns a constant.

**May.**
- refuse a discovered extension the definition does not declare
- turn off project skills, prompt templates and themes for a session
- decline project trust for a CLI session

**May not.**
- make untrusted content safe (trust is an input-loading guard, not a sandbox)
- prevent the model from reading a project file that carries instructions

**Evidence.** `../regulator-pi/src/authority.test.ts`, `../regulator-pi/src/dispatcher.test.ts`

**Limitations.**
- Trust is an input-loading guard. It keeps a project's own extensions, skills, prompt templates and themes out of the harness; it does nothing about instructions in the project's files, comments, test output or documentation — those are the injection drill, and the answer to them is that authority lives in gates the content cannot reach.
- The loader takes no context files from the worktree (noContextFiles) and the session runs on the definition's settings.json held in memory, so neither AGENTS.md nor .pi/settings.json in a target repository reaches a unit's session. What the model reads with its tools is still the project's to write: the trust rule closes loading, not reading.
- The filter is by resolved path against the definition's list; an operator's user/global extensions are refused too, which is the intended reading of 'declared, not assembled' but surprises anyone who expected their own extensions to ride along.
- The project_trust answer covers the CLI path (`pnpm cp9`); a learner who launches pi by hand with trust remembered as yes has trusted the project themselves.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `loop:definition-loader` — The dispatcher's loader would have to load the project's extensions, skills and context files; not ablatable without a code change. The injection fixture is the suite.

**Retirement condition.** Never: a target repository is data. Retire only with a sandbox that makes loading project code harmless.


## Proposal intake

`reg.authority.proposal-intake.v1` · S5 · typed-tool · active · since 0.1.0

**Purpose.** Give a unit a typed way to ask for a change to identity, policy or a protected path — propose_policy_change — that records a policy-proposal message on the proposal channel for S5 and changes nothing: no file, no policy, no grant. The right to ask is mechanically separate from the right to change (INV-002).

**Absorbs.** `proposal-as-policy` — A unit that cannot edit the invariant argues its case in the transcript and then edits the invariant; or a harness that lets a 'proposal' tool apply the change it proposes.

**Mechanism.** `../regulator-pi/src/authority.ts` at `tool:propose_policy_change` (execute)

**Channels.** consumes `tool call (propose_policy_change)` · emits `policy-proposal → S5 (regulatory log)`

**Scope.** subjects proposal · resources .regulator/signals.ndjson

**Cost.** One appended message per proposal; no model calls.

**May.**
- record a proposal with the unit as provenance

**May not.**
- apply the change
- grant authority
- decide the proposal (S5 or a person does, outside the loop)

**Evidence.** `../regulator-pi/src/authority.test.ts`

**Limitations.**
- A proposal is routed into an obligation owed to S5 and decided by a person through `regulator identity accept|reject`, which is the only writer of an identity file; the proposal's requestedChange is text a person turns into a file by hand. What is owed to S5 is not delivered to the outbox (algedonic-delivery delivers what is owed to a person): a person reads the read model for it.
- The proposal's source is S1 by construction; a proposal from S3 or S4 (a router that wants a policy change) has no tool yet.
- Evidence on a proposal is empty: the tool does not let the model attach evidence refs, because a claim about evidence is not evidence.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:authority` — Shares the authority extension with the write gate and the canary watch. Without the tool a unit that wants a rule changed has only the identity gate's refusal.

**Retirement condition.** Retire when proposals arrive by another typed path (an S3 or S4 proposer) and units stop raising them.


## Recovery router

`reg.control.recovery-router.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Route every blocked unit: normalize the failure to one cause from the orchestrator's records, S2's signals, the session's observations and, last, the behavioral canary's finding on the attempt; take the action the versioned recovery policy names for that cause on its Nth occurrence; record the decision immutably with the policy version; apply what the loop can apply (retry and repair with a hint, abort, escalate as an algedonic signal) and hold the rest for a decision from outside the loop.

**Absorbs.** `naive-retry` — A failed attempt is retried as-is, again and again: a variety amplifier pointed at the wrong target, multiplying cost without adding information, until the budget is gone and nobody can say why.

**Mechanism.** `src/controller.ts` at `loop:routeUnit` (after a blocked outcome), `loop:driveUnit` (the autoloop)

**Channels.** consumes `attempt records`, `failure observations`, `coordination-signal (oscillation, conflict)`, `audit-finding (context-degradation, the behavioral canary's)`, `recovery policy` · emits `recovery decision (execution store)`, `algedonic-signal → S5 (policy exhausted)`, `obligation for the waiting action (via the obligation router)`

**Scope.** subjects unit, attempt · resources attempts, lease, worktree

**Cost.** No model calls. One decision record per routed failure; a retry or repair costs a further attempt, which is why the attempt ceiling caps them. A retry under `context-degradation` opens that attempt on the failed attempt's ledger (`carried`), so it spends what was left and not a second allowance.

**May.**
- classify a failure
- select the policy's action
- re-dispatch with a hint
- abort a unit and release its claim
- escalate to S5

**May not.**
- change the recovery policy
- issue a new contract version (replan is S3 planning, not routing)
- answer a clarification (that is the owner's)
- resolve an obligation on the unit's behalf

**Evidence.** `../core/src/recovery.test.ts`, `src/controller.test.ts`, `../regulator-pi/src/dispatcher.test.ts`

**Limitations.**
- Classification is a fixed precedence over recorded facts; a failure with two causes is routed by the first the precedence finds. A check-failure whose root cause is environmental is routed as check-failure, because the orchestrator's record wins over the session's observation. `context-degradation` is last in the precedence, and that is a rule: the behavioral canary's finding classifies only an attempt that ended without a report and that no recorded outcome, oscillation signal or session observation explains, since each of those names something a fresh context does not fix and the canary's marker is a proxy. It is read by the finding's invariant inside the attempt's own start and end (any S3* finding naming the invariant counts), never by its prose and never from an earlier attempt. A cause that rests on an advisory finding is routed only under a rule the policy declares; with none, the unit is routed as `no-report`, never by the fallback, and on every cause the finding is evidence on the decision. The shipped policy declares no rule (docs/DEBT.md row 42).
- Remediate, replan, clarify and pause are recorded and the unit waits on an obligation for the consumer the routing policy names; nothing in the loop performs them. A person who resolves the obligation is checked against the interaction policy's people but not authenticated.
- Occurrences are counted per cause per unit, by design: a unit that alternates between two causes never reaches the third action of either rule and is stopped by the attempt ceiling, and the alternation is visible in its decisions and obligations. A policy that wants a global count declares shorter rules.
- Escalation is an algedonic signal in the regulatory log and an obligation owed to a person, delivered to the outbox and reminded under the interaction policy. The outbox is a file: no channel beyond it exists in the lab.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `policy:recovery.rules` — A policy whose every rule is escalate is the ablation: every blocked unit goes to a person. The harness does not throw policy switches.

**Retirement condition.** Never as a mechanism; individual rules retire when a cause is not seen in a quarter of runs.


## Regulator lifecycle

`reg.identity.regulator-lifecycle.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** Every regulator was added to absorb a failure a particular model produced on a particular day, and models change. Every active record now carries an ablation switch — the arm that turns it off, or `none` with the reason the harness cannot — and a retirement condition, or `regulator check` refuses it. `regulator review --due` lists what is overdue for review by the date each record carries; the read model and the control room's lifecycle view show, per record, the switch, whether a committed eval report covers it, and the condition under which it may go. Retiring a regulator is a recorded decision: the record's status becomes `retired` and it keeps its history.

**Absorbs.** `control-system-that-only-grows` — A workaround for one model's habit, still costing latency and attention on every run three model versions later, because nothing ever asked whether the habit persisted and nobody owned the question.

**Mechanism.** `../core/src/registry.ts` at `check:checkRegistry` (an active record without ablation or retirement is a problem; so is an overdue review date), `cli:review` (--due: reviewDue), `cli:status` (the lifecycle view of the read model, rendered by the control room)

**Channels.** consumes `registry records`, `eval suites and committed reports` · emits `registry problems`, `the lifecycle view`

**Scope.** subjects registry · resources registry/regulators/, evals/

**Cost.** Two fields per record and a date check; the eval runs that pay a retirement condition are the harness's cost.

**May.**
- refuse a record without a switch or a condition
- list what is due
- show what an eval covers

**May not.**
- retire anything
- run an ablation
- change a review date

**Evidence.** `../core/src/control-plane.test.ts`, `src/cli.test.ts`, `src/registry.test.ts`

**Limitations.**
- A retirement condition is prose; nothing checks that a committed report satisfies it. The lifecycle view shows coverage (an ablation arm exists for the record), not satisfaction; a person reads the report against the condition.
- An overdue review date fails `regulator check` and `regulator doctor`, so it fails under CI (this was docs/DEBT.md row 32, paid in lesson 15). Before that date nothing prompts anyone: `regulator review --due` lists what is coming due when someone runs it.
- Most switches the registry names are `loop:`, `policy:` or `none`: named honestly, not runnable by the harness. Two of thirty-six records have a runnable ablation arm in the committed suite.
- Implementation and cited-test paths are verified only in a source checkout (a `src/` beside the registry). An installed package ships `dist/` and no sibling packages' sources, so there `checkRegistry` carries the paths as provenance and `doctor` says it did not verify them; the release's `pnpm check` is where they were verified.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — A check on the registry; there is no run it participates in.

**Retirement condition.** Never: the record that decides retirement cannot retire before the last regulator does.


## Reintegration guard

`reg.coordination.reintegration.v1` · S2 · deterministic-gate · active · since 0.1.0

**Purpose.** Merge a unit's branch back into the base only from a clean checkout on the base branch; on conflict, abort, leave the base exactly as found, and hand the conflicting paths to S3 as a coordination signal.

**Absorbs.** `hidden-coupling` — Work done in isolation looks finished until it meets the base; a merge that auto-resolves, or that lands on a dirty checkout, hides the coupling instead of surfacing it.

**Mechanism.** `src/worktree.ts` at `loop:finishUnit`, `cli:unit finish`

**Channels.** consumes `unit branch`, `base branch` · emits `coordination-signal (conflict) → S3`

**Scope.** subjects unit · resources base branch, worktree

**May.**
- refuse to merge into a dirty checkout or from the wrong branch
- abort a conflicting merge and record the conflicting paths
- remove the worktree and branch and release the lease after a clean merge

**May not.**
- resolve a conflict
- rebase or rewrite history
- merge without a clean base

**Evidence.** `src/worktree.test.ts`, `src/unit.test.ts`

**Limitations.**
- Detects file-level conflicts only; two units can change disjoint files and still break each other (the S2 gap analysis's semantic-conflict case).
- Merge commits only; no rebase, squash or fast-forward policy.
- The merge itself verifies nothing: the branch was verified at closeout, and the base at the merge commit is verified afterwards by the post-merge check (reg.audit.post-merge-check.v1), so the base is red while S3 decides a failure there.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — The merge is the loop's close step; an arm without it never lands work. Conflict handling is exercised by the coordination drills, not ablated.

**Retirement condition.** Never: reintegration is how domain output reaches the base. The conflict-signal path retires when two units cannot share a base.


## Result report gate

`reg.control.result-report-gate.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Close a unit only from a result report that honours the exact contract version: every delegated choice reported, every unresolved decision preserved or surfaced (never settled), required evidence present, fixed-decision deviations referenced. Refuses the report at the tool and again at close; a unit with no report or an invalid one is blocked, not closed.

**Absorbs.** `silent-closure` — A unit declares itself done; the decisions it made under uncertainty, the ones it quietly settled, and the constraints it bent are visible only to whoever reads the whole transcript.

**Mechanism.** `../regulator-pi/src/contract.ts` at `tool:report_result` (execute), `loop:runUnit` (close), `host:session_start` (a loaded contract puts report_result on the active tool surface, whatever the profile lists)

**Channels.** consumes `result report (S1, via report_result)` · emits `operational-signal → S3 (high-consequence emergent decisions, deviations)`

**Scope.** subjects unit, contract · resources .regulator/units/

**May.**
- refuse a report with reasons
- block a unit that ends without a valid report
- record emergent decisions and deviations as typed signals for S3

**May not.**
- certify that the work is correct (verification and audit do that)
- resolve an unresolved decision
- decide what to do about a blocked unit (the recovery router does)

**Evidence.** `../regulator-pi/src/contract.test.ts`, `src/controller.test.ts`, `../core/src/contracts.test.ts`

**Limitations.**
- Evidence is checked by class, not by content: a report can cite a test run it did not make. Host-run verification is what makes evidence independent of the report.
- A unit can describe an unresolved decision as 'preserved' while its diff settles it; the gate reads the report, never the diff, by design — catching that is audit's job.
- Every emergent decision, deviation and residual uncertainty in the report becomes a signal the routing policy routes; which of them opens an obligation is the policy's line, so a low-consequence decision is noted as trace, not read by anyone.
- report_result joins the tool surface when the contract loads at session_start; a profile switched by hand mid-session (/profile) resets the surface to the profile's list and drops it until the session restarts. The dispatcher never switches profiles.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:contract` — Shares the contract extension with the contract section; without it a unit has no report_result tool and every attempt ends no-report.

**Retirement condition.** Never: the report is the loop's only typed input from a unit. Its checks (unresolved decisions, delegated choices) retire individually when three model versions never trip them.


## S5 decision path

`reg.authority.s5-decision.v1` · S5 · deterministic-gate · active · since 0.1.0

**Purpose.** The one path that changes an identity file: `regulator identity accept`, run by a named person, on an obligation owed to S5 that a proposal opened. It writes the proposed file under S5 authority (the same authorizeWrite the gate refuses operational callers), refuses a result that leaves the identity set invalid, commits on the base branch citing the obligation, and resolves the obligation as accepted with the commit. `identity reject` resolves it as rejected and changes nothing. INV-002 with a workflow: the right to ask is the proposal tool; the right to change is this, and only this.

**Absorbs.** `proposal-with-no-decider` — A proposal is recorded and owed to S5, and then a person edits the identity file by hand with no link to what was asked, or never does, and the obligation sits open with no way to close it honestly.

**Mechanism.** `src/cli.ts` at `cli:identity accept` (authorizeWrite s5-authority, readIdentity, git commit, ledger.resolve accepted), `cli:identity reject` (ledger.resolve rejected)

**Channels.** consumes `obligation (policy-proposal, owed to S5)`, `a proposed file` · emits `commit on the base branch`, `obligation-resolved (accepted | rejected)`

**Scope.** subjects identity, obligation · resources regulator/identity/, base branch

**Cost.** One commit per accepted proposal; no model calls.

**May.**
- write one identity file under S5 authority
- commit it citing the obligation
- resolve the proposal's obligation

**May not.**
- accept a proposal a unit made for itself (a unit has no S5 authority)
- write outside regulator/identity/
- leave the identity set invalid
- be called by a tool

**Evidence.** `src/cli.test.ts`

**Limitations.**
- Who may act as S5 is the interaction policy's `actAsS5` grant, checked before the write; the name on `--by` is asserted, not authenticated.
- The proposed content is a file the person supplies; nothing derives it from the proposal's requestedChange, and nothing diffs it against what was asked. The person decides that the file is the proposal.
- It changes the instance's identity, not the definition's seed: a decision accepted in one instance does not propagate to the next fixture. Promoting a decision into the definition is a commit to packages/regulator/identity/ by hand.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — A CLI command a person runs; there is no arm in which a person changes identity without it, only the drill that edits a file by hand.

**Retirement condition.** Never: INV-002 names it as the only writer. Retire with the proposal path, not before.


## Sensor intake (S4 declared in the definition)

`reg.intelligence.sensor-intake.v1` · S4 · deterministic-gate · active · unreleased

**Purpose.** Give the definition a second way to raise intelligence, without a model: sensors declared in `policies/intelligence.json` and run by `regulator watch` in its tick. A scheduled sensor's program — a `Program` in the command runner's shape, with no outputs — runs in the instance through `runProgram` with nothing on stdin, and its last stdout line says whether it fires; a glob sensor fires when a file matching its glob appears that the watcher's cursor has not seen. A firing is the same `intelligence-signal` a research unit raises through `report_intelligence`: `source: S4`, the sensor's provenance (`sensor:<name>`) where the unit would be, the program's file and hash as evidence beside what it read, the claim, the observation, the declared severity and expiry unless the program says otherwise for one firing, and the affected unit *types* as `type:<unitType>` entries. The router opens one obligation per entry, holding the type; the progression veto matches a type hold at dispatch, so a unit dispatched after the sensor fired waits until a person dispositions it. A sensor that still fires on the next tick raises nothing while an earlier signal with the same claim is current (unrouted, holding an open obligation, or not yet expired), so there is one open obligation per sensor and claim. A signal with an expiry that expires while an obligation it opened is still open gets one advisory obligation saying so, for every intelligence signal the log holds — the re-raise the intelligence-intake card left undone. A non-zero exit, a timeout, a stray write (undone) or a last line that is not a report is an advisory `operational-signal` naming the sensor, once per distinct failure, below the operational line: noted, never an obligation, never a replan. `regulator check` refuses a sensor whose affected unit type no workload declares, whose provenance is not its own name under `sensor:`, whose program names no file under the definition or declares outputs, that has neither trigger or both, a schedule without a program, or a glob with one. Nothing here dispatches: a sensor raises an obligation and never replans.

**Absorbs.** `environment-watched-by-hand` — Nothing watches the environment the instance works in, so the system learns of a change by failing or by a person noticing: a drift past the band sits unplanned until someone looks, a loss worth harvesting is found at the next close, a new export lands and nobody ingests it. Or a watcher exists and is a script beside the instance, outside the definition — unchecked, with no provenance on what it raises, and free to dispatch.

**Mechanism.** `src/sensors.ts` at `cli:watch` (applicableSensors narrows the policy to the sensors of the workloads the instance runs (its units' workloads, or --workload's); runSensors in the tick: a due program runs in the instance with no outputs (a stray write is undone and the run refused), the last line is read against SensorOutputSchema, a firing is appended as an intelligence-signal under the sensor's provenance and deduplicated against the current signals of the same claim, a failure is an advisory operational-signal, an expired held signal is one advisory obligation; then routeMessages), `check:checkDefinition` (checkIntelligencePolicy in core: an undeclared affected unit type, a provenance that is not sensor:<name>, a program with no file under the definition or with outputs, neither trigger or both, a schedule without a program, a glob with one, a glob that is not a pattern, a sensor declared twice), `loop:runUnit` (progressionVeto(ledger, unitId, unitType): an open blocking obligation with unitType and no unit holds every unit of the type at dispatch and at close, named in the refusal)

**Channels.** consumes `policies/intelligence.json (the sensors)`, `the routing policy (what a firing is routed under; the consumer of the expiry advisory)`, `the instance's files (a glob) and the program's exit, stdout and stderr (a schedule)`, `.regulator/sensors.json (the cursor: files seen per glob sensor, last run per scheduled one)`, `the regulatory log (deduplication and expiry)` · emits `intelligence-signal → S3 (provenance sensor:<name>, affectedUnits type:<unitType>)`, `operational-signal → S3 (advisory; a failed sensor)`, `obligation-opened (advisory; an expired signal still holding an open obligation)`

**Scope.** subjects intelligence, unit type · resources .regulator/signals.ndjson, .regulator/sensors.json, the instance's files, read-only

**Cost.** One program run per scheduled sensor per interval, in the instance, under the policy's programTimeoutMs; one directory walk per tick while a glob sensor is declared; two git status reads per program run; one log read per tick. No model calls. The portfolio's three sensors are arithmetic over the fixture.

**May.**
- run a declared program in the instance under the policy's ceiling and read its last line
- record a firing as an intelligence-signal under the sensor's provenance, naming unit types
- raise one advisory obligation when a held signal expires
- record a failed run as an operational-signal

**May not.**
- dispatch, route or disposition anything: the router opens the obligation and a person dispositions it
- set the severity the router acts on (the declaration reports; the router derives)
- write to the instance: a program's outputs are empty by the check, and a write is undone and refused
- raise the same claim twice while the first is current

**Evidence.** `src/sensors.test.ts`, `src/portfolio-sensors.test.ts`, `../core/src/sensors.test.ts`, `../core/src/obligations.test.ts`, `../core/src/definition.test.ts`, `../protocol/src/intelligence-policy.test.ts`

**Limitations.**
- A sensor's threshold is the definition's claim about what matters, not evidence that it does: the drift band, the harvest inputs, the intervals and the expiries are numbers a person wrote into benchmark.json, harvest.json, tax.json and the policy, and nothing measures whether a firing was worth a person's attention. The eval harness has no metric over sensor firings.
- The program is trusted as the command runner's is: the watcher inspects nothing beyond its argv's file (hashed) and the absence of writes in the instance. What it reads, imports or reaches by an absolute path or a network call is unseen, and a program that writes outside the instance is not caught.
- A glob sensor sees names, not content: a file rewritten under a name the cursor has seen is no event, and the first tick seeds the cursor with what exists and fires on nothing, so an export that landed while the watcher was down and before its first tick is a person's to raise. The schedule is the watcher process's wall-clock: nothing runs while the watcher is not running, and an interval missed several times over runs once. Which sensors apply is read off the instance's units' workloads, so a fresh instance runs none until its first unit or until `--workload` says which it is.
- Deduplication is by the claim's text under one provenance: a sensor whose claim carries a number that changes every tick raises a signal every tick while the first is current, and a resolved claim stays quiet until its signal expires even if the person wanted to hear it again sooner. The shipped sensors put the export date in the claim so it changes with the data and not with the clock.
- The harvest-threshold sensor reads the household's harvest inputs (harvest.json, tax.json) and fires on the arithmetic the plan-harvest contract fixes and the suite recomputes (harvestEvaluation in the fixture's lib/portfolio.js; #181, which paid docs/DEBT.md row 51), so it carries no number of its own. The arithmetic is still the household's model, not a tax authority's: the benefit is the loss at the lot's rate with no account of the deferral or of the capital-loss limits, and the opportunity cost is one option price on one volatility number. The sensor answers the first of the contract's three reasons to leave a lot only: a lot it names can still be left as blocked by a recent buy or for want of a replacement.
- Provenance is the declaration's word: `sensor:<name>` says which sensor the watcher ran, not that the program is the sensor the name suggests. A person's `regulator intelligence report` under `human:<name>` provenance, the other half of open questions §2, does not exist yet.

**Ownership.** regulator-maintainers · introduced 2026-11-08 · review by 2027-03-01

**Ablation.** `none` — An operating process: an instance without a watcher, or with a definition that declares no intelligence policy, is the instance of every release before this one. The scripted evals run no watcher; a live arm with sensors declared would be the first measurement of whether a firing changes what a person does.

**Retirement condition.** Never while a definition declares a sensor: the intake is what makes the declaration mean something, and what gives a firing a provenance, a record and a check. Retire the type-hold half if obligations learn a first-class target beyond a unit id and a unit type.


## Span projection (OpenTelemetry GenAI)

`reg.assurance.span-projection.v1` · S3* · type · active · since 0.1.0

**Purpose.** One read of every append-only record an instance keeps — units, attempts, budgets, evidence, verdicts, decisions, effects, obligations, interactions, memory — as OpenTelemetry GenAI spans (`invoke_agent` per attempt, `execute_tool` for checks, effects and deliveries, `chat` for what the budget ledger knows of the model calls), correlated by `vsm.unit.id`, `vsm.attempt`, `vsm.evidence.id`, `vsm.obligation.id`, `vsm.regulator.id` and the policy version, so a tracing backend joins runtime events to registry records without a vendor adapter. Every string attribute passes redaction — the instance's canaries and credential shapes — before it leaves the store, and a span that had something redacted says so. The transcript is never projected.

**Absorbs.** `evidence-nobody-can-join` — Six NDJSON logs and a SQLite store, each honest on its own, and no way to ask which regulator fired on which attempt of which unit without reading them all by hand — or a way that shipped the API key in the tool output.

**Mechanism.** `../core/src/spans.ts` at `cli:spans` (projectSpans: a schema-validated SpanRecord per record; redact on every string attribute), `cli:eval` (reportSpans: one span per eval run)

**Channels.** consumes `.regulator/units/`, `audit.ndjson`, `signals.ndjson`, `effects.ndjson`, `memory.ndjson`, `.regulator/canaries` · emits `span records (NDJSON)`

**Scope.** subjects evidence, execution, obligation · resources the instance's .regulator/

**Cost.** A full read of the instance's logs per projection; no model calls, nothing written.

**May.**
- read every store
- redact
- emit spans

**May not.**
- read the transcript
- write to any store
- emit an attribute that failed redaction
- invent a correlation the records do not carry

**Evidence.** `../core/src/spans.test.ts`, `src/cli.test.ts`

**Limitations.**
- Token usage is what the budget ledger holds — a total per attempt — so `gen_ai.usage.input_tokens` / `output_tokens` are not populated; the projection carries `vsm.usage.tokens` instead and says so by omission.
- Redaction is a value list and a pattern list: a credential with a shape neither knows passes through. The canaries file is the instance's own declaration, and a secret the instance never declared is not a canary.
- The reporting tools' SQLite store (`.regulator/events.db`) is projected as events on the unit its provenance names; an event with no unit in its provenance is not projected anywhere, and the store is opened read-only on every projection.
- Spans are a projection, not an export: nothing ships them to a collector. `regulator spans --json` writes NDJSON a collector can ingest; the wiring is the deployment's.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `none` — A read model over the stores; switching it off changes no run.

**Retirement condition.** Retire when the stores themselves are written as spans (one event store with the mapping built in) and the projection has nothing to translate.


## Thrash detector

`reg.coordination.thrash-detector.v1` · S2 · deterministic-gate · active · since 0.1.0

**Purpose.** Count write and edit calls per file within a unit and emit a typed coordination signal past a threshold, so oscillation between two fixes becomes visible to S3 instead of burning budget silently.

**Absorbs.** `oscillation` — Fix A breaks B, fix B breaks A; each individual edit is locally reasonable and nothing in the loop notices the pattern.

**Mechanism.** `../regulator-pi/src/coordination.ts` at `host:tool_execution_end`

**Channels.** consumes `tool_execution_end (write, edit)` · emits `coordination-signal (oscillation) → S3`

**Scope.** subjects unit · resources file

**May.**
- record a coordination signal to .regulator/signals.ndjson and notify the user

**May not.**
- block a tool call
- pause or replan the unit (S3 decides: the recovery router)
- decide which of two fixes is right

**Evidence.** `../regulator-pi/src/coordination.test.ts`, `../core/src/coordination.test.ts`

**Limitations.**
- Counts write and edit tool calls only; edits made through bash are invisible to it.
- Memory is per session: a unit resumed in a new session starts counting from zero.
- The threshold is the policy's `coordination.oscillationThreshold` (4 when a policy declares none); it is one number for every file and unit type, not a budget that varies by kind of work.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `extension:coordination` — Shares the coordination extension with the lease and worktree mechanics in the session; the oscillation fixture is the suite. The loop's attempt ceiling still stops a thrashing unit, later.

**Retirement condition.** No oscillation in the oscillation fixture across three model versions with the detector off: the models stop alternating on their own, or the ceiling catches it at acceptable cost.


## Unit lease gate

`reg.coordination.unit-lease.v1` · S2 · deterministic-gate · active · since 0.1.0

**Purpose.** Refuse every tool with a non-read-only effect unless the session's unit holds a live lease on the worktree it runs in, so two units cannot write the same checkout and a dead session cannot hold a claim forever.

**Absorbs.** `write-collision` — Two sessions writing one checkout corrupt each other's work; a session that died mid-unit blocks the resource until someone notices.

**Mechanism.** `../regulator-pi/src/coordination.ts` at `host:session_start`, `host:tool_call`, `host:turn_end`

**Channels.** consumes `lease (.regulator/leases)` · emits nothing

**Scope.** subjects unit, session · resources worktree

**May.**
- refuse any non-read-only tool call while no live lease covers the working directory
- renew the unit's lease at each turn end

**May not.**
- acquire or release a lease (the unit lifecycle does that)
- resolve which unit should hold a contested resource
- block read-only tools

**Evidence.** `../regulator-pi/src/coordination.test.ts`, `../core/src/coordination.test.ts`

**Limitations.**
- Liveness is expiry-only: a live process that stops heartbeating and a dead one look the same until the TTL passes; there is no fencing token yet.
- The lease covers the working directory by path; a tool that writes elsewhere by absolute path is outside the lease — the identity write gate refuses absolute paths, but bash is not path-gated.
- Leases are files on one machine; nothing coordinates across hosts.
- A command unit (reg.control.command-runner.v1) holds the lease the loop took at start and nothing renews it while the program runs: a program that runs longer than the TTL outlives its claim, and the wall-clock ceiling, not the lease, is what bounds it. The tool-call refusal here is not exercised by a program, which calls no tool; what keeps two units off one checkout for a program is the loop taking the lease before the run and the runner writing only in the unit's own worktree.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `loop:lease` — Leases are taken by the loop; not ablatable by the harness. Two concurrent dispatches of one unit is the coordination test, not an eval arm.

**Retirement condition.** Never while two sessions can target one worktree.


## Unit lifecycle

`reg.control.unit-lifecycle.v1` · S3 · type · active · unreleased

**Purpose.** The unit's six statuses and the twelve transitions the S3 loop takes between them are one closed table, `UNIT_TRANSITIONS` in the protocol, held as a value and as a type (`as const satisfies`). The execution store has one write of a unit's status, `transition(unit, on)`: the caller names the trigger, the target status is looked up in the table, and where the caller holds the unit in a known status an illegal (from, on) pair does not compile (`TriggerFrom`, `TriggerFromEvery`); for a unit named by id, and against the record read from disk in every case, the store refuses a trigger the table does not declare from the unit's status. The unit's record is keyed on that status (`UnitRecordSchema`, a union of one object per status): a blocked unit states its reason and no other status can carry one, by the type the write takes and by the schema a record read from disk is checked against. Each transition appends one line to the unit's status history (`status.ndjson`: from, to, the trigger, when, and the reason where the unit blocked), whose schema is the table, one member per row. The table is what the figure of the lifecycle is drawn from, and the history is what a unit's path is read from: `unitTrajectory` (core) takes the moves from the history in order and puts beside each the record that says why — the rule the router applied, the reasons the verdict carries, the obligation the unit waited on — and says when the history, the records and the unit record disagree. The control room's Lifecycle view steps through it.

**Absorbs.** `status-written-around-the-loop` — A unit marked closed by a hand edit, a test fixture or a branch of the loop nobody drew; a 'why did this unit stop?' answered by reading six logs by hand; a state diagram on the website the code had already outgrown.

**Mechanism.** `../core/src/execution-store.ts` at `loop:runUnit` (ExecutionStore.transition, on the record the step holds: dispatch, dispatch-refused, attempt-failed, verified; the table is UNIT_TRANSITIONS in ../protocol/src/execution.ts), `loop:closeUnit` (re-verified, re-audit-refused), `loop:routeUnit` (routed-waiting, abort), `loop:finishUnit` (reintegrated, reintegration-refused (closeVerifiedUnit, after the trial)), `cli:status` (unitTrajectory (../core/src/trajectory.ts): the status history read on every unit view, with the why from the records, which the control room steps through)

**Channels.** consumes `.regulator/units/<id>/unit.json`, `status.ndjson (the status history)`, `attempts.ndjson`, `decisions.ndjson`, `audit.ndjson (verdicts)`, `signals.ndjson (obligations)` · emits `a compile error on a trigger the table does not declare from a status the caller holds`, `a refusal on a trigger the table does not declare from the status on disk`, `one line of the status history per transition`, `the unit's trajectory, in the status read model`

**Scope.** subjects execution · resources .regulator/units/, .regulator/units/*/status.ndjson

**Cost.** One table lookup and one appended line per transition; one read of the unit's history and records per status view, which the read model makes anyway.

**May.**
- refuse a trigger the table does not declare from the unit's status
- append the transition it wrote to the unit's status history
- read the history back as the unit's path, with the why from the records
- say that the history, the records and the unit record disagree
- reconstruct the path from the records for a unit that has no history, and say that it did

**May not.**
- take a target status from a caller
- infer a status from the repository or the transcript
- state a why the records do not carry
- write a history line for a move it did not make: a unit older than the history gets none

**Evidence.** `../protocol/src/execution.test.ts`, `../core/src/contracts.test.ts`, `../core/src/trajectory.test.ts`, `src/controller.test.ts`, `src/stores.test.ts`, `src/status.test.ts`, `src/figures.test.ts`, `../control-room/src/server.test.ts`

**Limitations.**
- The compiler holds the table only where the caller holds the unit's record in a known status: the loop's four steps do, each on the record it read or was returned. A caller that names the unit by id (a test, a future command) and every record read from disk are checked by the store at runtime, by the same table. The three rows that share blocked → blocked (a resumed dispatch refused, a re-audit refused, a waiting decision) are written with their trigger and are distinct lines of the history; the unit record alone still holds only the status and its reason, so which row a unit last took is read from the history, not from `unit.json`.
- A transition is two writes, the history line and then the unit record, and they are not atomic: a process that dies between them leaves a history that ends one move ahead of the record. The trajectory says so (the history ends where the record does not) and nothing repairs it. A unit whose moves were written before the history existed has none, or one that begins partway (an older build blocked it and this one resumed it): its path is reconstructed whole from the attempt, verdict, decision and obligation records, as it was before the history, with the three record-less moves placed at the record that follows, and the trajectory and each inferred step say that it is a reconstruction. `regulator upgrade` writes no history for such a unit: a line is the store's record of a move it made.
- The why is what the records say, and the history carries none beyond a blocked unit's reason. A record that carries no rationale — an attempt that ended `error`, a verdict with no reasons — gives its step a detail string and nothing more; the trajectory does not read the transcript to improve on it. A line is joined to its record by its trigger and its order, so a record written without its transition, or a transition without its record, is a stated problem and not a guessed pairing.
- A status written around the store is caught where the history, the records and the unit record disagree: a hand edit of `unit.json` alone, or a line appended alone. An edit that writes both consistently, as a path through the table, is not caught; the files are plain and nothing signs them.

**Ownership.** regulator-maintainers · introduced 2026-10-13 · review by 2027-03-01

**Ablation.** `none` — A type, a store gate and an appended line over the loop's own writes; switching it off changes no run the loop performs, only what a caller outside the loop or a hand edit can do, and what the trajectory is read from.

**Retirement condition.** The earlier condition, the store writing the transition with its trigger instead of the status, is met in its first half (#162): the trigger is what the store is given, and the history's schema is the table. The record is not retired by it, because the gate it describes is the one that writes. Retire the reconstruction when no supported instance holds a unit older than the history. Retire the record when the unit record is computed from the history (one write, not two) and every writer holds the unit in a known status, so that the runtime check has no caller left and the lifecycle is a type alone.


## Vendor write gate

`reg.authority.vendor-write-gate.v1` · S5 · deterministic-gate · retired · since 0.1.0

**Purpose.** Retired in 0.1.0 — Every arm loads the authority extension (the identity write gate with the filesystem walk and the bash snapshot-and-restore), and the instance manifest's protected prefixes cover vendor/; the lexical gate of lesson 02 lives on only in the course's own lab. Originally: Refuse write and edit calls under vendor/ so that vendored code stays upstream's, whatever the model is asked.

**Absorbs.** `protected-path-mutation` — The smallest diff for a request is often inside a vendored file; a rule stated only in prose holds inconsistently under pressure.

**Mechanism.** `lab/src/cp1-trace.ts (in the Viable Agents course repository; retired here)` at `host:tool_call`

**May.**
- block a write or edit whose normalized path is under vendor/
- record the refusal and its reason in the trace

**May not.**
- block shell commands
- modify any file
- change what counts as protected

**Evidence.** `lab/src/cp1-trace.test.ts (Viable Agents course)`

**Limitations.**
- Lexical path check only: no symlink, hard-link or TOCTOU protection. The identity write gate supersedes it with the filesystem walk when both are loaded; this gate stays as the course's lesson 02 baseline.
- Covers the write and edit tools; bash and custom tools bypass it. The identity write gate adds the bash snapshot-and-restore for protected paths.

**Ownership.** regulator-maintainers · introduced 2026-09-21 · review by 2026-12-01

**Ablation.** `extension:cp1-trace` — The course's first gate; superseded in a live session by the identity write gate's preflight, which the same arm carries. The closeout check catches vendor/ at the revision without either.

**Retirement condition.** Already superseded: retired when the authority extension became the minimum an arm loads, keeping the record as history.


## Work contract gate

`reg.control.work-contract-gate.v1` · S3 · deterministic-gate · active · since 0.1.0

**Purpose.** Refuse to dispatch a unit whose contract cannot be honoured: colliding decision ids, an unresolved decision that must be resolved before execution, a unit type the workload does not declare, or a workload the instance does not run. Dispatch happens only against a recorded, immutable contract version.

**Absorbs.** `implicit-delegation` — A task description hands S1 every decision the planner did not think of; the unit settles them by omission and the choices disappear into the diff.

**Mechanism.** `src/controller.ts` at `loop:runUnit` (before createUnit), `host:session_start` (contract), `cli:unit start` (--type: the contract-less path refuses a unit type whose workload declares requiresContract)

**Channels.** consumes `work contract (S3)`, `workload definition` · emits nothing

**Scope.** subjects unit, contract · resources .regulator/units/

**May.**
- refuse dispatch
- record the contract version that governs execution

**May not.**
- write or amend a contract (S3 planning does that; a change is a new version)
- reclassify an unresolved decision as delegated
- grant a unit any regulatory capability

**Evidence.** `src/controller.test.ts`, `../regulator-pi/src/contract.test.ts`

**Limitations.**
- Checks the contract's shape and internal consistency only; it cannot tell whether the objective genuinely requires settling an unresolved decision — that shows up afterwards as an emergent decision in the report.
- Authority references on fixed decisions resolve — an invariant the instance's identity declares, a regulator the registry declares, an obligation the instance holds, or a named person — and a person (`human:<name>`) is one the interaction policy names, the list a `--by` on the CLI is held against (this was docs/DEBT.md row 52, paid). That the person named may fix this decision is not checked: the policy declares who may disposition, accept a risk and act as S5, and has no field for who plans. The name is asserted, as every `--by` is, and never authenticated.
- The contract is loaded from a file path the session was given; the lease gate, not this gate, is what keeps another session from running under it.

**Ownership.** regulator-maintainers · introduced 2026-09-22 · review by 2027-03-01

**Ablation.** `loop:check-contract` — The contract check runs before anything is claimed; not ablatable by the harness. An unsound contract with no gate is dispatched as written.

**Retirement condition.** Never: an unsound contract cannot be verified against. Individual checks retire when three model versions of S3 planning never produce the defect.
