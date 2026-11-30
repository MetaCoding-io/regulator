# Paper 1 / #104 — Prior art, alternative frameworks, and novelty stress test

- **Status:** structured literature review v0.2 (updated 2026-11-30 with Exo full-paper reading, the 12 related-work systems indexed via Exo §6, and deepened OPA/CI/MAPE-K, O'Rourke, Harness², and Barbaste et al. comparisons); **not a comprehensive systematic review** and **not a substitute for reading every primary full text**.
- **Research track:** [Regulating the Regulator](2026-10-18-paper-regulating-the-regulator.md); [issue #104](https://github.com/MetaCoding-io/regulator/issues/104); parallel [formal scaffold #103](2026-10-18-paper-103-formal-governance-model.md).
- **Review scope:** regulation/organizational cybernetics, critiques of VSM governance, self-adaptive computing, policy enforcement/separation of duties, empirical design-science methodology, and 2026 agent harness evolution. Classify **published journal**, **preprint**, **book**, **industry engineering account**, and **official implementation/standard** separately.
- **Reading-depth key (strictly enforced — never claim an unread text was read in full):**
  - **full-text** = accessible primary text (or specified chapters/sections) inspected directly;
  - **abstract/metadata** = publisher/arXiv abstract and bibliographic metadata verified only, no claim of full-text reading;
  - **catalog** = publisher or original author's bibliographic record only, requires full reading before quoting arguments;
  - **secondary (via Exo §6)** = cited only from Exo's §6 related-work summary ([Exo note §6](2026-11-06-exo-runtime-self-improvement.md#6-what-this-gives-paper-1)); **primary full text unread**, so no claim of feature absence or fine-grained protocol detail is made until primary sources are read.

## 1. Scope and falsification-first thesis

**Question:** Is recursively governed harness adaptation novel in any defensible way, or is it existing self-adaptive software management plus ordinary change control and a VSM diagram?

**Strongest prior-art objection:** An autonomic computing monitor–analyze–plan–execute loop (MAPE-K) already observes systems, predicts or decides adaptations, and operates under high-level human objectives. Policy-as-code engines (OPA) and separation-of-duties controls (NIST AC-5) already distinguish proposal, enforcement, and authorized action; CI verifies a change at a revision; AI harness systems already study self-modification (Exo), edit-level predictions (AHE), and candidate probing (Harness²). Thus none of these *components*, nor combining a human reviewer with them, is novel.

**Surviving candidate claim:** Regulator + Reflector *may* contribute a concrete, inspectable design pattern for governing the *adaptation of a harness's own authority-bearing mechanisms* across two levels: (i) partitioning harness files by consequence (`DEFINITION_WRITERS`: `identity`, `advice`, `declaration`) rather than a monolithic editable policy (`π`); (ii) binding advice proposals (`HarnessEdit`) to resolvable revision-pinned diagnosis refs, pre-stated falsifiable predictions (`probe` + `live` horizons), and `heldOut` probe isolation; (iii) enforcing non-colluding S3* model evaluation (`judgeModel !== primary` under `#49`); and (iv) keeping post-adoption live disconfirmation as an obligation reopening S5 review. Novelty resides in this **bounded cross-level integration and explicit failure accounting**, not in inventing feedback loops, policy engines, or cybernetic laws.

## 2. Source matrix — first pass (20 primary items) plus Exo and Exo §6 queue

Each entry reports (a) contribution supported by inspected material, (b) verified type / reading depth, (c) strongest overlap, and (d) unanswered distinction or limitation.

| # | Source | Verified type / reading depth | Contribution and strongest overlap | Gap / research challenge (not a claim of proven absence) |
| --- | --- | --- | --- | --- |
| 1 | [Ashby (1956), *An Introduction to Cybernetics*, ch. 11](https://ashby.info/Ashby-Introduction-to-Cybernetics.pdf) | Book, original scan / **full-text** (ch. 11 §§11/6–11/7) | Derives constraints relating disturbance, regulator and outcome variety, not an exhortation to add gates | Quantify disturbances, response capacity and desired outcome; more controls can be counterproductive |
| 2 | [Conant & Ashby (1970), *Every good regulator of a system must be a model of that system*](https://doi.org/10.1080/00207727008920220) | Peer-reviewed journal / **abstract/metadata** | Model-of-regulated-system theorem subject to specified conditions for maximal success and simplicity | Cannot conclude VSM/Reflector is uniquely required; formal assumptions matter |
| 3 | [Beer (1979), *The Heart of Enterprise*](https://www.wiley-vch.de/en/areas-interest/finance-economics-law/the-heart-of-enterprise-978-0-471-94837-7) | Book / **catalog** | Theory of viability, metasystems, inside/now vs outside/then, autonomy/constraint | Must justify placing Reflector at upper-level S4 rather than assume five names fit |
| 4 | [Beer (1984), *The Viable System Model: Its Provenance, Development, Methodology and Pathology*](https://doi.org/10.1057/jors.1984.2) | Peer-reviewed journal / **abstract/metadata** | Author's account of VSM methodology and interpretation | Treating VSM as five role labels loses managerial and recursive logic |
| 5 | [von Foerster et al. (1974), *Cybernetics of Cybernetics*](https://search.worldcat.org/title/245683481) | Edited volume / **catalog** | Foundational source on second-order cybernetics / control of control | Observer situatedness is not equivalent to nesting two control charts; **full text required before detailed attribution** |
| 6 | [Ulrich (1983), *Critical Heuristics of Social Planning*](https://wulrich.com/publications.html) | Book / **catalog** (author bibliography) | Ethical boundary judgments concerning whose interests a designed system serves | Who designates S5, whose viability is prioritized, who can contest excluded values? |
| 7 | [Jackson (1988), *An Appreciation of Stafford Beer's ‘Viable System’ Viewpoint on Managerial Practice*](https://doi.org/10.1111/j.1467-6486.1988.tb00047.x) | Peer-reviewed journal / **full-text** (author-uploaded text; §8 addendum) | Critiques VSM purpose determination, legitimation, and risk of rigid top-down control despite autonomy vocabulary | Formal enforcement cannot make S5 legitimate; must specify boundary choices and limits |
| 8 | [Kephart & Chess (2003), *The Vision of Autonomic Computing*](https://doi.org/10.1109/MC.2003.1160055) | Peer-reviewed IEEE Computer / **abstract/metadata** | Human-defined high-level objectives and self-managing MAPE-K loops | Claiming an AI harness needs meta-regulation risks restating autonomic computing |
| 9 | [White et al. (2006), *Autonomic Computing: Architectural Approach and Prototype*](https://doi.org/10.3233/ICA-2006-13206) | Peer-reviewed journal / **abstract/metadata** | Self-configure/optimize/heal/protect resources under interaction interfaces | Hard baseline: must explain how two-level VSM governance differs beyond vocabulary |
| 10 | [NIST SP 800-53, AC-5 Separation of Duties](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final) | Government security standard / **full-text** | Distinct duties and access authorizations, separating administration and auditing | Separation of proposer, evaluator, and decision-maker is established security practice |
| 11 | [Open Policy Agent, official philosophy and docs](https://www.openpolicyagent.org/docs/philosophy) | Official system docs / **full-text** | Decouples policy formulation, evaluation, and enforcement across CI, tools, and deployments | A typed gate is not novel; define what cross-level prediction and post-adoption resolution add |
| 12 | [NIST AI RMF 1.0 (2023)](https://www.nist.gov/itl/ai-risk-management-framework) | Government framework / **full-text** (official explanation) | Separates Govern, Map, Measure, Manage functions across AI lifecycle | High-level human governance and continuous measurement are not new |
| 13 | [Hevner et al. (2004), *Design Science in Information Systems Research*](https://aisel.aisnet.org/misq/vol28/iss1/6/) | Peer-reviewed MIS Quarterly / **abstract/metadata** | Artifact yields research knowledge only when evaluated against criteria | Code artifact alone does not establish scholarly novelty |
| 14 | [Peffers et al. (2007/08), *A Design Science Research Methodology for IS Research*](https://doi.org/10.2753/MIS0742-1222240302) | Peer-reviewed JMIS / **abstract/metadata** | Six-stage DSRM process (problem, objective, build, demonstrate, evaluate, communicate) | Methodological scaffold only, not proof of effectiveness |
| 15 | [O'Rourke (2026), *The LLM as variety transducer*](https://doi.org/10.1108/K-03-2026-0482) | Peer-reviewed *Kybernetes* / **abstract/metadata** | **Direct VSM-for-LLMs prior art**, introducing recursive VSM model and second-order/reflexive framing | **Cannot claim first VSM-for-LLM framing**; full text unread — cannot claim O'Rourke omits execution gates or authority boundaries |
| 16 | [Lahiri (2026), *Agent-initiated socio-technical reconfiguration*](https://doi.org/10.3389/frai.2026.1881783) | Peer-reviewed *Frontiers in AI* / **full-text** | Characterizes **recursive governance**, three tiers of agents reconfiguring coordination, social vs technical controls | **Cannot claim first recursive governance framing**; extend sociotechnical taxonomy with testable artifact |
| 17 | [Lin et al. (2026), *Agentic Harness Engineering* (AHE)](https://arxiv.org/abs/2604.25850) | arXiv preprint / **abstract/metadata** | **Decision observability pairs harness edits with forecasts and outcomes**, component/experience observability | Prediction attached to an edit is not novel; test independent audit, path separation, and live reconsideration |
| 18 | [Xu et al. (2026), *Harness²: Recursive Agent Harnessing for an Open World*](https://arxiv.org/abs/2610.14224) | arXiv preprint + repo / **full-text** (arXiv HTML, README, project page) | Propose–Probe–Compose over 8-file harness, behavioural contrast, experience library; reports +4.5 to +11.8 gains and 9 false-premise regressions | Not first probe or recursion; test whether path separation, `heldOut` isolation, and human S5 curb false-premise propagation |
| 19 | [Barbaste et al. (2026), *Harness Engineering: Anatomy, Architecture, and Evolution of Coding Agents*](https://arxiv.org/abs/2609.00006) | arXiv preprint / **abstract/metadata** | Source-code anatomy of 11 coding harnesses; catalog of canonical subsystems and recurring patterns | Host seam, loop, permissions, memory, and evals are standard harness anatomy; full text unread |
| 20 | [Lopopolo (2026), OpenAI *Harness Engineering*](https://openai.com/index/harness-engineering/) | First-party engineering account / **full-text** | Human steering, mechanically enforced invariants, feedback, repo-based knowledge | Organization-specific engineering account; shows industry practice of repo invariants |
| 21 | [Krentsel et al. (2026), *Exo: A Harness Architecture for Runtime Self-Improvement*](https://arxiv.org/abs/2611.00463) | arXiv preprint / **full-text** (paper HTML & PDF; **code `c5c1963` unread**) | `(d, e, π)` runtime self-editing with append-only storage (`K`) and external guardian (`G`); cuts cost on AppWorld/SREGym; §7 explicitly leaves consequence-matched guardians and human approval as open work | Strongest architectural kin and prior-art objection: Exo proves storage/replacement invariants; Regulator splits `π` by accept path, adds `probeRule` + live horizon `L` + human S5 |

### Additional 2026 sources already inspected in close-reading addenda

- **Hu et al. (2026)**, [*Beyond the Model: Demystifying Harness Effects in Software Engineering Agents*](https://arxiv.org/abs/2609.32459) — **full-text** (arXiv rendered text; §7 below): capability-dependent effects of behavioral scaffolding vs assurance boundaries.
- **Yu et al. (2026)**, [*Co-Evolving Harnesses and Models*](https://arxiv.org/abs/2609.09134) — **full-text intro & results summary only** (methods/appendices unread): evolved-harness mismatch across models motivates re-calibration on model change.
- **Gu (2026)**, [*From Model Scaling to System Scaling*](https://arxiv.org/abs/2605.26112) — **full-text intro & framework overview only**: system bottlenecks (context governance, trustworthy memory, dynamic routing, verification).
- **Hur & Song (2026)**, *Build an AI Agent (From Scratch)*, and **Lanham (2026)**, *AI Agents in Action (2nd ed.)* — **full-text** (Manning 2026 books, read in [2026-10-25 note](2026-10-25-agent-engineering-books.md)): Hur & Song §10.2–10.3 supplies the 3-step judge calibration order (`openCoding -> taxonomy -> binaryRubric`) and §10.4 deployment flywheel; Lanham §7.1/§7.3.3 supplies evaluator model-collusion failure and ch. 10 supplies self-report as control variety.

### The 12 related-work systems indexed from Exo §6 (secondary reading depth)

These twelve systems appear in Exo's §6 related-work comparison ([Exo note §6](2026-11-06-exo-runtime-self-improvement.md#6-what-this-gives-paper-1)). **Honesty rule:** every row below is **secondary (via Exo §6)** — none of the twelve primary papers or codebases has been read in full yet. They are tracked here so Paper 1 cannot overlook them and so primary reading precedes any comparative claim.

| # | System (via Exo §6) | Reading depth | Feature noted in Exo §6 summary | Candidate relation to Regulator / Reflector (tentative until primary read) |
| --- | --- | --- | --- | --- |
| E1 | **LogAct** | **secondary (via Exo §6)** — primary unread | Shared log with decoupled voters admitting actions | Overlaps with append-only regulatory log and separated admission/voting; check voter independence & mutation scope |
| E2 | **Self-Healing Harness** | **secondary (via Exo §6)** — primary unread | Behavioural rules admitted by replay or forward trial | Closest functional overlap with `probe` arm / `advice accept` pre-admission trial; check whether rules target grants vs advice |
| E3 | **JIT-Agent** | **secondary (via Exo §6)** — primary unread | Immutable history with mutable controller state | Overlaps with append-only `d` vs mutable `π`/controller state; check accept-path typing and S5 authority |
| E4 | **Continual Harness** | **secondary (via Exo §6)** — primary unread | Periodic refiner over prompts, subagents, skills and memory | Overlaps with S4 Reflector modifying harness artifacts across runs; check whether subagents/skills self-authorize |
| E5 | **DeepSeek Harness** | **secondary (via Exo §6)** — primary unread | Replaceable plugins over an append-only event log | Overlaps with plugin/extension host seam over append-only log; check trust rule (`project-trust-rule`) analogue |
| E6 | **RRSI** | **secondary (via Exo §6)** — primary unread | Runtime recursive self-improvement architecture | Verify exact self-modification scope, guardian separation, and evaluation horizon in primary text |
| E7 | **TTHE** | **secondary (via Exo §6)** — primary unread | Test-time harness engineering / adaptation | Compare test-time adaptation timescale against Regulator's cross-unit proposal/probe/accept latency |
| E8 | **Self-Defining Operator** | **secondary (via Exo §6)** — primary unread | Agent-modifiable execution/operator definitions | Verify boundary between domain code and control-plane operator grants |
| E9 | **Hyperagents** | **secondary (via Exo §6)** — primary unread | Meta-level agent architecture modifying lower-level agents | Check whether meta-level holds direct write authority vs read-only proposal (`G1`) |
| E10 | **Gödel Agent** | **secondary (via Exo §6)** — primary unread | Self-referential recursive self-improvement in code | Classic unconstrained self-rewrite baseline (no S5 separation); verify exact safety checks in primary paper |
| E11 | **Darwin Gödel Machine** | **secondary (via Exo §6)** — primary unread | Archive-driven evolutionary coding-agent self-modification with benchmark validation | Overlaps with evolutionary candidate selection (`probe`); check test-gaming / benchmark-overfit boundaries (`heldOut`, `inherited-tests`) |
| E12 | **Meta-Harness & AutoHarness** | **secondary (via Exo §6)** — primary unread | External offline harness optimizers proposing and scoring candidates on benchmarks | External optimizer baseline (like DSPy GEPA/SIMBA); check lack of runtime accept-path split and live post-adoption resolution |

## 3. Deepened conceptual comparisons: comparison, not straw men

### A. Autonomic computing / MAPE-K and ordinary OPA + CI + GitHub branch protection

The strongest engineering and conceptual objection is that Regulator + Reflector is "an LLM that opens a PR + OPA policy gates + GitHub branch protection + CI + MAPE-K monitoring." An honest comparison must distinguish what that baseline **already gives you** from what Regulator adds:

| Dimension | Ordinary MAPE-K + OPA + PR/CI baseline | Regulator + Reflector | Is the difference fundamental or pattern-level? |
| --- | --- | --- | --- |
| **Proposer isolation** | Bot/PR branch has no direct push to `main` (GitHub branch protection) | Read-only Reflector (`packages/reflector`) emits `HarnessEdit` only to `.regulator/signals.ndjson`; host write gate + `project-trust-rule` isolate sessions | **Equivalent in git boundary**; Regulator additionally prevents in-session mutation of `.regulator/` and `regulator/` during unit runs |
| **Policy decision vs enforcement (PDP/PEP)** | OPA separates policy evaluation (Rego) from enforcement points (API gateway, admission webhook, CI) | Host gates (`write-gate`, `authority.ts`, `consent.ts`, `declared-tools.ts`) enforce declared profiles/effects; `checkDefinition` validates declarations | **Not novel as PDP/PEP**; Regulator's specialization is typing *agent harness* effects (filesystem/execution/network/irreversibility) and `DEFINITION_WRITERS` |
| **Pre-merge verification** | CI runs deterministic unit/integration tests on the PR commit | `regulator check` + `eval --probe` runs deterministic outcome/trajectory graders, `heldOut` isolation, `toolchain` matching, and calibrated `model-judgment` instruments (`judgeModel !== primary`) | **CI covers deterministic checks**; Regulator adds structured `ProbeRecord` binding (`suite.sha256`, `adviceByArm`, `heldOut`, `isUninterpreted`) |
| **Prospective prediction & live disconfirmation** | Optional external monitoring dashboards / SLO alerts; rarely linked back to specific PR rationales in schema | Every `HarnessEdit` requires a typed `Prediction` (`metric`, `baseline`, `probe` + `live` `horizons[]`, `disconfirmedBy`); `resolvePredictions` re-checks `H_future` and reopens an S5 obligation on disconfirmation | **Pattern-level contribution**: coupling acceptance to a falsifiable post-adoption live horizon in the same append-only store (`d`) |
| **Consequence-typed accept paths** | Usually one PR merge gate (CODEOWNERS per path comes closest) | `DEFINITION_WRITERS` enforces three mechanically distinct paths (`identity`, `advice`, `declaration`) with different gates (`probeRule` vs `checkIdentitySet` vs `regulator check`) | **Comparable to CODEOWNERS + custom CI checks**, formalized as a closed schema invariant |

**Discriminating test (still owed in #105):** Re-implement one `advice` change lifecycle and one `declaration` change lifecycle using OPA + GitHub CODEOWNERS + CI, then compare ambiguity, lines of policy, and failure modes (e.g., forgetting live reconsideration or running an uncalibrated/colluding judge).

### B. O'Rourke (2026) — *The LLM as variety transducer*

- **Reading depth:** **abstract/metadata only** (DOI `10.1108/K-03-2026-0482`).
- **What is verified:** O'Rourke is a peer-reviewed *Kybernetes* conceptual paper explicitly applying Ashby's variety and Beer's VSM recursively to LLMs, including second-order/reflexive considerations.
- **Non-claim:** Regulator **is not** the first work to apply VSM or Ashby's variety to LLMs.
- **Candidate differentiation (provisional until O'Rourke's full text is read):** Paper 1 must read O'Rourke in full before claiming any specific absence there; tentatively, Regulator offers an executable TypeScript control plane (`protocol`/`core`/`regulator`/`reflector`) with host-enforced gates, typed accept paths, and empirically calibrated/collusion-checked graders rather than a purely conceptual transduction model.

### C. *Harness²* (Xu et al., 2026)

- **Reading depth:** **full-text** (arXiv HTML, README, project page; analyzed in [2026-10-18-harness2-recursive-harnessing.md](2026-10-18-harness2-recursive-harnessing.md)).
- **Direct comparison:** Both act on the editable files surrounding a frozen model. *Harness²* edits all 8 component files per task via Propose–Probe–Compose and stores an improvement library (`EXPERIENCE.md` + harness). Crucially, *Harness²* concedes two failure classes in Appendix E.6/F: *shared model bias* in behavioral contrast selection and *propagated false premises* (2–11 point regressions when a wrong assumption adopted once becomes the premise of later candidates).
- **What Regulator takes vs refuses:** Regulator adopts *Harness²*'s behavioral contrast discipline (`KEEP_BASE`, trajectory-moment diagnosis) and DSPy-style `heldOut` discipline, but **refuses** (a) allowing the loop to edit `guardrails` (`identity`) or executable `scripts`/`plugins` (`declaration`), (b) letting a model composer adopt changes without a person, and (c) judging candidates solely on model trajectory readings without host-backed outcome checks and post-adoption live resolution.

### D. Barbaste et al. (2026) — *Harness Engineering: Anatomy, Architecture, and Evolution of Coding Agents*

- **Reading depth:** **abstract/metadata only** (arXiv `2609.00006`).
- **What is verified:** Source-code architectural survey of 11 coding-agent harnesses cataloging canonical subsystems (loops, host seams, permissions, memory, evaluation).
- **Non-claim:** Regulator **does not** invent agent loops, tool permission hooks, memory stores, or harness evaluation suites — Barbaste et al. show these subsystems are canonical across modern coding agents.
- **Candidate differentiation (provisional until full text read):** Regulator studies the *meta-governance protocol* controlling how those canonical subsystems themselves are modified across levels (`proposal -> prediction -> probe -> consequence-typed acceptance -> live reconsideration`), plus explicit pathology accounting (`docs/PATHOLOGIES.md`).

### E. Exo (Krentsel et al., 2026)

- **Reading depth:** **full-text** (paper HTML & PDF; code `c5c1963` unread; [Exo note](2026-11-06-exo-runtime-self-improvement.md)).
- **Shared ground & core divergence:** Exo proves that if protected operator `K` preserves append-only storage (`d`) and an external guardian (`G(s, π')`) gates replacement of `π`, history integrity holds independently of how the model edits `π`. However, Exo lets the executor rewrite compaction, tools, and its own improvement strategy *mid-task* under a build-only `G` ("build success alone guarantees neither task correctness nor improvement", §3.2), and explicitly names in §7 the open challenge of *"how to match validation effort to a revision's consequences while retaining an independent enforcement boundary"* and presenting proposals/evidence to a human before activation. Regulator's accept-path split, `probeRule`, and live horizon `L` directly answer Exo §7's open question, at an explicit **timescale cost** (Regulator cannot capture Exo's within-task payback because advice edits land only after proposal, probe, and human acceptance).

## 4. Working novelty memo and explicit non-claims

### Explicit non-claims (what Paper 1 MUST NOT claim)

1. **Not** the first to apply VSM or Ashby's requisite variety to LLMs (O'Rourke 2026).
2. **Not** the first to frame recursive socio-technical governance of AI agents (Lahiri 2026).
3. **Not** the inventor of self-adaptive control loops or higher-order supervision (Kephart & Chess 2003; White et al. 2006).
4. **Not** the inventor of separating policy decision, enforcement, and approval (NIST AC-5, OPA, CI/CODEOWNERS).
5. **Not** the first to attach forecasts/predictions to harness edits (AHE / Lin et al. 2026) or to probe candidate harness edits (Harness² / Xu et al. 2026).
6. **Not** the first to formalize `(d, e, π)` append-only storage and external replacement contracts for self-modifying harnesses (Exo / Krentsel et al. 2026).
7. **Not** claiming that the 12 Exo §6 systems lack these properties (primary texts unread; listed as required prior-art verification).
8. **Not** claiming authenticated S5 actor security (`--by` is unauthenticated role assertion, DEBT row 28) or OS-level container containment (DEBT row 8), nor claiming empirical benchmark superiority before #105 runs.

### Surviving candidate contribution (conditional on #105 evaluation)

A bounded design-science artifact and formal governance protocol for **consequence-typed, falsifiable meta-adaptation** of agent harnesses:
- Partitioning harness state `π` into consequence classes (`identity`, `advice`, `declaration`) with mechanically separate accept paths (`DEFINITION_WRITERS`);
- Enforcing `G1`–`G8` across read-only reflection (`packages/reflector`), `heldOut`-isolated probing (`eval --probe`), non-colluding S3* model-judgment instruments (`#49`: `judgeModel !== primary` and Hur & Song calibration), and post-adoption live disconfirmation (`resolvePredictions`);
- Explicit failure accounting (permanent limits vs build debt vs pathology catalog) rather than equating architectural diagrams with safety.

### Threats to originality and technical validity

- An apparently independent S3* can share host bugs, model-family priors, instrumentation gaps, or revision provenance with the producer.
- Advice is behavior-shaping policy; the `identity`/`advice` distinction limits what can be granted, not whether accepted advice induces unintended domain outcomes.
- Existence of `DiagnosisRef` (`G3`) proves provenance existence, not causal efficacy of the proposed remedy (#103 §4 counterexample).
- "Human in the loop" (`--by`) is neither cryptographic authentication nor deliberative legitimacy (Jackson 1988; Ulrich 1983).
- Single-author confirmation bias and small/synthetic fixtures threaten validity until multi-model live studies (#105) and independent coder studies (#113) run.

## 5. Next reading actions before submission

1. **Read full texts of high-priority `abstract/metadata` and `secondary (via Exo §6)` items:** O'Rourke (2026), AHE (Lin et al. 2026), Barbaste et al. (2026), Self-Healing Harness, LogAct, JIT-Agent, Continual Harness, Darwin Gödel Machine, and Meta-Harness/AutoHarness.
2. **Traceable OPA+CI+CODEOWNERS baseline:** construct the worked baseline comparison for #105 so novelty rests on measured differences rather than framing.
3. **Preserve negative findings:** if any unread Exo §6 system already implements consequence-typed accept paths + post-adoption live reconsideration, update the contribution claim rather than minimizing the prior art.

*(Close-reading addenda for Hu et al. 2026 and Jackson 1988 are preserved in the git history / parallel notes [2026-10-18-paper-103](2026-10-18-paper-103-formal-governance-model.md) §6 and [2026-10-25-agent-engineering-books](2026-10-25-agent-engineering-books.md).)*
