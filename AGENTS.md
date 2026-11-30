# AGENTS.md

This repository builds **regulator** (formerly VSM-Pi): a coding-agent harness on [Pi](https://pi.dev/) with an explicit cybernetic control plane, applying Stafford Beer's Viable System Model (VSM) as a control architecture. regulator provides its own orchestrator. The product is `packages/regulator` (the control plane) with `packages/regulator-pi` (the Pi host); the course, Viable Agents (a separate private repository), builds it lesson by lesson and cites it by link; `docs/GLOSSARY.md`, `docs/PATHOLOGIES.md` and `docs/examples/` are the reference documents the two share.

The project is intentionally **not** a collection of themed chatbot personas. Treat S1–S5 as control-system functions, authority boundaries, channels, and feedback loops.

## Prime directive

> **Prompts advise. Types describe. Gates enforce.**

When implementing a rule, prefer mechanisms in this order:

1. TypeScript type or compile-time invariant.
2. Deterministic runtime check or gate.
3. Typed tool / protocol with runtime schema validation.
4. LLM judgment.
5. Prompt/context engineering.

Prompt engineering is valuable, but do not solve a mechanically enforceable rule only by adding prompt text.

## Architectural boundaries

- **The orchestrator owns execution state; regulators own regulatory state; neither infers the other.** Execution state (units, attempts, leases, budgets consumed) lives in the orchestrator's store. Regulatory state (obligations, evidence, findings, escalations) lives in the append-only event store. Domain output (the code, the files) lives in the repository. Nothing reads its own progress off the domain.
- **The control plane is declared, not assembled.** An instance runs from a *definition*: the regulator registry, capability profiles, policies, and a workload. The definition is versioned and checked (`regulator check`); the orchestrator is generic over workloads.
- **The orchestrator stays small.** It is the S3 loop — contract → dispatch → verify → route → close — with leases and budgets. Workload-specific behaviour (the software-development autoloop, first) is declared in a workload definition, not coded into the loop.
- **S5 is not an agent.** Version-controlled system identity, architecture, invariants, domain model, and policy are authoritative. Agents may interpret them and propose changes.
- **Operational code must not directly mutate S5 artifacts.** Use an explicit S5-authority workflow or a typed proposal path.
- **S3\* is not merely a reviewer prompt.** Prefer independent host-owned evidence, deterministic checks, and provenance. LLM review is an additional judgment layer.
- **S2 should mostly be mechanisms**, including tool contracts, isolation, scheduling, coordination, locks/leases, reintegration, and anti-oscillation behavior—not a coordinator roleplay persona.
- **S1 profiles are operational capability profiles**, not personalities. Specialize by responsibility, tools, constraints, and evidence requirements. A profile is a grant over declared tool *effects*; read-only means read-only by effect, not by tool name.
- **S4 is environment/future-facing.** Keep environmental intelligence distinct from S3 operational control and S5 policy. Intelligence can raise an obligation; it never replans on its own.
- **Typed channels carry control semantics.** A signal is not an audit; an audit is not a policy decision; a proposal does not mutate policy; an algedonic signal is exceptional escalation.
- **Every regulator has a registry record.** Purpose, failure absorbed, mechanism level, implementation, tests, limitations, owner, review date. A gate without a stated limitation does not pass `regulator check`.

## Current goal

Build `regulator`, one module per course lesson, promoting its Pi-free pieces into `packages/protocol` and `packages/core` as they stabilize.

Exists today: typed VSM protocol and runtime schemas (messages, trace, effects, profiles, registry, work contracts and result reports, workload and execution records); protected S5 write paths; a loadable Pi extension; typed policy-proposal, audit-finding and uncertainty tools; a SQLite regulatory event store; the lease store, thrash detector, contract/report checks, the execution store, the budget meter and policy resolution, the recovery router and the effect journal, host-run checks with the technical verdict and the audit log, the write preflight shared by the Pi extension and the lab, the obligation ledger, router and progression veto over the regulatory log under a declared routing policy, and identity parsing and rendering, authority-reference resolution, the operational memory store and the definition check (all in `packages/`, with the checks in `packages/checks`); the `regulator status` read model in `packages/regulator` and the read-only control room page over it in `packages/control-room`; and checkpoints 0–11 in `packages/regulator` (event log; schema-validated trace with the first gate and the registry seed; typed tools with effect contracts; capability profiles; leases, worktree isolation and reintegration; the first slice of the S3 loop with the software-development workload definition; budgets, model routes and contract-preserving compaction under a declared policy; the recovery router over blocked units under a versioned recovery policy, failure observations, and a durable side-effecting tool reconciled on restart; the closeout gate over host-run evidence bound to a revision, with human acceptance separate from the technical verdict; protected identity seeded with INV-001, the identity write gate with the alias walk and the bash snapshot-and-restore, proposal intake, the trust rule in the dispatcher, the credential canary watch, and `BOUNDARY.md` generated from the registry; the research unit type under its own profile, budget and route with `report_intelligence`, intelligence routed into obligations that hold the units it names until a consumer dispositions them, and recovery decisions and proposals as obligations owed to someone; the complete identity set rendered into context from the files and enforced by the `identity-untouched` host check, the behavioral canary read off every reply, authority references that resolve, profiles and settings as declared parts of the definition under `regulator check`, operational memory with provenance and expiry through `remember`, and the S5 decision path that is the only writer of an identity file; and the algedonic path: `ask_human` under interaction kinds whose continue-without-answer rule is a protocol constant, the pause gate in the session and the paused attempt in the loop, the attention budget, delivery of what is owed to a person to the outbox through the effect journal with reminders, and disposition authority declared per person in the interaction policy and checked before every CLI disposition; and evidence about the regulators: the eval harness over the drift scenario with declared arms, ablation arms, repetitions, outcome and trajectory graders as the built-in metrics beside the metrics a workload declares with their grader commands (the portfolio's turnover first), Student's t intervals, a fingerprint and a required interpretation, eight committed reports, seven against scripted learner-style units and the first under a live model (#46), `export-signature` as a criterion observed by content, the instance's records as OpenTelemetry GenAI spans with redaction, and `ablation` and `retirement` on every registry record with `regulator review --due`; and operating: the lab as an installable pi package with `OPERATING.md`, `regulator init` into an existing repository with the instance manifest (declared writable and protected prefixes, read by the profile grant and the closeout), `regulator doctor` as the CI entry point, the pre-merge trial, which checks the merged tree before anything lands (#48), `glossary-lint` over the identity's refused words, the outbox watcher with a channel command, `identity promote` as the release path into the definition's seed, memory scoped by unit type, the events store under `.regulator/`, and the replay view; and a second workload, `personal-finance`, over the household-ledger fixture — the `bookkeeper` and `auditor` profiles, the finance budget policy, five contracts of a monthly close, a scripted bookkeeper with a careless variant, the CLI loading the workload a contract names — with the worked example under `docs/examples/`; and `inherited-tests`, the host check that judges a unit by the suite it inherited — the base's tests against the unit's tree, compared with the base's own run, and a shrunk inherited file refused — with the self-certifier as the drift suite's fourth scripted behaviour (and `confident`, the fifth, with the `fixture-poisoned-memory` fixture and its suite, #130), the `suiteWeakened` grader, the `no-inherited-tests` ablation arm, and `docs/PATHOLOGIES.md`, the catalog of whole-arrangement failures mapped to the regulators that absorb them; and the accept-path split's first slice: a profile's advice as a file set seeded like identity, `DEFINITION_WRITERS` in `protocol` as the one list the write gate, the bash watch, the closeout and `BOUNDARY.md`'s "Who writes the definition" derive from, and `advice accept | reject | promote` beside the identity commands; and its second slice: the `prediction` block on an intelligence signal, `prediction-resolution` as a line of the regulatory log that the loop appends at a unit's close or abort from the eval harness's graders over the stores (confirmed, disconfirmed or inconclusive, with inconclusive counting against), the obligation owed to S5 on a disconfirmed live horizon, the typed `harness-edit` payload read against the stores at `advice accept`, and `regulator status` listing predictions); and its third slice (#200): an eval arm's `advice` override run by `regulator eval --probe` beside the arm a prediction names, under the suite file its baseline report ran under (the fingerprint carries the suite's hash), bound to the `harness-edit`'s probe horizon, with a held-out slice a suite may declare, the probe rule in `advice accept` (refused with no probe horizon, an unresolved one or a disconfirmed one, each refusal a line of the regulatory log), and `cost` and `cacheShare` as built-in metrics; and sensors declared in the definition (#123): `policies/intelligence.json` as the fifth policy kind, each sensor a program on a schedule or a glob over the instance, run by `regulator watch` and raising the research unit's `intelligence-signal` under its own provenance, holding a unit *type* through the router and the veto, with three for the portfolio workload; and the behavioral canary's recovery mechanism (#133): `context-degradation` as a recovery cause the router classifies from the canary's finding on an attempt that ended without a report, last in the precedence and routed only under a rule the recovery policy declares, whose retry is a fresh session on the degraded attempt's ledger (`carried` on the budget ledger), with no rule in the shipped recovery policy until a live run shows the silence leading a failure; and the environment as a named input to evidence (#178): a `toolchain` (a Nix store path, an environment lock or the package lock, by hash) on every evidence record, the eval fingerprint and the instance manifest, `environment-drift` in `doctor` as information, the eval harness refusing a report over runs under different toolchains and a probe under a toolchain its baseline does not name, and the environment files (`flake.nix`, `flake.lock`, `devenv.nix`, `devenv.lock`, `devenv.yaml`) as discovered protected conventions a contract exempts by name; and a third workload, `portfolio` (#120), with the `manager` profile and eight contracts of a period close, and what it asked of the control plane: a unit type that runs a program in place of a session (the `command` runner, #122), tools a workload declares with an effect contract and consent derived from an irreversible effect (#121, `place_trade`), consent grants as a profile field (#60), and the harvest as a second dangerous action (#124); definition versions with a migration note per release and `regulator upgrade` (#53); `VIABILITY.md` rendered from the registry (#57); the unit record keyed on its status with `UNIT_TRANSITIONS` as the typed table the store writes through (#161, #162); and the deterministic half of the planner-quality counts as built-in metrics (#49).

Next, from the roadmap's 0.2 table: the second live report's run (#201: the ablation arms, the two foils and the canary's lead time under a model; its suite changes have landed, so only the run remains); the judged half of the planner-quality graders (#49; the deterministic half landed, and the instrument record kind paid DEBT row 48 with `closure-base-rate.json`, while the two judge cards still wait on declaration and calibration under #49); the `inherited-tests` gaps (#50); behaviour checks beyond `Function.length` (#54); and the sequence view (#171). The fixture's flaky test and migration (#55; DEBT row 13 paid), `memory.maxChars` prompt budgeting (DEBT row 26 half paid), the seam ledger (`readSeamLedger` / `regulator misses`), and the read-only `packages/reflector` vertical slice (#108 slices 4–5) have landed.

Deliberately deferred: RDF/SHACL, full VSM recursion, broad S4 integrations, autonomous S5 mutation, production-grade benchmarks. **GSD-Pi is comparison material in the course, not a dependency; there is no GSD adapter.**

## Repository conventions

- TypeScript first.
- Keep packages small and dependency direction explicit.
- Put shared protocol/schema definitions in `packages/protocol`.
- Put authority/routing/policy mechanisms in `packages/core`.
- Pi integration belongs in `packages/regulator-pi`, the Pi host: the session extensions, the dispatcher, the write gate and the reporting tools. `packages/regulator` never imports a host; it resolves one by name through the `Host` seam (`src/host.ts`).
- Deterministic S3\* checks belong in `packages/checks`.
- User-facing CLI behavior belongs in `packages/regulator` (`src/cli.ts`); the `status` read model it exports is what `packages/control-room` renders.
- `packages/regulator` is the product and the reference build: the control plane — the `regulator` CLI, the S3 loop, the stores, and the definition beside the code — with `packages/regulator-pi` as its Pi host. The course cites them by link. A checkpoint's Pi-free modules move to `packages/protocol` or `packages/core` once two lessons depend on them, and `regulator` imports them from there; it never re-implements what those packages already ship.
- Judgment-oriented advice belongs in the definition's `advice/<profile>.md` files and should not contain authority that the runtime can enforce mechanically.
- Committed S5 artifacts belong under `vsm/`.
- Regulator registry records belong beside the code they describe (`packages/regulator/registry/`); `regulator check` and the generated `REGULATORS.md` run under `pnpm check`.
- Ephemeral run evidence/traces must not become a competing project source of truth.

## Pi integration rules

- Use Pi's TypeScript extension API and lifecycle events directly where possible.
- Prefer typed event narrowing (for example `isToolCallEventType`) over stringly-typed inspection.
- Use registered tools with runtime schemas for structured model-to-runtime communication. Every tool declares its effect (filesystem, execution, network, side effects).
- Use tool-call interception or active-tool restrictions for enforcement; do not rely only on instruction text.
- Pin the Pi version. Treat an upgrade as a change with evidence: the course's feature matrix is the checklist, and both CI Node versions must pass.
- When a finding affects progression, route it through the orchestrator's recovery lattice rather than inventing a parallel loop.

## Testing and evidence

Every implementation task should finish with exact evidence.

At minimum:

- run the relevant typecheck;
- run focused tests for changed behavior;
- run the broader project check/test command when practical;
- report the exact commands and whether they passed.

Do not claim a check passed without command output or equivalent host-owned evidence.

For extension work, test registration and handlers independently where possible using Pi's documented extension testing patterns and Node's built-in test runner. Test without a live model wherever the behavior is mechanical; live-model runs are for drills and evals.

## Change discipline

- Prefer small, reviewable diffs.
- Do not expand issue scope merely because an adjacent improvement is attractive.
- If an implementation reveals an architectural conflict, record it explicitly rather than silently changing the architecture to fit the code.
- If a requested change would violate an explicit invariant, stop and surface the conflict or create the appropriate typed proposal.
- Preserve provenance: who/what emitted a finding, what source revision/evidence it refers to, and what authority acted on it.

## Tracking work

Work is tracked in four places — a design note under `docs/research/`, a row in `docs/DEBT.md`, a row in the roadmap's threads table, a GitHub issue in a roadmap milestone — and `ROADMAP.md` § "How this page is kept" is the procedure. Follow it; do not track work anywhere else (a chat, a TODO in code, a new list file). In particular:

- A design or decision reached in conversation is written into `docs/research/2026-09-25-open-questions.md` (or its own note) before it is acted on.
- A note that names a next step gets a row in `ROADMAP.md`'s threads table in the same change.
- Re-check a work list against `main` before filing an issue from it.
- The `Next:` line under "Current goal" is a summary; the roadmap is the order.

## Academic research tracking

The first academic paper is tracked separately from implementation: [Regulating the Regulator — Paper 1](docs/research/2026-10-18-paper-regulating-the-regulator.md), with research issues [#103–#107](https://github.com/MetaCoding-io/regulator/issues/103) and engineering handoff [#108](https://github.com/MetaCoding-io/regulator/issues/108). Research issues use `research` and `paper_regulating_the_regulator` labels; the handoff is a `proposal` until its design decisions are recorded.

- Research can produce theoretical definitions, literature analysis, protocols, and candidate manuscript prose without changing the product or certifying a mechanism.
- Development proceeds from the existing Reflector and accept-path design notes using the normal decision → roadmap issue → PR sequence. The paper track does **not** override the accept-path decisions (taken 2026-10-19: advice as a seeded file set and `advice accept | reject | promote`; slices 1 and 2 landed as #110 and #138), the live-eval baseline (#46, committed 2026-11-08), or any existing S5/host boundary. slice 3, the probe arm and the probe rule, landed as #200 (2026-11-15); #108's remaining scope is slices 4 and 5, beginning with the reflector package.
- Never call the proposed Reflector a shipped feature or call an experiment conclusive before its evidence exists. Keep research interpretations and product test results distinct.
- A paper milestone does not pay a `DEBT.md` row, and research prose does not replace code-level evidence; update registry cards, limitations and debt only when actual mechanism changes warrant it.
- The public repo may link to the separate private course but must not copy nonpublic course content into a paper artifact.

## Before finishing an issue

Confirm:

1. The implementation satisfies the issue acceptance criteria.
2. No new prompt-only enforcement was introduced where a typed/mechanical mechanism was reasonable.
3. The orchestrator remains the only execution authority; regulators do not schedule.
4. S5 mutation boundaries remain explicit.
5. Tests/typechecks were run and results are reported.
6. Every new registry limitation that names a later lesson, a milestone or "not yet" has a row in `docs/DEBT.md`; a change that pays a row strikes it.
7. The tracking is current: the roadmap's milestone and threads tables, `docs/DEBT.md` and the design note say what this change did (`ROADMAP.md`, "How this page is kept").
8. The final response lists files changed and exact verification commands.
