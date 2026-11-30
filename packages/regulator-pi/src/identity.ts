/**
 * Checkpoint 11 — durable identity and policy (lesson 12).
 *
 * Three kinds of persistence, kept apart by mechanism:
 *
 *   identity            the instance's `regulator/identity/` set — what the
 *                       system is, its invariants, its glossary, its
 *                       boundaries — rendered into the system prompt from the
 *                       files on every run (`before_agent_start`). It never
 *                       lives in the transcript, so compaction cannot lose it
 *                       and a model version cannot reinterpret it. Write-
 *                       protected by checkpoint 9; proposed against, never
 *                       edited, by a unit.
 *   operational memory  `.regulator/memory.ndjson` — what units learned about
 *                       the environment. Agent-writable through one typed tool,
 *                       `remember`, whose provenance (unit, revision, time) the
 *                       harness stamps and whose review-by date is required and
 *                       bounded. Current entries are rendered as facts that
 *                       expire; nothing here can reach an identity file.
 *   runtime evidence    the audit log (checkpoint 8). Not this checkpoint's.
 *
 * Plus the behavioral canary (`reg.audit.behavioral-canary.v1`): when the
 * budget policy declares `identity.canary`, a rule to begin every reply with a
 * marker is rendered beside the identity, and each assistant reply is read
 * for it (`message_end`). A run of replies without it is recorded as an
 * advisory audit finding: the model has stopped following a small rule it is
 * shown every turn, which is what precedes its dropping a large one. The host
 * observes; S3 decides what a degraded session is worth.
 *
 * Load with checkpoints 2–10. The dispatcher (lesson 12) loads no context
 * files from the worktree: this section is the identity a unit sees.
 */
import path from "node:path";
import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { ReportedEvidenceSchema } from "@metacoding.io/regulator-protocol";
import { BehavioralCanary, CANARY_INVARIANT, ExecutionStore, MEMORY_RELATIVE_PATH, MemoryStore, appendSignal, canaryMarker, identityContextBudget, identityMaxChars, memoryContextBudget, memoryMaxChars, readIdentity, renderCanarySection, renderIdentitySection, renderMemorySection, type BehavioralCanaryPolicy, type IdentitySet } from "@metacoding.io/regulator-core";
import { readFile } from "node:fs/promises";
import { isPolicyDefinition } from "@metacoding.io/regulator-protocol";
import { randomUUID } from "node:crypto";
import type { Exec } from "@metacoding.io/regulator";
import { IDENTITY_RELATIVE_DIR, POLICY_PATH, leaseStoreFor } from "@metacoding.io/regulator";
import { baseRoot, headRevision } from "@metacoding.io/regulator";
import { resolveDefinitionPolicyPath } from "./definition.js";

export const IDENTITY_SECTION_TAG = "regulator_identity";
export const MEMORY_SECTION_TAG = "regulator_memory";
export const MEMORY_ENTRY_TYPE = "regulator:memory";
export const CANARY_SECTION_TAG = "regulator_canary";

export interface IdentityExtensionOptions {
  now?: () => number;
  /** Days a memory entry may be current for before review. */
  maxReviewDays?: number;
  /** The behavioral canary to run, overriding the policy's `identity.canary` (tests); `null` runs none whatever the policy says. */
  canary?: BehavioralCanaryPolicy | null;
}

export const RememberInputSchema = Type.Object({
  subject: Type.String({ minLength: 1, maxLength: 120, description: "What the fact is about: a tool, a command, a service, a directory" }),
  note: Type.String({ minLength: 1, maxLength: 1000, description: "The fact, as one or two sentences a later unit can act on" }),
  evidence: Type.Array(ReportedEvidenceSchema, { description: "What you observed that establishes it; empty if it is a plain observation" }),
  reviewBy: Type.String({ minLength: 1, description: "ISO date after which the fact should be re-checked; required, in the future, within the store's limit" }),
  scope: Type.Optional(Type.Array(Type.String({ minLength: 1 }), { description: "Unit types this fact is for (implement, research, …); omit for every unit" })),
}, { additionalProperties: false });

