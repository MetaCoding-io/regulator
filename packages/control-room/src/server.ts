/**
 * The control room server: a read-only projection of a definition and any
 * number of instances, served as one page plus one JSON endpoint.
 *
 * It owns no state and accepts no writes — every non-GET request is refused
 * with 405. The moment this grows a "raise budget" route it has become an
 * authority surface (docs/archive/2026-09/CONTROL-REGISTRY.md §6), so it will not.
 */
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { readDefinition, readInstance, renderInstanceMapFigure, renderLifecycleFigure, renderSequenceFigure, type DefinitionView, type InstanceView } from "@metacoding.io/regulator";
import type { EnvironmentFingerprint } from "@metacoding.io/regulator-protocol";
import { renderPage } from "./page.js";

export interface RecordedInstanceMeta {
  recorded: true;
  suite: string;
  arm: string;
  behaviour: string;
  fingerprint: EnvironmentFingerprint;
}

export interface ControlRoomInstance extends InstanceView {
  recorded?: RecordedInstanceMeta;
}

export interface ControlRoomOptions {
  definitionDir?: string;
  instanceDirs: string[];
  now?: () => number;
}

export interface ControlRoomView {
  generatedAt: string;
  definition: DefinitionView | undefined;
  instances: ControlRoomInstance[];
}

async function readRecordedMeta(dir: string): Promise<RecordedInstanceMeta | undefined> {
  try {
    const raw: unknown = JSON.parse(await readFile(path.join(dir, "recorded.json"), "utf8"));
    if (raw && typeof raw === "object" && (raw as { recorded?: unknown }).recorded === true && typeof (raw as { fingerprint?: unknown }).fingerprint === "object") {
      return raw as RecordedInstanceMeta;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function readControlRoom(options: ControlRoomOptions): Promise<ControlRoomView> {
  const now = options.now ?? Date.now;
  const instances: ControlRoomInstance[] = [];
  for (const dir of options.instanceDirs) {
    const [inst, recorded] = await Promise.all([readInstance(dir, now), readRecordedMeta(dir)]);
    instances.push(recorded ? { ...inst, recorded } : inst);
  }
  return {
    generatedAt: new Date(now()).toISOString(),
    definition: options.definitionDir ? await readDefinition(options.definitionDir) : undefined,
    instances,
  };
}

function send(res: ServerResponse, status: number, type: string, body: string, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", ...headers });
  res.end(body);
}

export function createControlRoomServer(options: ControlRoomOptions): Server {
  // The map and sequence are drawn from the definition once, like the lifecycle figure; the page places the instance's units on them.
  // A definition a figure cannot be drawn from (no workload yet) gets the page without it, saying so.
  const page: Promise<string> = options.definitionDir
    ? readDefinition(options.definitionDir).then((d) => {
        const lifecycle = renderLifecycleFigure({ definition: d });
        const instanceMap = renderInstanceMapFigure(d);
        let sequence: string;
        try {
          sequence = renderSequenceFigure(d);
        } catch (error: unknown) {
          sequence = `<p class="empty">no sequence: ${String((error as Error).message ?? error).replace(/[<>&]/g, "")}</p>`;
        }
        return renderPage({ lifecycle, instanceMap, sequence });
      }).catch((error: unknown) => {
        const msg = String((error as Error).message ?? error).replace(/[<>&]/g, "");
        return renderPage({
          instanceMap: `<p class="empty">no map: ${msg}</p>`,
          sequence: `<p class="empty">no sequence: ${msg}</p>`,
        });
      })
    : Promise.resolve(renderPage());
  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method !== "GET" && req.method !== "HEAD") {
      send(res, 405, "application/json", JSON.stringify({ error: "the control room is read-only" }), { allow: "GET, HEAD" });
      return;
    }
    if (url.pathname === "/") {
      send(res, 200, "text/html; charset=utf-8", await page);
      return;
    }
    if (url.pathname === "/api/status") {
      try {
        const view = await readControlRoom(options);
        send(res, 200, "application/json", JSON.stringify(view));
      } catch (error) {
        send(res, 500, "application/json", JSON.stringify({ error: (error as Error).message }));
      }
      return;
    }
    send(res, 404, "application/json", JSON.stringify({ error: `no such path: ${url.pathname}` }));
  });
}
