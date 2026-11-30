# Paper 1 / #113 — Pilot: VSM as a portable diagnostic vocabulary for agent harnesses

- **Status:** second-pass rubric audit (updated 2026-11-30 against current Regulator `main` + Wave 2); documentation/source-grounded exploratory coding across five cases. **Human multi-rater practitioner evaluation (§7) remains a proposed study protocol only — NO human raters have been recruited, NO IRB/ethics review has been run, and NO inter-rater reliability score is claimed.**
- **Research question:** can the VSM vocabulary describe differently structured agent systems while making the distinction between work, coordination, management, independent audit, future-oriented intelligence and organizational authority more **inspectable** than terms such as “supervisor,” “reviewer,” or “agent”?
- **Cases (5):** (a) `regulator` (`software-development` + `portfolio` workloads, current `main` + Wave 2); (b) OpenCode coding-agent session (official V1 documentation as accessed 2026-10-18); (c) CrewAI hierarchical `Crew` inside an optional `Flow` (official v1.15.28 docs); (d) `scratch_agents` (Hur & Song 2026, ch. 4–9, full book source); (e) Lanham L1–L3 loop layers, §7.3.3 grounding guardrail, and ch. 10 cognitive agent (Lanham 2026, full book source).
- **Research context:** [formal model #103](2026-10-18-paper-103-formal-governance-model.md), [prior-art review #104](2026-10-18-paper-104-prior-art-novelty.md), [issue #113](https://github.com/MetaCoding-io/regulator/issues/113), [paper program](2026-10-18-paper-regulating-the-regulator.md).
- **Methodological warning:** Regulator was built with VSM, so it is a **positive control**, not independent proof that VSM is generally useful. Both first and second passes were conducted by project-side analysts familiar with Regulator; confirmation bias remains an active threat until §7's independent study runs. For OpenCode and CrewAI (documentation-only snapshots), “not evidenced in the selected reference configuration” never means “unsupported by the framework.”

## 1. Unit of analysis and second-pass rubric

**System-in-focus:** a configured agent application doing a bounded project/workload under one operator. For Regulator, one initialized instance (`software-development` or `portfolio`); for OpenCode, one human-initiated V1 coding session; for CrewAI, one hierarchical research/report-writing Crew optionally inside a Flow; for `scratch_agents`, ch. 9 multi-agent workflows + ch. 10 evaluation; for Lanham, ch. 7/9/10 loop & guardrail listings.

We code **functions and authority relations, not agent labels**. Second-pass refinement adds an explicit **boundary-ambiguity check**: whenever a component spans two VSM functions (e.g., command runners, derived-consent tools, `model-judgment` instruments, or `LoopWorkflow` stop conditions), the coder records the ambiguity rather than forcing a single clean letter.

### Criteria

| Code | Question and positive evidence requirement | Common false positive |
| --- | --- | --- |
| **S1 operations** | What produces the workload's domain output? Tasks/units, allowed effects, owned outputs | “Specialized” label without an operational output |
| **S2 coordination** | Which mechanism constrains/coordinates simultaneous operations, shared resources or commitments? | Calling any “manager” S2 merely because it delegates |
| **S3 management** | What assigns work/budget, checks operational completion and intervenes when execution fails? | Treating prompting about planning as an enforced control loop |
| **S3* audit** | What checks externally observable outcomes or boundary conditions **independently of the agent's claim** at a defined revision/run (with separate model/authority where LLM-judged)? | An LLM checking its **own** answer or running on the unit's own primary model (`judgeModel === primary`) |
| **S4 intelligence** | Who collects/assesses the **environment and future** to inform strategic adjustment, and through what channel? | Any browser/search/research tool regardless of consumer or future model |
| **S5 identity/policy** | What establishes persistent purpose/constraint priorities and who can authorize changes to them? | An agent role's `goal`/`backstory`; a manager delegating tasks; prompt advice alone |
| **Recursion/meta-governance** | Is the **control system itself** observed, evaluated and amendable through an explicitly authorized feedback loop? | A subagent hierarchy, cyclic graph, or trace viewer alone |

### Evidence codes

- **I** — explicitly implemented in Regulator's checked `main` + Wave 2 codebase (with named files/tests).
- **D** — documented built-in/feature present in the selected comparator configuration (or book source), without independent runtime verification for OpenCode/CrewAI.
- **C** — configurable capability supported by primary documentation but not evidenced as active in the chosen configuration.
- **H** — performed by an external human/deployment process, not enforced by the harness.
- **N** — not evidenced in the chosen case by the inspected sources (not a claim of framework impossibility).
- **M** — mixed or conditional: part of the function exists, stronger interpretation depends on assumptions or shows boundary ambiguity.

## 2. Updated Regulator snapshot (`main` + Wave 2, 2026-11-30)

Since the 2026-10-18 snapshot (`0.1.3`), the following mechanisms have landed on `main` / Wave 2:

- **Typed accept-path split (`#110`):** `DEFINITION_WRITERS` (`packages/protocol/src/definition-writers.ts`), `advice/<profile>.md` seed & instance files, `advice accept` / `advice promote`, `advice.maxChars` budget warnings.
- **Predictions, probes, and live resolution (`#138`, `#200`, `#201`):** `HarnessEditSchema`, `PredictionSchema`, `prediction-resolution`, `probeRule`, `obligation-accept-refused`, `regulator eval --probe`, `heldOut` isolation, arm `route` override, `cacheShare` and `cost` metrics, `toolchain` fingerprinting (`#178`), `baselineCheck`.
- **Execution & coordination hardening (`#121`, `#122`, `#123`, `#162`, `#48`, `#26`):** `DeclaredToolSchema` with effect-derived consent (`place_trade` in `portfolio`), `CommandRunner` program units (`plan-rebalance`, `harvest-losses`), `IntelligencePolicySchema` scheduled/glob sensors, `ExecutionStore.transition` / `status.ndjson`, `pre-merge-trial` (`#48`), `memory.maxChars` (`#26`).
- **Instruments, `#49` judges, and Reflector (`#48`, `#49`, `#108`):** `InstrumentRecordSchema`, `closure-base-rate.json`, 10 deterministic planner-quality trajectory counts (`graders.ts`), 2 calibrated `model-judgment` instruments (`emergent-consequential.json`, `replan-attributable.json`, `judgeModel: "openai/gpt-5.4-mini"`) with Hur & Song calibration and Lanham `judgeModel !== primary` collusion enforcement (`definition.ts`), and `packages/reflector` (`reflectInstance`, `defaultReflectEditor`, `createLlmReflectEditor`, `--llm`, `--emit`).

What remains **unimplemented / external**: `--by` actor authentication (DEBT row 28), OS/container shell containment (DEBT row 8), automated unit-of-work workflow for `declaration` PRs (DEBT row 45), and empirical controlled validation (#105, §7 study).

## 3. Second-pass rubric audit across all 5 cases

| Function | (a) Regulator (`main` + Wave 2) | (b) OpenCode (V1 session) | (c) CrewAI (hierarchical Crew ± Flow) | (d) `scratch_agents` (Hur & Song ch. 4–9) | (e) Lanham (L1–L3, §7.3.3, ch. 10) |
| --- | --- | --- | --- | --- | --- |
| **S1** | **I** — typed units (`implement`, `research`, `manager`, `auditor`), `CommandRunner` programs, `DeclaredTool` effect bounds | **D** — Build agent performs edits/commands; subagents complete bounded tasks | **D** — researcher/writer task agents produce outputs via tools | **D** — role + tool set per agent (§9.3); `execute_python` & `bash_tool` carry undeclared arbitrary execution | **D** — L1 inner ReAct/tool loop (`§9.1`) executes task actions |
| **S2** | **I** — worktree leases, `pre-merge-trial`, anti-thrash, `EffectJournal`, derived consent on irreversible `DeclaredTool` | **M** — primary/subagent task permissions and session hierarchy; no default worktree lease/effect-journal | **D/M** — Crew process orders tasks and Flow routes state; parallel shared-resource fencing unverified | **N** — `ParallelWorkflow` merges concurrent events into shared `ExecutionContext` (§9.3.3) with no lease/isolation | **N/M** — shared globals/journals in §3.4.2/§7.3.3 without worktree or effect-journal fencing |
| **S3** | **I** — `driveUnit` contract -> dispatch -> verify -> recovery router -> close, `status.ndjson`, `BudgetMeter` | **M** — session loop orchestrates subagents and permission prompts; no independent S3 control-plane | **D** — hierarchical manager delegates/reviews; Flow routes intertask state | **M** — orchestrator delegates by description (§9.4–9.5); `max_steps` does not bound child steps | **M** — L2 task loop (`§9.2`) keeps goal/plan/state/budgets in code; L3 meta-loop puts an agent in control (`§9.3`) |
| **S3*** | **I** — host checks (`run_tests`, `export-signature`, `inherited-tests`, `identity-untouched`, `glossary-lint`) + calibrated `#49` judges with `judgeModel !== primary` check | **C/N** — plugin hooks permit external checks, but none configured by default | **M** — callable Python guards can check artifacts; string LLM guards share unit LLM (colluding) | **N/M** — `LoopWorkflow` `stop_condition` is Python code reading a reviewer LLM score on the same model/context (§9.3.4) | **N** — L2 `goal_satisfied` is self-assessed; §7.3.3 grounding guardrail shares unit model/context; ch. 10 gates on self-assigned `confidence_delta` |
| **S4** | **I/M** — demand `research` (`report_intelligence`), `policies/intelligence.json` sensors, plus `packages/reflector` (`n+1`); persistent predictive S4 model still partial | **M** — Scout/Explore inspect repo/environment, no persistent governance signal channel | **M** — research agent produces S1 task output unless routed to governance decision | **N** — no structured future/environment-to-governance channel | **N/M** — ch. 10 metacognitive scores are self-reports, not external environmental intelligence |
| **S5** | **I/H** — `identity/` protected by 4 layers; `identity accept`, `advice accept` (`DEFINITION_WRITERS`); `--by` authentication external (H) | **H/D** — human maintains `AGENTS.md` and permission config (`allow/ask/deny`); role prompts are not S5 | **H/C** — human authors Crew/Flow config; optional HITL feedback is not versioned harness policy authority | **H** — system instructions are mutable developer strings; no protected/versioned identity | **H/D** — ch. 8 recommends external policy registry + audit log, while listings keep rules in prompts (§8.8) |
| **Meta-recursion** | **I/M** — `eval --probe` (`heldOut`, `toolchain`), `checkRegistry` lifecycle/review dates, `packages/reflector` (`--llm`), `resolvePredictions` live reopening; `declaration` path remains PR-based (H) | **N/C** — hooks/events exist, no governance loop over permissions/rules evidenced | **N/C** — Flow-over-Crew is execution nesting, not governance over Crew rules | **N** — ch. 10 quality flywheel (§10.4.2) is an offline developer workflow | **N** — L3 meta-loop is execution recursion (agent dispatching agents), not governance over harness authority |

## 4. Ambiguous boundary cases surfaced by the second pass

A strict second-pass audit must report where VSM coding was **ambiguous** rather than forcing crisp labels:

1. **`CommandRunner` units (`plan-rebalance`, `harvest-losses`) — S1 or S3?** Mechanically they run as S1 units (`unitTypes` in `workload/portfolio.json`, worktree + closeout checks), yet they execute deterministic planning/calculation without an LLM. Coding them as **S1** follows the unit-of-analysis rule (they produce domain artifacts under a contract and cannot mutate the harness), even though a traditional developer might call a planner script "S3."
2. **`model-judgment` instruments (`emergent-consequential`, `replan-attributable`) — S3* or S4?** They sit in `registry/instruments/` (alongside S4 `closure-base-rate`), yet their `vsmFunction` is **S3*** because they evaluate past unit trajectories (`evals/judges/grade-planner-judgments.mjs`) under Lanham's non-collusion rule (`judgeModel !== primary`) rather than forecasting future environmental shifts.
3. **`DeclaredTool` derived consent (`place_trade`) — S2, S3, or S5?** The effect declaration (`sideEffects: "irreversible"`) lives in S5's checked `workload` definition; interception runs inside the session host (**S3/S2**); the consent obligation routes to a human (**S5/algedonic**). Single-letter coding hides this three-way split; the second pass records it explicitly as cross-level mechanism binding.
4. **`packages/reflector` (`n+1` S4) vs S3 evaluation (`eval --probe`) vs L3 meta-loop:** In Lanham §9.3, an L3 meta-loop agent controls the loop (`decide`, `state`, `schedule`), which looks like "meta-recursion" by name but codes as **S3 execution hierarchy (D5)** because it has no S5/S3* authority separation. Conversely, Regulator's Reflector (`packages/reflector`) sits at **S4(n+1)** precisely because it holds *none* of `decide`, `state`, or `schedule` and cannot write `D^v`.
5. **`scratch_agents` `LoopWorkflow` (`stop_condition`):** Code terminates the loop (looks like S3), while the number it branches on comes from a same-model LLM reviewer reading shared context (fails S3* independence — **D2**). Coding this **N/M** highlights the exact ambiguity between code-level termination and independent audit.
6. **CrewAI Flow HITL & OpenCode `ask` permissions:** Both invoke a human, which tempts coders to mark **S5**. Under the second-pass rubric, approving a task step or tool call is **operational authorization (S3/algedonic)** unless the human interaction alters persistent identity, grants, or policy versions (**S5**).

## 5. Diagnostic yield (D1–D5) & negative cases

The five distinctions from the first pass survive the second pass with concrete source-backed refinements:
- **D1 (`manager` != S5):** holds across CrewAI hierarchical manager, `scratch_agents` orchestrator (§9.4), and Lanham L2/L3 controllers.
- **D2 (`guardrail` != S3*):** sharpened by Lanham §7.1/§7.3.3 collusion (`judgeModel === primary`), CrewAI string guards, and `scratch_agents` `LoopWorkflow`; Regulator's `#49` check (`definition.ts`) enforces `judgeModel !== primary` mechanically.
- **D3 (Advice != enforced policy):** holds across OpenCode `AGENTS.md` vs `permissions`, CrewAI `backstory` vs Python guards, Lanham §8.4.6 vs §8.8, and Regulator's `advice/<profile>.md` vs `profiles/` + `authority.ts`.
- **D4 (`research` != S4):** confirmed across CrewAI research tasks (S1) vs Regulator's `report_intelligence` + `packages/reflector` (`n+1` S4).
- **D5 (Execution nesting != governance recursion):** sharpened by contrasting CrewAI Flow-over-Crew and Lanham L3 meta-loop (execution recursion) against Regulator's `HarnessEdit -> eval --probe -> advice accept -> live resolvePredictions` (governance recursion).

**Negative cases (preserved):** VSM adds unnecessary overhead for simple sequential scripts, adds little over an explicit PDP/PEP authorization policy where actors/paths are already typed, and misleads if system-in-focus boundaries are not declared before coding (e.g., conflating `n` and `n+1` S4).

## 6. Second-pass MAPE-K dual-coding comparison

| Architectural concern | Second-pass MAPE-K + policy-as-code framing | VSM second-pass framing | Observed diagnostic difference |
| --- | --- | --- | --- |
| **Within-session tool/write fencing** | Policy Enforcement Point (PEP) on Execute | S1 capability bounds enforced by S3/S2 (`authority.ts`, `profiles`) | **Small**: PDP/PEP is equally clear and more standard in security engineering |
| **Concurrent subagents / worktrees** | Resource lock / transaction coordinator in Execute/Plan | S2 horizontal coordination (`unit-lease`, `EffectJournal`, `pre-merge-trial`) | **Moderate**: VSM explicitly flags shared-context races (`scratch_agents` `ParallelWorkflow`) as missing S2 |
| **Same-model LLM reviewer / guardrail** | Monitor/Analyze sharing Managed-Element model | Missing S3* independence (D2 / Lanham collusion) | **High**: VSM's S3* vs S3 separation immediately asks *whose model/evidence is independent*, catching `LoopWorkflow` and §7.3.3 |
| **Manager / orchestrator rewriting rules** | Higher-order MAPE-K Manage element mutating Plan/Knowledge | Collapse of S5 into S3 (`S5 != manager`, D1) | **High**: separates task scheduling (S3) from constitutional/policy authority (S5) |
| **Meta-level adaptation (`HarnessEdit` + probe + live resolution)** | Higher-order MAPE-K Knowledge + Plan + Monitor over lower loop | Level `n+1` S4 (Reflector) -> S3* (probe/judges) -> S5 (`advice accept`) -> live S3* (`resolvePredictions`) | **Moderate**: both express two-level control; VSM foregrounds **why Reflector must stay read-only** and why post-adoption live resolution reopens S5 |

## 7. Proposed human multi-rater evaluation study (protocol ONLY — not executed)

> **Epistemic status:** This section is a **proposed future study protocol**, NOT completed empirical evidence. No external human coders have been recruited, no ethics/privacy review has been conducted, and no inter-rater agreement (e.g., Fleiss' κ / Krippendorff's α) has been measured.

To test whether VSM vocabulary improves practitioner diagnosis relative to MAPE-K and conventional agent-architecture terminology:
- **Design:** 3 vendor-neutral architecture vignettes (single-agent coding session with hooks, multi-agent hierarchical crew with shared context, and self-modifying harness with probe/approval), each seeded with checkable authority/independence ambiguities (e.g., colluding LLM reviewer, un-fenced parallel state, prompt-only rule).
- **Arms (between-subject, blinded to authorship):** (1) VSM rubric + glossary, (2) MAPE-K + OPA/separation-of-duties rubric, (3) unstructured architecture review checklist, matched for length and worked examples.
- **Pre-registered outcomes:** precision/recall on seeded authority & independence defects, false-alarm rate, time-to-diagnosis, inter-rater agreement per code, and practitioner cognitive-load rating.
- **Reporting commitment:** Null results (e.g., MAPE-K matching VSM on recall, or VSM increasing cognitive burden for novices) will be reported symmetrically.

## 8. Next verification steps

1. Inspect pinned source releases of OpenCode and CrewAI (moving beyond docs-only snapshots).
2. Execute the §7 independent multi-rater study protocol (or first publish an anonymized two-coder disagreement log over the 5 vignettes before any human-subject recruitment).
3. Keep Regulator's positive-control status and `main` vs unimplemented boundaries (`--by` auth, container isolation) explicit in all manuscript drafts.
