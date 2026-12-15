import { loadLevel } from "@/game/engine/level-index";
import type { GenerationRequest } from "@/schemas/generation-schema";
import { solveLevel } from "@/solver/bfs";
import type { GenerationResult } from "./architect";

/** Browser-side call to the Architect API. The API key never leaves the server. */

const CLIENT_TIMEOUT_MS = 240_000;

export class ArchitectRequestError extends Error {}

export async function requestGeneratedLevel(req: GenerationRequest, signal?: AbortSignal): Promise<GenerationResult> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), CLIENT_TIMEOUT_MS);
  const onAbort = () => timeout.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    let res: Response;
    try {
      res = await fetch("/api/generate-level", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
        signal: timeout.signal,
      });
    } catch (err) {
      if (signal?.aborted) throw new ArchitectRequestError("Cancelled.");
      if (timeout.signal.aborted) throw new ArchitectRequestError("The Architect took too long. Please try again.");
      throw new ArchitectRequestError(err instanceof Error ? `Network problem: ${err.message}` : "Network problem.");
    }
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = body && typeof body === "object" && "error" in body ? String((body as { error: unknown }).error) : `Server error ${res.status}.`;
      throw new ArchitectRequestError(msg);
    }
    return verifyResult(body);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Defence in depth: never trust a response just because our own server sent it.
 * The level is re-parsed and re-checked here before the renderer may load it.
 */
function verifyResult(body: unknown): GenerationResult {
  if (!body || typeof body !== "object" || !("level" in body)) {
    throw new ArchitectRequestError("The Architect returned an unexpected response.");
  }
  const result = body as GenerationResult;
  const loaded = loadLevel(result.level);
  if (!loaded.ok) throw new ArchitectRequestError("The returned level failed validation in the browser.");
  const solved = solveLevel(loaded.level, { maxNodes: 120_000 });
  if (!solved.solvable && !solved.truncated) {
    throw new ArchitectRequestError("The returned level is not solvable.");
  }
  return { ...result, level: loaded.level };
}

export interface ArchitectStatus {
  configured: boolean;
  provider: "gemini" | "anthropic" | "mock" | null;
  label: string | null;
  model: string | null;
}

const OFFLINE: ArchitectStatus = { configured: false, provider: null, label: null, model: null };

export async function fetchArchitectStatus(): Promise<ArchitectStatus> {
  try {
    const res = await fetch("/api/generate-level", { method: "GET" });
    if (!res.ok) return OFFLINE;
    const body = (await res.json()) as Partial<ArchitectStatus>;
    return {
      configured: !!body.configured,
      provider: body.provider ?? null,
      label: typeof body.label === "string" ? body.label : null,
      model: typeof body.model === "string" ? body.model : null,
    };
  } catch {
    return OFFLINE;
  }
}
