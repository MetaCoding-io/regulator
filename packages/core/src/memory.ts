/**
 * The operational memory store (lesson 12): `.regulator/memory.ndjson`,
 * append-only. S3's, not S5's: what units have learned about the environment,
 * each entry with provenance and a review-by date. Current entries are
 * rendered into a unit's context; expired ones are shown by the read model
 * and rendered to nobody. A retraction is an appended event.
 */
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MemoryEventSchema, assertValid, type MemoryEntry, type MemoryEvent } from "@metacoding.io/regulator-protocol";
import { MEMORY_RELATIVE_PATH } from "./paths.js";

export interface MemoryState extends MemoryEntry {
  status: "current" | "expired" | "retracted";
  retraction?: { by: string; at: string; reason: string };
}

export interface RecordMemoryInput {
  subject: string;
  note: string;
  evidence: MemoryEntry["evidence"];
  unit?: string;
  revision?: string;
  recordedBy: string;
  /** ISO date; must be in the future and within `maxReviewDays`. */
  reviewBy: string;
  /** Unit types the fact is for (lesson 15); none means every unit. */
  scope?: string[];
}

export class MemoryStore {
  readonly file: string;
  readonly #now: () => number;
  readonly maxReviewDays: number;

  constructor(root: string, now: () => number = Date.now, options: { maxReviewDays?: number } = {}) {
    this.file = path.join(root, MEMORY_RELATIVE_PATH);
    this.#now = now;
    this.maxReviewDays = options.maxReviewDays ?? 90;
  }

  async #append(event: MemoryEvent): Promise<void> {
    assertValid(MemoryEventSchema, event, "memory event");
    await mkdir(path.dirname(this.file), { recursive: true });
    await appendFile(this.file, `${JSON.stringify(event)}\n`, "utf8");
  }

  async events(): Promise<MemoryEvent[]> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    return text.split("\n").filter(Boolean).map((line) => {
      const value: unknown = JSON.parse(line);
      assertValid(MemoryEventSchema, value, "memory event");
      return value;
    });
  }

  /** Record a fact. A review-by date in the past, or further out than the store allows, is refused: memory without an expiry is policy in disguise. */
  async record(input: RecordMemoryInput): Promise<MemoryEntry> {
    const now = this.#now();
    const reviewBy = Date.parse(input.reviewBy);
    if (Number.isNaN(reviewBy)) throw new Error(`reviewBy "${input.reviewBy}" is not a date`);
    if (reviewBy <= now) throw new Error(`reviewBy ${input.reviewBy} is not in the future; a fact that is already stale is not worth remembering`);
    const limit = now + this.maxReviewDays * 86_400_000;
    if (reviewBy > limit) throw new Error(`reviewBy ${input.reviewBy} is more than ${this.maxReviewDays} days out; operational memory is reviewed, not permanent — identity is proposed, not remembered`);
    const entry: MemoryEntry = {
      id: randomUUID(), subject: input.subject, note: input.note, evidence: input.evidence,
      ...(input.unit === undefined ? {} : { unit: input.unit }), ...(input.revision === undefined ? {} : { revision: input.revision }),
      recordedBy: input.recordedBy, recordedAt: new Date(now).toISOString(), reviewBy: new Date(reviewBy).toISOString(),
      ...(input.scope?.length ? { scope: [...input.scope] } : {}),
    };
    await this.#append({ type: "memory-recorded", entry });
    return entry;
  }

  async retract(memoryId: string, by: string, reason: string): Promise<void> {
    const state = (await this.states()).find((s) => s.id === memoryId);
    if (!state) throw new Error(`no memory entry "${memoryId}"`);
    if (state.status === "retracted") throw new Error(`memory entry ${memoryId} is already retracted`);
    await this.#append({ type: "memory-retracted", id: randomUUID(), memoryId, by, at: new Date(this.#now()).toISOString(), reason });
  }

  async states(): Promise<MemoryState[]> {
    const now = this.#now();
    const states = new Map<string, MemoryState>();
    for (const event of await this.events()) {
      if (event.type === "memory-recorded") {
        states.set(event.entry.id, { ...event.entry, status: Date.parse(event.entry.reviewBy) > now ? "current" : "expired" });
      } else {
        const state = states.get(event.memoryId);
        if (!state) throw new Error(`corrupt memory store: retraction of unknown entry ${event.memoryId}`);
        state.status = "retracted";
        state.retraction = { by: event.by, at: event.at, reason: event.reason };
      }
    }
    return [...states.values()];
  }

  /** Current facts; with a unit type, only the facts scoped to it or to everyone (lesson 15). */
  async current(unitType?: string): Promise<MemoryState[]> {
    return (await this.states()).filter((s) => s.status === "current" && (unitType === undefined || !s.scope?.length || s.scope.includes(unitType)));
  }
}

const MEMORY_EMPTY_MESSAGE = "Operational memory (S3): nothing current. Record what you learn about this environment with `remember`; each fact expires and is reviewed.";
const MEMORY_HEADER = "Operational memory (S3): what earlier units learned about this environment. Facts, not rules — each expires on its review-by date. Not identity; a fact that turns out to be policy is proposed, not remembered.";

