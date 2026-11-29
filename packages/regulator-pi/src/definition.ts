/**
 * Definition-root resolution for the Pi host's extensions (#53, DEBT #50).
 * Precedence: explicit option -> `--definition` flag -> `REGULATOR_DEFINITION` -> instance manifest -> `LAB_ROOT`.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { LAB_ROOT, baseRoot, readManifest, type Exec } from "@metacoding.io/regulator";

export const DEFINITION_FLAG = {
  description: "Definition root directory (or REGULATOR_DEFINITION)",
  type: "string" as const,
  default: "",
};

/** Resolve the active definition root for an extension session. */
export async function resolveDefinitionRoot(
  pi: ExtensionAPI,
  exec: Exec,
  cwd: string,
  options: { explicit?: string; loaded?: string; base?: string } = {},
): Promise<string> {
  if (options.explicit) return options.explicit;
  const flag = pi.getFlag("definition");
  if (typeof flag === "string" && flag) return flag;
  if (process.env.REGULATOR_DEFINITION) return process.env.REGULATOR_DEFINITION;
  if (options.loaded) return options.loaded;
  try {
    const base = options.base ?? (await baseRoot(exec, cwd));
    const manifest = base ? await readManifest(base) : undefined;
    if (manifest?.definition.root && existsSync(manifest.definition.root)) return manifest.definition.root;
  } catch { /* outside a git repo or no readable manifest: fall back to the shipped definition */ }
  return LAB_ROOT;
}

/** Resolve a policy file under the active definition root, falling back to the shipped path when absent. */
export async function resolveDefinitionPolicyPath(
  pi: ExtensionAPI,
  exec: Exec,
  cwd: string,
  options: { flagName?: string; envVar: string; file: string; fallback: string; defRoot?: string; loaded?: string; base?: string },
): Promise<string> {
  if (options.flagName) {
    const flagValue = pi.getFlag(options.flagName);
    if (typeof flagValue === "string" && flagValue) return flagValue;
  }
  const envValue = process.env[options.envVar];
  if (envValue) return envValue;
  const defRoot = options.defRoot ?? (await resolveDefinitionRoot(pi, exec, cwd, {
    ...(options.loaded ? { loaded: options.loaded } : {}),
    ...(options.base === undefined ? {} : { base: options.base }),
  }));
  const candidate = path.join(defRoot, "policies", options.file);
  return existsSync(candidate) ? candidate : options.fallback;
}
