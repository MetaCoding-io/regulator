# When one unit of work needs another

**Status** — Open research question, December 1, 2026.

Suppose five parsers read the same paper. As soon as all five outputs are verified, reconciliation can begin. Who needs to make that decision five times? A workload author can state the rule once. S3 can apply it to each paper, and still decide what to do when a parser fails or the evidence disagrees. The question is whether that division of work saves enough operator effort or model calls to justify a new declaration in the workload.

## What Regulator can express today

The software workload declares unit types, capability profiles and host checks. Its read-only `plan` unit can draft work. S3 issues the authoritative contracts and owns dispatch. S2 mechanisms coordinate execution through leases and isolation. S3* supplies independent verification. S4 can bring new evidence to S3 for reassessment. A known prerequisite needs no fresh intelligence. The present contract schema names one unit and can cite a previous version of its own contract. It has no field for a different unit whose output it needs. An operator can already submit contracts directly, and a workload can already run an ordinary command for deterministic work. A cost comparison must allow both. [Software workload](../../packages/regulator/workload/software-development.json) · [Contract schema](../../packages/protocol/src/contracts.ts) · [Workload authoring guide](../guide/authoring-a-workload.md)

## What the earlier proposals leave open

The Evolving Agent Teams note proposes the smallest gate: a contract lists the units it depends on, and S3 refuses dispatch while a predecessor is open. ArticleMiner goes further. Its proposed `UnitGraph` names concrete contracts and records which artifact or revision each edge carries. This note asks who should have to write that graph for the *second* paper. A versioned recipe in the workload could generate it for each run. A one-off graph remains a useful control in the experiment because it tests whether reusable recipes earn their maintenance cost. [Evolving Agent Teams §4, item 6](2026-11-10-evolving-agent-teams.md) · [ArticleMiner §§4.2–4.3](2026-09-25-articleminer-knowledge-production.md#43-units-have-no-graph)

Zed's Make No Mistakes tool offers an operator-facing reference. Its viewer lets someone select a blocked task and trace the prerequisites that hold it up. It also distinguishes work that passed review from work that has landed. For Regulator, the analogous view would read the graph from S3's execution store and link each satisfied edge to the host evidence and output revision that satisfied it. An acyclic graph can still omit a necessary edge. A fixture that consumes actual predecessor outputs tests more than a cycle check can. This idea can be evaluated in the existing TypeScript harness. [Make No Mistakes](https://github.com/zedlanguage/make-no-mistakes) · [Plan parser and validation](https://github.com/zedlanguage/make-no-mistakes/blob/main/src/plan.ts)

## Proposed division of work

| Where | What belongs there | Example |
| --- | --- | --- |
| Versioned workload definition | The reusable recipe, allowed unit types, required inputs and outputs, and any list over which to expand a step | For each selected parser, extract from the paper. Reconcile once every required extraction is available. |
| S3 execution store | One instantiation, pinned to the recipe version and input revision, with concrete contract references and edges | Paper P at revision R requires parser A and parser B. A later edit to the workload applies to a new plan version. |
| Dispatch and closeout | A deterministic prerequisite check in addition to the existing holds, leases, budgets and evidence rules | A closed unit satisfies the edge only if its outcome is acceptable and its declared output is verified and available. |
| Control Room | A read-only explanation of readiness and the evidence behind it | “Reconciliation is waiting for parser B. Parser A supplied artifact H from attempt 1.” |

Instantiating a graph grants no additional tool authority. If a parser fails, its dependent waits and the existing recovery policy handles the failure. Replaying a run must neither dispatch a node twice nor silently consume a newer artifact. The experiment should distinguish repeating a failed attempt from changing the plan itself. An S3 replan that changes a required parser needs a recorded reason and an explicit version.

## What “at once” buys

| Decision | Possible benefit | Test |
| --- | --- | --- |
| Declare several units in one plan | Avoid repeated human sequencing or paid planning calls when the order is already known | Count operator interventions and planner calls separately. |
| Run independent units concurrently | Reduce elapsed time within resource and lease limits | Measure wall time and peak workers alongside total compute and model spend. |
| Publish staged outputs together | Give readers one consistent result | Inject failure immediately before publication. Readers should still see the previous complete result. |

The database analogy applies most directly to publication. Parser jobs can finish hours apart and keep their verified intermediate artifacts. If the workload needs atomic visibility, one final operation can publish a manifest that pins the complete output set, using a store with an atomic update. A dependency edge alone gives no rollback guarantee for an external side effect. A workload that only needs ordering can stop at the dispatch gate.

## Smallest experiment

1. Use one paper, two deterministic parser commands and one reconciliation unit. Give every arm the same contracts, runner types, checks and inputs. Compare manual sequencing, an explicit per-run graph, and a graph instantiated from a reusable recipe. Run a second paper to expose the cost of reuse. Start with one dispatch at a time to isolate sequencing from concurrency.
2. Make parser B fail after A succeeds. Reconcile must stay blocked. On restart, reuse A only if the recorded input, runner/configuration and verified output still match. Retry B and dispatch reconciliation exactly once after both outputs qualify. Repeat with a changed input and then a missing artifact to check invalidation.
3. Record planner calls and tokens, worker calls and tokens, command executions, repeated work, operator interventions and wall time per successful publication. Add a model-planned baseline only if it represents a real operating mode. Then repeat with two worker slots to measure concurrency independently.
4. Before adding a new workload declaration, decide whether the recipe improves on an explicit graph across repeated runs. If both eliminate the same manual decisions and the template adds appreciable authoring or debugging cost, ship at most the per-run dependency gate. A model-spend claim needs fewer paid calls or tokens at equivalent verified output.

**Next step** — Write the two-parser fixture and its expected execution traces for success, failure and restart. Use those traces to decide whether order-only dependencies are sufficient for the first slice, or whether verified artifact references are already necessary.
