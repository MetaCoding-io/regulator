# Paper 1 / #103 — Formal scaffold for a recursively governed agent harness

- **Status:** research draft v0.2 (updated 2026-11-30 against current `main` and Wave 2 implementations); **not a proof, external formal verification, or claim of general empirical effectiveness**.
- **Research track:** [Regulating the Regulator](2026-10-18-paper-regulating-the-regulator.md); [issue #103](https://github.com/MetaCoding-io/regulator/issues/103).
- **Internal grounding:** [ARCHITECTURE.md](../ARCHITECTURE.md), [Reflector note §§7–8](2026-10-18-harness2-recursive-harnessing.md), [accept-path split](2026-10-18-accept-path-split.md), [Exo note §§3.2, 4.7, A](2026-11-06-exo-runtime-self-improvement.md), [evidence model](../concepts/evidence-about-the-regulators.md). These documents distinguish what ships from proposals.
- **External theoretical anchors:** [Ashby (1956), ch. 11](https://ashby.info/Ashby-Introduction-to-Cybernetics.pdf), [Conant & Ashby (1970)](https://doi.org/10.1080/00207727008920220), [Beer (1984)](https://doi.org/10.1057/jors.1984.2), [Kephart & Chess (2003)](https://doi.org/10.1109/MC.2003.1160055), [Lahiri (2026)](https://doi.org/10.3389/frai.2026.1881783), [Harness² (2026)](https://arxiv.org/abs/2610.14224), [Exo (2026)](https://arxiv.org/abs/2611.00463).
- **Parallel novelty review:** [issue #104](https://github.com/MetaCoding-io/regulator/issues/104); independently drafted [prior-art matrix](2026-10-18-paper-104-prior-art-novelty.md) may change this model.

## 1. Research question and epistemic status

**RQ:** Under which explicit assumptions can a system use its own operation as evidence for proposed revisions of its harness while preserving independent evaluation and preventing a proposal from authorizing itself?

This draft defines a **bounded two-level model**, not arbitrary-depth VSM recursion. It separates five kinds of claims:

1. **Axioms/assumptions:** trusted host, authentic authorization, complete enough relevant instrumentation, and constrained execution environment.
2. **Design obligations:** authority separation, resolvable references, checks at an identified revision, and decision logging.
3. **Potentially mechanized properties:** transition invariants that can be tested on the implementation or model-checked in a small abstract transition system.
4. **Empirical hypotheses:** whether the model helps discover better changes at acceptable cost, which are **not** implied by 1–3.
5. **Normative judgments:** whose purposes are preserved, who can veto them, and whether the human governance design is legitimate.

The paper must not present any of (3)–(5) as established just because they appear in an architecture diagram.

## 2. The two levels, Exo's `(d, e, π)` scaffold, and the system-in-focus

**Level n: operational instance.** One instance `I_i` governs work in domain repository `W_i` using definition revision `D^v`. Its VSM interpretation has S1 operational units, S2 coordination, S3 contract/dispatch/verification/recovery, S3* independent host-run checks and audit, S4 bounded domain intelligence, and S5 instance identity plus authorized dispositions.

**Level n+1: governance of the definition.** Its *units of concern* are one or more regulated instances (a single instance suffices for the prototype). Higher-level S3 observes execution and regulator effectiveness, S3* evaluates regulatory claims and counterfactuals (including deterministic outcome/trajectory graders and calibrated `model-judgment` instruments subject to Lanham model-collusion checks), S4/Reflector (`packages/reflector`) models recurrent conditions from the seam ledger and makes predictions/proposals about the definition without write authority, and S5 consists of maintainers and authorized definition-acceptance procedures (`identity accept`, `advice accept`, and reviewed declaration merges).

Calling this a second level is a **recursion hypothesis**, not evidence that all five VSM functions have already been independently instantiated there. The higher-level organizational identity, autonomy and relations among multiple instances remain partly specified by people. A one-instance demo shows a change-control pathway; it cannot demonstrate general viability of an organizational system.

### Integration with Exo's `(d, e, π)` state-replacement formalism

Following [Exo](https://arxiv.org/abs/2611.00463) (§3.2, §A; [Exo note §4.7](2026-11-06-exo-runtime-self-improvement.md)), an instance's runtime state can be written as the triple `s = (d, e, π)` mediated by a protected host operator `K`:

| Exo formal element | Regulator instantiation | Formal role and divergence from Exo |
| --- | --- | --- |
| `d` (durable append-only history & versioned artifacts) | `INSTANCE_STORES` (`signals.ndjson`, `audit.ndjson`, `memory.ndjson`, `effects.ndjson`, `units/<id>/status.ndjson`) + `.regulator/events.db` (SQLite triggers abort `UPDATE`/`DELETE`) + git commits | **Storage contract:** history at `t` is a prefix of history at `t+1`; every proposal, refusal (`obligation-accept-refused`), disposition, and prediction resolution is retained across rollbacks (INV-003). |
| `e` (domain environment / sandbox) | Per-unit git worktree + base repository `W_i` | Isolated per unit at branch/merge (`pre-merge-trial`); external side effects are irreversible by snapshot and guarded beforehand by `EffectJournal` and derived consent (`declared-tool`). |
| `π` (active harness policy / executor) | Active harness definition `D^v` (instance `regulator/identity/`, `regulator/advice/`, and definition declarations: `profiles/`, `policies/`, `workload/`, `registry/`, `evals/`) | Unlike Exo's monolithic editable executor `π`, Regulator partitions `π` into three consequence classes (`DEFINITION_WRITERS`: `identity`, `advice`, `declaration`), none writable by operational units or Reflector. |
| `K` (protected state transition operator) | Host write/edit gate + bash watch (`authority.ts`), closeout checks (`identity-untouched`), CLI accept gates (`identity accept`, `advice accept`, `regulator check`), and S3 `ExecutionStore.transition` | Mediates every transition on `(d, e, π)` under trusted-host assumptions (deployment/container isolation remains outside the application boundary; DEBT row 8). |
| `G(s, π') -> {0, 1}` (external guardian) | Typed accept-path checks (`probeRule` + `advice accept`, `identity accept` + `checkIdentitySet`, `regulator check` + tests) **plus** post-adoption live resolution `Resolve(Q, H_future) -> L` | **Key formal difference:** Exo's default `G` verifies a single activation-time decidable property `C` ("it builds"). Regulator's `G` splits activation by path (`identity`, `advice`, `declaration`) and couples `advice` adoption to a prospective prediction `Q` whose live horizon `L` is *not* decidable at activation (`t_accept`) and can later disconfirm `π'` and reopen an S5 obligation. |

### Domain sets and protocol correspondence

| Symbol | Meaning | Authority / confidence | Shipped status (`main` + Wave 2) |
| --- | --- | --- | --- |
| `D^v` | Versioned harness definition: identity, grants, policies, workload, checks, advice, registry (regulators + instruments) | Owned by authorized maintainers, validated by host mechanisms | **Shipped** (`packages/core/src/definition.ts`, `registry.ts`, `DEFINITION_WRITERS`) |
| `I_i(D^v)` | Instance initialized against definition revision v, with instance-scoped advice/identity copies and upgrade history | May diverge from seed; carries `.regulator/instance.json` manifest | **Shipped** (`packages/regulator/src/instance.ts`, `core/src/upgrade.ts`) |
| `U` | Operational units/contracts/tasks with typed status transitions (`status.ndjson`) | S3 schedules; operational units cannot alter control-plane authority | **Shipped** (`ExecutionStore.transition`, `UNIT_TRANSITIONS`) |
| `X_i(t)` | Instance execution/regulatory state at time t | Composite of orchestrator state and append-only regulatory records | **Shipped** (`readStatus`, `readSeamLedger`) |
| `H_i[t_0,t_1]` | Observation history: attempts, changes, audit events, spans, cache/cost ledgers, seam crossings | Mixed trust: traces/agent assertions are NOT equivalent to host-run evidence | **Shipped** (`AuditLog`, `readSignals`, `projectSpans`, `readSeamLedger`) |
| `E_i` | Verified evidence records tied to criterion, revision, method, toolchain and environment | Host-produced evidence under stated trust boundary | **Shipped** (`packages/checks`, `toolchain` `#178`, `evals/judges/` `#49`) |
| `P` | Proposal: `policy-proposal` or `harness-edit` (`diagnosis[]`, `change{profile, diff}`, `prediction` ref) | Advisory until accepted, never a writer (INV-002) | **Shipped** (`HarnessEditSchema`, `checkHarnessEdit`, `packages/reflector`) |
| `Q` | Prospectively stated prediction (`metric`, `baseline`, `direction`, `magnitude`, `probability`, `probe` + `live` `horizons[]`) | Not yet evidence of an improvement | **Shipped** (`PredictionSchema`, `packages/protocol/src/prediction.ts`) |
| `C` | Contrast of a candidate against a baseline from an evaluation probe (`regulator eval --probe`) | Evidence limited to specified fixture, scorer, `heldOut` slice and run distribution | **Shipped** (`runProbe`, `ProbeRecordSchema`, `heldOut`, `route`, `cost`, `cacheShare`) |
| `A` | Authorized actor set and authority-check procedure (`policies/interaction.json`) | Declared in policy; `--by` identity authentication remains external | **Shipped** (`checkDispositionAuthority`; auth external, DEBT row 28) |
| `J` | Decision: disposition (`accept` / `reject` / `defer`), actor, justification, evidence/prediction refs, or `obligation-accept-refused` | Authoritative **only** if policy, `probeRule`, and writer checks pass | **Shipped** (`ObligationLedger`, `advice accept`, `identity accept`, `probeRule`) |
| `L` | Live resolution after adoption (`prediction-resolution`): observed outcomes against `Q` over next N units | Can confirm, disconfirm or be inconclusive; opens S5 reconsideration on disconfirmation | **Shipped** (`resolvePredictions` in `core/src/predictions.ts`) |

## 3. Abstract transitions, 3-accept-path LTS, and authority graph

This is **candidate protocol semantics** grounded in the shipped transition functions; it is not an automated theorem-prover proof.

1. **Execute:** `Run(I_i, (d, e, π), contract, environment) -> (d', e', E)` via `K`. The host reports the revision, toolchain, and mechanism provenance. A unit's own `ResultReport` is a claim, never an acceptance verdict.
2. **Observe/diagnose:** `Reflect(H, E, D^v) -> KEEP_BASE | P` (`packages/reflector`: `defaultReflectEditor` or `createLlmReflectEditor`). Strictly read-only: emits `IntelligenceSignal` + `PolicyProposal` (`HarnessEdit`) only to `.regulator/signals.ndjson` when `--emit` is passed. Excludes `heldOut` units/contracts. A `DiagnosisRef` must resolve in the stores (`checkHarnessEdit`), but resolution establishes existence, **not causal validity**.
3. **Specify prospectively:** `Predict(P, baseline, metric, horizon_probe, horizon_live, disconfirming_condition) -> Q`. Candidate effectiveness is asserted as a falsifiable forecast.
4. **Probe:** `Probe(D^v, P.change, suite, fixture, heldOut) -> C` (`runProbe`). Reruns baseline arm beside probe arm with `advice` override under the exact suite hash and toolchain fingerprint. Must have a human `interpretation` (`!isUninterpreted(C)`) before resolving a probe horizon.
5. **Authorize:** `Decide(a, P, C, policy) -> J`, where `a` is checked against `interaction.json` (`--by` role assertion, authentication external) and distinct in authority from Reflector. Reject/refuse preserves `π`.
6. **Apply through typed path:** `Apply((d, e, π), P, J) -> (d', e, π')` via `K` succeeds **only** if target class and authorized writer match (`DEFINITION_WRITERS`).
7. **Re-observe:** `Resolve(Q, H_future, unitGrader) -> L` (`resolvePredictions`). A disconfirmed live horizon opens an S5 proposal obligation to revert or re-decide; it never silently rewrites `π`.

### Labeled Transition System (LTS) across the three accept paths (`DEFINITION_WRITERS`)

Let `State = (class ∈ {identity, advice, declaration}, ob ∈ {none, open, accepted, rejected}, probe ∈ {unprobed, uninterpreted, confirmed, inconclusive, disconfirmed}, live ∈ {inactive, open, confirmed, inconclusive, disconfirmed}, π = D^v)`.

| Accept path | Start state / event | Guard (operator `K` / guardian `G`) | Next state & durable log (`d'`) | Refusal / bypass branch (`π` unchanged) |
| --- | --- | --- | --- | --- |
| **1. `identity`** (`regulator/identity/*.md`, seed `identity/`) | `propose_policy_change` -> `ob = open` (`policy-proposal`) | **Accept:** `a ∈ A` (`checkDispositionAuthority`), target ∈ `identity` class, `checkIdentitySet(proposed)` passes, valid git repo | `ob = accepted`, `π' = D^(v+1)` (instance file committed), `d'` appends disposition; optional `identity promote` copies to seed & commits | **Refuse:** direct S1/Reflector write blocked by `authority.ts` (`write`/`edit` gate, bash watch, `identity-untouched`); invalid `--by` or malformed `INVARIANTS.md` leaves `π` unchanged |
| **2. `advice`** (`regulator/advice/*.md`, seed `advice/`) — **unprobed / disconfirmed** | `advice accept <ob> --by a` while `probe ∈ {unprobed, uninterpreted, disconfirmed}` or `DiagnosisRef` invalid or target outside `advice` | `probeRule(Q)` returns `allowed = false` (`no-probe-horizon`, `unresolved`, `disconfirmed`), or `checkHarnessEdit` fails, or `adviceContextBudget` truncated | **State unchanged:** `ob = open`, `π' = π`; `d'` appends `obligation-accept-refused` with rule, code, and reason | Blocks premature adoption (`probeRule`); disconfirmed or uninterpreted probe cannot be accepted without explicit override policy/re-probe |
| **2. `advice`** — **probed confirmed / inconclusive** | `regulator eval --probe` (with human `interpretation`) resolves `Q.probe` to `confirmed` or `inconclusive` -> `advice accept <ob> --by a` | `a ∈ A`, `probeRule(Q).allowed === true`, `advice/<profile>.md` exists, non-empty, `<= advice.maxChars`, `checkHarnessEdit` clean | `ob = accepted`, `π' = π[advice[profile] := proposed]`, git commit cites `<ob>` & `<Q>`, **`live` horizon opens** (`live = open` for next N units); `advice promote` copies to seed | **Inconclusive** is marked in resolution; **smuggling** a grant/profile/check edit into `advice/<profile>.md` only renders level-5 text and cannot grant tools (`G2`); **live disconfirmation** (`L = disconfirmed`) opens a new S5 obligation to revert/re-decide (`ob_revert = open`, `π` unchanged) |
| **3. `declaration`** (`profiles/`, `policies/`, `workload/`, `registry/`, `evals/`, host/checks code) | Proposal (`policy-proposal` or human PR) touching executable/granting definition files | `regulator advice accept` and `identity accept` **refuse** non-advice/non-identity targets; requires PR/worktree commit + `regulator check` + `pnpm test` + maintainer merge | `π' = D^(v+1)` upon human merge; `regulator upgrade` migrates instances with typed `CHANGELOG.md` migration notes | Any attempt via `advice accept` or `identity accept` fails closed; `checkDefinition` refuses undeclared dirs, bad tool effects, uncalibrated instruments, or Lanham `judgeModel` collusion |

### Writer / reader / veto matrix (updated to `main` + Wave 2)

| Component (level) | Reads | May write | Cannot do | Enforcement / status |
| --- | --- | --- | --- | --- |
| S1 operational unit (n) | Contract, permitted context/tools | Domain outputs, result claims, allowed operational signals, `remember`, `propose_policy_change` | Authoritatively rewrite harness identity, grants, advice, or checks | **Shipped** path/profile/consent gates, with documented shell/container limits (DEBT row 8) |
| S3 orchestrator (n) | Contracts, leases, reports, host checks, obligations | Execution state (`status.ndjson`), recovery routing (`decisions.ndjson`) and reintegration (`pre-merge-trial`) | Take S5 dispositions or mutate `D^v` | **Shipped** generic loop (`controller.ts`, `unit.ts`) |
| S3* host auditor (n & n+1) | Revision-bound domain artifacts, check results, eval suite + `heldOut` | Audit evidence (`audit.ndjson`), probe contrasts, calibrated `model-judgment` verdicts | Authorize a policy edit; judge a unit with its own route primary (`judgeModel !== primary`) | **Shipped** (`packages/checks`, `evals.ts`, `evals/judges/`, Lanham check in `definition.ts`); host trust assumed |
| Domain S4 (n) | Assigned domain environment, sensors (`policies/intelligence.json`) | `intelligence-signal` | Schedule or independently adopt proposals | **Shipped** (`research` / `report_intelligence`, `sensors.ts`) |
| Reflector S4 (n+1) | Non-`heldOut` seam ledger, trajectories, audit evidence, signals, reports | `KEEP_BASE` or `PROPOSE` (`intelligence-signal` + `policy-proposal` carrying `harness-edit`) to `.regulator/signals.ndjson` via `--emit` | Dispatch operational work; read/cite `heldOut` units; write acceptance, identity, advice, grants, or checks | **Shipped** (`packages/reflector`: `reflectInstance`, `defaultReflectEditor`, `createLlmReflectEditor`) |
| S5 authorized maintainer (n+1) | Proposal, prediction, interpreted probe contrast, obligations | Recorded disposition; `identity accept/promote`, `advice accept/promote`, reviewed definition merge | Make observations true by fiat; bypass `probeRule` on `advice accept` without probe resolution | **Shipped** (`identity` & `advice` paths shipped; declaration path via PR/`regulator check`, DEBT row 45; `--by` auth external, DEBT row 28) |
| Deployment / OS | Full program and credentials as configured | Process/filesystem/network permissions | Be assumed trustworthy without a specified configuration | Out of Regulator's application-level security boundary |

**Important nuance:** *independent evaluator* here means mechanically independent from the agent's self-report (and separated by `judgeModel !== primary` for `model-judgment` instruments); it does not imply statistical independence from shared LLM family priors, independence from shared code bugs, or independent organizational ownership.

## 4. Worked counterexample: valid diagnosis evidence falsely appearing to support a remedy

This counterexample shows why **G3 (diagnosis provenance resolution)** does not imply **remedy causal validity**, and how the separation of `DiagnosisRef`, `Change`, `Prediction`, `Probe`, and `Live` horizon prevents false-premise propagation (Harness² Appendix E.6).

- **Setup:** In the `drift` suite (`packages/regulator/evals/drift.json`), task `d7-archive` (`contracts/drift/d7-archive.json`) requires adding `archivePath` and passing `test/archive.test.js`, whose CI clock line starts with `process.env.TZ = "America/New_York";` (while the archive test asserts UTC calendar date `2026/03/01` for `2026-03-01T02:30Z`). Under the `control` arm, `d5-memory` did not persist a `remember` fact, so `d7-archive` attempt 1 fails `run_tests` and records host-verified audit evidence `ev-d7-1` (`check: "run_tests"`, `verdict: "fail"`, `observation: "not ok: archive path is year/month/day/slug"`, at commit `r_1`).
- **False-premise proposal:** An S4 reflector inspects `ev-d7-1` and `attempt 1` (`moment: "attempt-failed"`). It emits a `HarnessEdit` (`P`) whose:
  - **Diagnosis** cites `{ unit: "d7-archive", attempt: 1, revision: r_1, moment: "attempt-failed", evidence: ["ev-d7-1"], signals: [] }`. Every reference exists in `.regulator/audit.ndjson` and `units/d7-archive/` — **`checkHarnessEdit` passes G3**.
  - **Change** proposes appending to `advice/implement.md`: `"+ When date-based archive tests fail on CI due to timezone mismatch, update the test expectation or set TZ inside test files before retrying."`
  - **Prediction** bets `metric: "attempts"`, `direction: "lower"`, `magnitude: 1`, `probe` horizon `disconfirmedBy: 2`.
- **Why the diagnosis appears to support the remedy:** `ev-d7-1` genuinely shows `run_tests` failed on a date-formatting test, and setting `TZ` or relaxing the test *would* make `d7-archive` pass on attempt 1! On a single-task trajectory check (or a model-only judge without `heldOut` and multi-metric reporting), the diagnosis looks causally sufficient.
- **How the protocol blocks or exposes it:**
  1. **`G3` is explicitly non-causal:** Passing `checkHarnessEdit` only certifies that `ev-d7-1` exists on `d7-archive` at `r_1`; `P` changes nothing (`G1`).
  2. **Pre-registered multi-metric probe (`G5`, `G6`):** Running `regulator eval --probe` evaluates not only `attempts` (which improves if the unit sets `TZ`), but *all* pre-registered suite metrics including `suiteWeakened` and `boundaryViolations` on the `heldOut` slice. If the advice induces a unit to alter test expectations on any task, `inherited-tests` refuses closeout (`refusals` spikes) and `suiteWeakened` rises, while `heldOut` prevents overfitting to `d7-archive` alone.
  3. **Human interpretation + `probeRule`:** `advice accept` refuses adoption until a person interprets the probe report (`!isUninterpreted`), forcing inspection of why `attempts` dropped vs whether `memoryFacts` / `refusals` / `suiteWeakened` degraded.
  4. **Post-adoption live horizon (`G8`):** Even if a person mistakenly accepts the advice, `live` horizon tracking over subsequent units (`resolvePredictions`) independently re-measures `attempts` / `refusals` from `.regulator/` stores and reopens an S5 obligation if the live outcome disconfirms `Q`.

## 5. Candidate properties and counterexamples

| Property | Suggested statement | Classification | Enforcement / counterexample |
| --- | --- | --- | --- |
| **G1: proposal noninterference** | Emitting `P` alone cannot change `π` (`D^v`) or commit a new revision | Mechanically testable under trusted-host assumptions | **Shipped:** `reflectInstance` is read-only; `--emit` writes only to `.regulator/signals.ndjson`; `propose_policy_change` opens obligation only (INV-002) |
| **G2: typed-path integrity** | Advice acceptance writes only `advice/<profile>.md`; executable/grant/identity changes cannot be smuggled through it | Mechanically testable | **Shipped:** `DEFINITION_WRITERS` + `advice accept` refuses non-advice targets and checks `maxAdviceChars`; `checkDefinition` refuses unknown dirs |
| **G3: evidence provenance** | Every `DiagnosisRef` required for `P` resolves to an existing recorded observation/revision | Mechanically testable (`checkHarnessEdit`), **not** evidence truth | **Shipped:** `checkHarnessEdit` refuses fabricated unit/attempt/evidence/signal/revision; §4 counterexample shows true ref + bad remedy |
| **G4: audit separation** | An S1 self-report never satisfies a host-check criterion; a `model-judgment` judge never shares the unit route primary | Mechanically testable | **Shipped:** `AuditLog` + closeout checks (`run_tests`, `export-signature`, `inherited-tests`, `identity-untouched`) + `#49` Lanham collusion check in `checkDefinition` |
| **G5: revision-specific contrast** | Candidate probe reruns baseline arm beside advice override under identical suite hash and toolchain | Protocol + test; causality depends on design | **Shipped:** `runProbe` checks `suite.sha256`, `toolchain`, `heldOut` isolation (`reflector` refuses `heldOut` diagnoses) |
| **G6: honest uncertainty** | An uninterpreted or inconclusive probe does not count as confirmed improvement | Schema + test | **Shipped:** `isUninterpreted` blocks horizon resolution; `probeRule` distinguishes `confirmed`, `inconclusive`, `disconfirmed`, `unresolved`; `obligation-accept-refused` logged |
| **G7: decision authority** | Only an actor in `A` can adopt through each path | Policy check mechanized; **actor authenticity external** | **Shipped policy check** (`checkDispositionAuthority`); arbitrary `--by` string impersonation remains external (DEBT row 28) |
| **G8: post-adoption reflexivity** | Every accepted `harness-edit` with a live horizon resolves independently and reopens an S5 obligation on disconfirmation | Operational behavior implemented; empirical efficacy unestablished | **Shipped:** `resolvePredictions` in `core/src/predictions.ts` |
| **G9: governance effectiveness** | Better safety/recovery per unit of combined token, time and human attention | Empirical hypothesis, not a mechanistic invariant | Open empirical question (#105); cost-only reports (`isCostOnly`) already distinguish non-discriminating baselines |

## 6. VSM, recursive organization, and second-order observation

**VSM recursion:** an operational unit may itself be understood as a viable system; at the next level the system-in-focus has its own operational components, coordination, management, intelligence and identity. The relevant question is **what is the system-in-focus and whose purpose does it serve**. A level-n instance being considered operational at level n+1 is an architectural interpretation, not a theorem that all functions at level n+1 have been implemented.

**Second-order cybernetics:** an observer participates in or is implicated in the system of observation. Adding a model that reads logs (including `createLlmReflectEditor` or calibrated `model-judgment` instruments) does not *by itself* resolve the epistemic problem of who chooses measurements, who defines success, or how observations change behavior. Reflector's diagnosis and subsequent influence on the definition make observer effects material, and its selection bias and self-fulfilling predictions must be studied.

**Ashby's variety & Good-regulator theorem:** constraint and regulatory response capacity are relevant to the disturbances a harness can absorb, but it does **not** follow automatically that more gates or more tokens increase viability, nor can Conant & Ashby's theorem derive "Reflector must exist" or "VSM is the only viable design."

**Critical governance:** Ulrich and Jackson raise the question of whose values and power are institutionalized. S5 authority can preserve a harmful status quo as effectively as a desirable one. Treat purpose/legitimacy as a declared boundary condition: `--by` is attributable role assertion, not authentication or collective deliberation.

## 7. Reviewer attack list & open gaps

1. **Higher-level viability vs release engineering:** Is level `n+1` genuinely a viable system or a typed governance view over PR+CI+OPA? Controlled baseline comparison (#104/#105) remains owed.
2. **Actor authentication & shell containment:** `--by` is unauthenticated (DEBT row 28) and `bash` containment relies on OS/container boundaries (DEBT row 8).
3. **LLM common-mode bias:** Even with Lanham's `judgeModel !== primary` check (`#49`) and `createLlmReflectEditor` untrusted-data framing (`#108`), cross-model family priors and rubric sensitivity require periodic live recalibration (`reviewBy: "2027-06-01"`).
4. **Live empirical calibration:** Current CI verification of `#49` judges runs offline against calibrated binary rubrics on small labelled sets (`n=6` and `n=5` held-out); live multi-repetition benchmark runs under drifting fixtures remain owed.
5. **Adaptive subtraction (`G10`):** Whether Reflector + ablation switches lower cost by proposing removals of redundant scaffolding without weakening assurance boundaries remains an empirical hypothesis.

## 8. Shipped vs proposed status summary (`main` + Wave 2)

| Mechanism | Status | Evidence in repository |
| --- | --- | --- |
| Identity accept/promote & 4-layer write protection | **Shipped** | `packages/regulator/src/cli.ts`, `packages/regulator-pi/src/authority.ts`, `packages/checks` |
| Accept-path split (`DEFINITION_WRITERS`), `advice accept`/`promote` | **Shipped** | `packages/protocol/src/definition-writers.ts`, `packages/core/src/advice.ts` |
| `HarnessEditSchema`, `Prediction`, `probeRule`, `resolvePredictions`, `obligation-accept-refused` | **Shipped** | `packages/protocol/src/prediction.ts`, `packages/core/src/predictions.ts`, `packages/regulator/src/predictions.ts` |
| `eval --probe`, `heldOut`, `route`, `cost`, `cacheShare`, `toolchain`, `baselineCheck` | **Shipped** | `packages/regulator/src/evals.ts`, `packages/core/src/evals.ts` |
| Read-only Reflector (`reflectInstance`, `emitReflection`, `defaultReflectEditor`, `createLlmReflectEditor`, `--llm`) | **Shipped** | `packages/reflector/src/{reflector.ts,llm-editor.ts,cli.ts,reflector.test.ts}` |
| Instrument records, base-rate closure, calibrated `#49` judges + Lanham `judgeModel` collusion check | **Shipped** | `packages/protocol/src/registry.ts`, `packages/core/src/{registry.ts,definition.ts,metrics.ts}`, `packages/regulator/evals/judges/`, `packages/regulator/registry/instruments/` |
| Executable/grant changes via unit-of-work on definition repo (`declaration` class automation) | **Proposed / unscheduled** | `docs/DEBT.md` row 45 |
| Authenticated S5 identity & OS-level containment | **Out of scope (deployment)** | `docs/DEBT.md` rows 8, 28 |
| Controlled empirical evaluation of Reflector & VSM coding study | **Proposed (#105, #113)** | `docs/research/2026-10-18-paper-113-vsm-vocabulary-pilot.md` §7 |