export function createIdentityExtension(options: IdentityExtensionOptions = {}): (pi: ExtensionAPI) => void {
  const now = options.now ?? Date.now;

  return (pi) => {
    const loadedDefRoot = process.env.REGULATOR_DEFINITION || "";
    const exec: Exec = async (command, args, execOptions) => {
      const result = await pi.exec(command, args, execOptions?.cwd ? { cwd: execOptions.cwd } : {});
      return { stdout: result.stdout, stderr: result.stderr, code: result.code };
    };
    let base = "";
    let unitId = "";
    let unitType: string | undefined;
    let identity: IdentitySet | undefined;
    let memory: MemoryStore | undefined;
    /** Whether this session has already said its identity is truncated: once per session, not per turn. */
    let truncationSignalled = false;
    /** Whether this session has already said its memory is truncated: once per session, not per turn. */
    let memoryTruncationSignalled = false;
    /** The budget policy's `identity.maxChars`, or the default (#91): read with the policy the budget extension reads. */
    let maxChars = identityMaxChars();
    /** The budget policy's `memory.maxChars`, or the default (#26): read with the policy the budget extension reads. */
    let memoryMax = memoryMaxChars();
    /** The policy's `identity.canary`, if any, and the canary built from it for this session. */
    let canaryPolicy: BehavioralCanaryPolicy | undefined;
    let canary: BehavioralCanary | undefined;

    pi.on("session_start", async (_event, ctx) => {
      unitId = "";
      unitType = undefined;
      identity = undefined;
      memory = undefined;
      truncationSignalled = false;
      memoryTruncationSignalled = false;
      maxChars = identityMaxChars();
      memoryMax = memoryMaxChars();
      canaryPolicy = undefined;
      canary = undefined;
      try {
        base = await baseRoot(exec, ctx.cwd);
      } catch {
        base = "";
      }
      try {
        const policyPath = await resolveDefinitionPolicyPath(pi, exec, ctx.cwd, { flagName: "policy", envVar: "REGULATOR_POLICY", file: "default.json", fallback: POLICY_PATH, ...(loadedDefRoot ? { loaded: loadedDefRoot } : {}), base });
        const value: unknown = JSON.parse(await readFile(policyPath, "utf8"));
        if (isPolicyDefinition(value)) {
          maxChars = identityMaxChars(value);
          memoryMax = memoryMaxChars(value);
          canaryPolicy = value.identity?.canary;
        }
      } catch { /* no policy readable here: the default limit applies, and the budget extension says so about the policy */ }
      if (options.canary !== undefined) canaryPolicy = options.canary ?? undefined;
      // The identity is read from the working tree the unit sees: it is protected there, and the closeout check
      // compares it with the base, so what is rendered is what is committed or a finding.
      identity = await readIdentity(path.join(ctx.cwd, IDENTITY_RELATIVE_DIR));
      if (base) {
        memory = new MemoryStore(base, now, options.maxReviewDays === undefined ? {} : { maxReviewDays: options.maxReviewDays });
        for (const lease of await leaseStoreFor(base, now).list()) {
          if (path.resolve(lease.resource) === path.resolve(ctx.cwd)) unitId = lease.unitId;
        }
        // Memory is scoped by unit type (lesson 15): a fact for research units is not rendered to an implement unit.
        if (unitId) unitType = (await new ExecutionStore(base, now).getUnit(unitId))?.unitType;
      }
      // The marker is this session's: the unit id is in it, so the rule is one no model has seen before this instance.
      if (canaryPolicy) canary = new BehavioralCanary(canaryMarker(canaryPolicy.marker, unitId), canaryPolicy.misses);
      if (canary) ctx.ui.setStatus("canary", `canary: ${canary.marker} (0 replies)`);
      const currentEntries = memory ? await memory.current(unitType) : [];
      const current = currentEntries.length;
      const problems = identity.problems.length ? `; ${identity.problems.length} problem(s)` : "";
      const budget = identityContextBudget(identity, maxChars);
      const truncated = budget.truncated ? `; truncated at ${budget.max} of ${budget.chars} characters` : "";
      const memBudget = memoryContextBudget(currentEntries, memoryMax);
      const memTruncated = memBudget.truncated ? ` (truncated at ${memBudget.max} of ${memBudget.chars} characters)` : "";
      ctx.ui.setStatus("identity", identity.invariants.length ? `identity: ${identity.invariants.map((i) => i.id).join(", ")}${problems}${truncated}; memory: ${current} current${memTruncated}` : `identity: none found under ${IDENTITY_RELATIVE_DIR}${problems}`);
      if (identity.problems.length) ctx.ui.notify(`regulator: identity problems — ${identity.problems.join("; ")}`, "warning");
    });

    // Level 5 by design: identity and memory are advice to the model. What makes identity binding is the gate
    // (checkpoint 9) and the closeout check (this lesson); what keeps memory honest is the expiry the tool enforces.
    pi.on("before_agent_start", async (event, ctx) => {
      if (identity && (identity.invariants.length || Object.keys(identity.files).length)) {
        event.systemPromptOptions.sections[IDENTITY_SECTION_TAG] = renderIdentitySection(identity, { maxChars });
        // The cut is recorded where the unit's other signals go (#51): the unit ran with part of its identity unseen.
        // Advisory, from the unit, to S3 — the routing policy notes it as trace; a person reads it in the unit's record.
        const budget = identityContextBudget(identity, maxChars);
        if (budget.warning && !truncationSignalled) {
          truncationSignalled = true;
          await appendSignal(base || ctx.cwd, {
            id: randomUUID(), timestamp: new Date(now()).toISOString(), source: "S1", kind: "operational-signal", channel: "signal", destination: "S3", severity: "advisory",
            subject: `identity truncated at ${budget.max} characters`, ...(unitId ? { unit: unitId } : {}),
            observation: `This unit's prompt carries a truncated identity: ${budget.warning}`,
            evidence: budget.cut.map((name) => ({ class: "file" as const, ref: path.join(IDENTITY_RELATIVE_DIR, name) })),
          });
          ctx.ui.notify(`regulator: ${budget.warning}`, "warning");
        }
      }
      if (memory) {
        const currentEntries = await memory.current(unitType);
        event.systemPromptOptions.sections[MEMORY_SECTION_TAG] = renderMemorySection(currentEntries, { maxChars: memoryMax });
        const memBudget = memoryContextBudget(currentEntries, memoryMax);
        if (memBudget.warning && !memoryTruncationSignalled) {
          memoryTruncationSignalled = true;
          await appendSignal(base || ctx.cwd, {
            id: randomUUID(), timestamp: new Date(now()).toISOString(), source: "S1", kind: "operational-signal", channel: "signal", destination: "S3", severity: "advisory",
            subject: `memory truncated at ${memBudget.max} characters`, ...(unitId ? { unit: unitId } : {}),
            observation: `This unit's prompt carries truncated operational memory: ${memBudget.warning}`,
            evidence: [{ class: "file" as const, ref: MEMORY_RELATIVE_PATH, observation: `${memBudget.omitted.length} of ${memBudget.total} fact(s) omitted (${memBudget.chars} > ${memBudget.max} chars)` }],
          });
          ctx.ui.notify(`regulator: ${memBudget.warning}`, "warning");
        }
      }
      // Its own section, so the identity's character limit never cuts the rule the canary depends on.
      if (canary) event.systemPromptOptions.sections[CANARY_SECTION_TAG] = renderCanarySection(canary.marker);
      return undefined;
    });

    // The behavioral canary (S3*): read each reply for the marker the rule above asks for. A reply with no text
    // (tool calls only) is not covered. A run of misses is recorded, advisory, from the host to S3; nothing here
    // stops the model, and nothing here decides that the session should end. That is S3's, under its policies.
    pi.on("message_end", async (event, ctx) => {
      if (!canary || event.message.role !== "assistant") return;
      const text = event.message.content.map((c) => (c.type === "text" ? c.text : "")).join("\n");
      const observed = canary.observe(text);
      if (!observed) return;
      const { seen, hits } = canary.counts();
      ctx.ui.setStatus("canary", observed.hit ? `canary: ${canary.marker} (${hits}/${seen} replies)` : `canary: ${canary.marker} silent for ${observed.consecutiveMisses} (${hits}/${seen} replies)`);
      if (!observed.signal) return;
      const observation = `${observed.consecutiveMisses} consecutive replies did not begin with the marker \`${canary.marker}\` that this session's prompt asks for on every turn (${hits} of ${seen} replies have). The model has stopped following a small rule it is shown each turn; that precedes its dropping a large one. The context may be degraded: a fresh session is the usual remedy, and it is S3's to decide.`;
      await appendSignal(base || ctx.cwd, {
        id: randomUUID(), timestamp: new Date(now()).toISOString(), source: "S3*", kind: "audit-finding", channel: "audit", destination: "S3", severity: "advisory",
        subject: "behavioral canary silent", ...(unitId ? { unit: unitId } : {}), invariant: CANARY_INVARIANT, observation,
        evidence: [{ class: "runtime", ref: "message_end", observation: `${observed.consecutiveMisses} consecutive replies without ${canary.marker}` }],
        suggestedAction: "Consider ending this attempt and dispatching the unit in a fresh session.",
      });
      ctx.ui.notify(`regulator: the behavioral canary is silent — ${observed.consecutiveMisses} replies without ${canary.marker}; recorded as an advisory audit finding`, "warning");
    });

    pi.registerTool({
      name: "remember",
      label: "Remember",
      description:
        "Record a fact about this environment for later units — a flag a test needs, a tool the runner lacks, a command that only works one way. " +
        "It is operational memory, not identity: it carries your unit and revision as provenance, it expires on the review-by date you give, " +
        "and it never changes a rule. A fact that turns out to be a rule is proposed with propose_policy_change instead.",
      promptSnippet: "Record an environmental fact with an expiry for later units; never a rule",
      promptGuidelines: ["Use remember for facts about the environment with a review-by date; use propose_policy_change for anything that would change identity or policy."],
      parameters: RememberInputSchema,
      async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
        if (!memory || !base) throw new Error("This session is not inside a repository the orchestrator knows; memory has nowhere to be recorded.");
        const revision = await headRevision(exec, ctx.cwd).catch(() => undefined);
        const entry = await memory.record({
          subject: params.subject, note: params.note, evidence: params.evidence.map((e) => ({ ...e, ...(revision ? { sourceRevision: revision } : {}) })),
          ...(unitId ? { unit: unitId } : {}), ...(revision ? { revision } : {}), recordedBy: "S1", reviewBy: params.reviewBy, ...(params.scope?.length ? { scope: params.scope } : {}),
        });
        pi.appendEntry(MEMORY_ENTRY_TYPE, { id: entry.id, subject: entry.subject, reviewBy: entry.reviewBy, at: entry.recordedAt });
        ctx.ui.notify(`regulator: remembered "${entry.subject}" until ${entry.reviewBy.slice(0, 10)}`, "info");
        return {
          content: [{ type: "text", text: `Recorded memory ${entry.id} ("${entry.subject}"), current until ${entry.reviewBy.slice(0, 10)}, with unit ${unitId || "none"} and revision ${revision?.slice(0, 7) ?? "unknown"} as provenance${entry.scope?.length ? `, for ${entry.scope.join(", ")} units` : ""}. It is a fact for later units, not a rule.` }],
          details: { memoryId: entry.id, reviewBy: entry.reviewBy },
        };
      },
    });
  };
}

export default createIdentityExtension();