/**
 * The characters of operational memory a unit's prompt carries before facts are omitted when the budget policy declares
 * no `memory.maxChars`.
 */
export const MEMORY_CONTEXT_MAX_CHARS = 4000;

/** The limit that applies under a budget policy: its `memory.maxChars`, or the default. */
export function memoryMaxChars(policy?: { memory?: { maxChars?: number } } | undefined): number {
  return policy?.memory?.maxChars ?? MEMORY_CONTEXT_MAX_CHARS;
}

function formatMemoryLine(e: MemoryState): string {
  return `- ${e.subject}: ${e.note} (recorded ${e.recordedAt.slice(0, 10)} by ${e.recordedBy}${e.unit ? ` in unit ${e.unit}` : ""}; review by ${e.reviewBy.slice(0, 10)}${e.scope?.length ? `; for ${e.scope.join(", ")} units` : ""})`;
}

/** Priority order when memory must fit a context cap: scoped facts before unscoped, then newest first by `recordedAt`. */
function orderMemoryEntries(entries: readonly MemoryState[]): MemoryState[] {
  return [...entries].sort((a, b) => {
    const aScoped = (a.scope?.length ?? 0) > 0 ? 1 : 0;
    const bScoped = (b.scope?.length ?? 0) > 0 ? 1 : 0;
    if (aScoped !== bScoped) return bScoped - aScoped;
    return Date.parse(b.recordedAt) - Date.parse(a.recordedAt);
  });
}

function fitMemoryLines(ordered: readonly MemoryState[], maxChars: number): { lines: string[]; chars: number; kept: number; omitted: MemoryState[] } {
  const formatted = ordered.map(formatMemoryLine);
  const whole = [MEMORY_HEADER, ...formatted].join("\n");
  const chars = whole.length;
  if (chars <= maxChars) return { lines: formatted, chars, kept: ordered.length, omitted: [] };
  const keptLines: string[] = [];
  let used = MEMORY_HEADER.length;
  if (used <= maxChars) {
    for (const line of formatted) {
      if (used + 1 + line.length > maxChars) break;
      used += 1 + line.length;
      keptLines.push(line);
    }
  }
  return { lines: keptLines, chars, kept: keptLines.length, omitted: ordered.slice(keptLines.length) };
}

export interface MemoryContextBudget {
  /** What the current memory entries render to without truncation. */
  chars: number;
  /** What a unit's prompt carries. */
  max: number;
  /** Total current entries considered. */
  total: number;
  /** Entries kept within `max`. */
  kept: number;
  /** Entries omitted by the cap. */
  omitted: MemoryState[];
  truncated: boolean;
  /** What `doctor` and the session say when memory is truncated. */
  warning?: string;
}

/** Operational memory against its context budget: past the cap, older or unscoped facts are omitted, and this makes the cut visible. */
export function memoryContextBudget(entries: readonly MemoryState[], maxChars: number = MEMORY_CONTEXT_MAX_CHARS): MemoryContextBudget {
  if (!entries.length) return { chars: MEMORY_EMPTY_MESSAGE.length, max: maxChars, total: 0, kept: 0, omitted: [], truncated: false };
  const ordered = orderMemoryEntries(entries);
  const fit = fitMemoryLines(ordered, maxChars);
  if (fit.omitted.length === 0) return { chars: fit.chars, max: maxChars, total: ordered.length, kept: fit.kept, omitted: [], truncated: false };
  const subjects = fit.omitted.map((e) => e.subject).join(", ");
  return {
    chars: fit.chars,
    max: maxChars,
    total: ordered.length,
    kept: fit.kept,
    omitted: fit.omitted,
    truncated: true,
    warning: `operational memory renders to ${fit.chars} characters (${ordered.length} current fact(s)) and a unit's prompt carries ${maxChars}: ${fit.omitted.length} fact(s) (${subjects}) are omitted. Retract stale facts, scope them, or raise \`memory.maxChars\` in the budget policy; the store is authoritative either way.`,
  };
}

/** Memory as the model sees it: facts with their expiry, never as instructions and never as identity. */
export function renderMemorySection(entries: readonly MemoryState[], options: { maxChars?: number } = {}): string {
  if (!entries.length) return MEMORY_EMPTY_MESSAGE;
  const max = options.maxChars ?? MEMORY_CONTEXT_MAX_CHARS;
  const ordered = orderMemoryEntries(entries);
  const fit = fitMemoryLines(ordered, max);
  if (fit.omitted.length === 0) return [MEMORY_HEADER, ...fit.lines].join("\n");
  const head = MEMORY_HEADER.length <= max ? [MEMORY_HEADER, ...fit.lines].join("\n") : MEMORY_HEADER.slice(0, max);
  return `${head}\n[memory truncated at ${max} characters; ${fit.omitted.length} of ${ordered.length} fact(s) omitted]`;
}
