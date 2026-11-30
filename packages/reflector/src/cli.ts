#!/usr/bin/env node
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadHost, resolveHostPackage } from "@metacoding.io/regulator";
import { createLlmReflectEditor, type LlmComplete } from "./llm-editor.js";
import { emitReflection, reflectInstance } from "./reflector.js";

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const hasFlag = (name: string): boolean => args.includes(`--${name}`);

function usage(): never {
  console.error("usage: regulator-reflector --instance <dir> [--definition <dir>] [--unit <id>] [--llm] [--model <provider/id>] [--runner <module>] [--host <pkg>] [--emit] [--json]");
  process.exit(1);
}

function findPackageEntry(pkgName: string, fromDir: string): string | undefined {
  for (let dir = path.resolve(fromDir); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, "node_modules", ...pkgName.split("/"), "dist", "index.js");
    if (existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
  }
}

async function resolveCliLlmComplete(options: { model?: string; runner?: string; host?: string }): Promise<LlmComplete> {
  const runnerPath = options.runner ?? process.env.REGULATOR_REFLECTOR_RUNNER;
  if (runnerPath) {
    const resolved = path.resolve(runnerPath);
    const mod = (await import(pathToFileURL(resolved).href)) as {
      complete?: LlmComplete;
      default?: LlmComplete | { complete?: LlmComplete };
    };
    const fn = typeof mod.complete === "function"
      ? mod.complete
      : typeof mod.default === "function"
        ? mod.default
        : typeof mod.default?.complete === "function"
          ? mod.default.complete
          : undefined;
    if (!fn) {
      throw new Error(`runner module "${runnerPath}" exports no \`complete\` function`);
    }
    return fn;
  }

  const pkgFile = resolveHostPackage(options.host);
  if (!pkgFile) {
    throw new Error("no regulator host found for --llm; install @metacoding.io/regulator-pi or pass --runner <module> (or REGULATOR_REFLECTOR_RUNNER)");
  }
  const { host, packageDir } = await loadHost(options.host);
  const runtimeEntry = findPackageEntry(host.runtime.name, packageDir);
  if (!runtimeEntry) {
    throw new Error(`host "${host.name}" runtime "${host.runtime.name}" entry not found under ${packageDir}; pass --runner <module> instead`);
  }
  const pi = (await import(pathToFileURL(runtimeEntry).href)) as {
    ModelRuntime?: { create(): Promise<{ getAvailable(): Promise<Array<{ provider: string; id: string }>>; getModel(provider: string, id: string): unknown }> };
    DefaultResourceLoader?: new (opts: Record<string, unknown>) => { reload(): Promise<void> };
    SessionManager?: { inMemory(): unknown };
    createAgentSession?: (opts: Record<string, unknown>) => Promise<{
      session: {
        messages: Array<{ role?: string; content?: unknown }>;
        prompt(text: string): Promise<void>;
        dispose(): void;
      };
    }>;
  };
  if (!pi.ModelRuntime || !pi.DefaultResourceLoader || !pi.SessionManager || !pi.createAgentSession) {
    throw new Error(`runtime "${host.runtime.name}" does not expose ModelRuntime/createAgentSession; pass --runner <module> instead`);
  }

  const ModelRuntime = pi.ModelRuntime;
  const DefaultResourceLoader = pi.DefaultResourceLoader;
  const SessionManager = pi.SessionManager;
  const createAgentSession = pi.createAgentSession;

  return async (request) => {
    const modelRuntime = await ModelRuntime.create();
    const available = await modelRuntime.getAvailable();
    const ref = request.model ?? options.model;
    let selected: unknown;
    if (ref) {
      const slash = ref.indexOf("/");
      if (slash <= 0) throw new Error(`--model must be <provider>/<modelId>; got "${ref}"`);
      selected = modelRuntime.getModel(ref.slice(0, slash), ref.slice(slash + 1));
      if (!selected) throw new Error(`model "${ref}" is not available in the host runtime`);
    } else if (available.length) {
      const first = available[0]!;
      selected = modelRuntime.getModel(first.provider, first.id);
    }
    if (!selected) {
      throw new Error("no available LLM model in host runtime; configure provider credentials or pass --runner <module>");
    }

    const workDir = await mkdtemp(path.join(tmpdir(), "regulator-reflector-llm-"));
    try {
      const resourceLoader = new DefaultResourceLoader({
        cwd: workDir,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        noContextFiles: true,
      });
      await resourceLoader.reload();
      const { session } = await createAgentSession({
        cwd: workDir,
        resourceLoader,
        sessionManager: SessionManager.inMemory(),
        model: selected,
        modelRuntime,
        tools: [],
      });
      try {
        await session.prompt(`${request.system}\n\n${request.prompt}`);
        const last = [...session.messages].reverse().find((m) => m.role === "assistant");
        if (!last) return "";
        if (typeof last.content === "string") return last.content;
        if (Array.isArray(last.content)) {
          return last.content
            .map((part) => (part && typeof part === "object" && "text" in part && typeof part.text === "string" ? part.text : ""))
            .join("");
        }
        return "";
      } finally {
        session.dispose();
      }
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  };
}

async function main(): Promise<void> {
  const instanceDir = flag("instance");
  if (!instanceDir) usage();
  const definitionDir = flag("definition");
  const unitId = flag("unit");
  const emit = hasFlag("emit");
  const json = hasFlag("json");
  const llm = hasFlag("llm");
  const model = flag("model");
  const runner = flag("runner");
  const host = flag("host");

  const editor = llm
    ? createLlmReflectEditor({
        complete: await resolveCliLlmComplete({
          ...(model === undefined ? {} : { model }),
          ...(runner === undefined ? {} : { runner }),
          ...(host === undefined ? {} : { host }),
        }),
        ...(model === undefined ? {} : { model }),
      })
    : undefined;

  const result = await reflectInstance({
    instanceDir,
    ...(definitionDir === undefined ? {} : { definitionDir }),
    ...(unitId === undefined ? {} : { unitId }),
    ...(editor === undefined ? {} : { editor }),
  });

  const emitted = emit
    ? await emitReflection(instanceDir, result)
    : { emitted: false };

  if (json) {
    console.log(JSON.stringify({
      decision: result.decision,
      reason: result.reason,
      refusals: result.refusals,
      ...(result.decision === "PROPOSE" ? { signal: result.signal, proposal: result.proposal, edit: result.edit } : {}),
      emitted,
    }, null, 2));
    return;
  }

  if (result.decision === "KEEP_BASE") {
    console.log(`KEEP_BASE: ${result.reason}`);
    return;
  }

  console.log(`PROPOSE: ${result.proposal.subject} (profile ${result.edit.change.profile}, metric ${result.signal.prediction?.metric})`);
  console.log(`  signal:   ${result.signal.id}`);
  console.log(`  proposal: ${result.proposal.id}`);
  if (emitted.emitted) {
    console.log("  emitted:  appended to .regulator/signals.ndjson");
  } else {
    console.log("  dry-run:  nothing written (pass --emit to append to .regulator/signals.ndjson)");
  }
}

main().catch((error) => {
  console.error((error as Error).message);
  process.exit(1);
});
