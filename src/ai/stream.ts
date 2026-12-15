import type { ArchitectProgress, GenerationResult } from "./architect";

/**
 * Wire format of POST /api/generate-level: one JSON object per line.
 * "ping" lines only keep the connection alive; exactly one "result" or
 * "error" line ends a successful stream.
 */
export type StreamEvent =
  | { type: "ping" }
  | { type: "progress"; progress: ArchitectProgress }
  | { type: "result"; result: GenerationResult }
  | { type: "error"; error: string };

export type StreamOutcome = { kind: "result"; result: unknown } | { kind: "error"; error: string } | { kind: "ended" };

/**
 * Read an NDJSON event stream until it ends or yields a result/error.
 * The result payload is returned unchecked: callers must validate it.
 */
export async function readEventStream(
  body: ReadableStream<Uint8Array>,
  onProgress?: (progress: ArchitectProgress) => void,
): Promise<StreamOutcome> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handle = (line: string): StreamOutcome | null => {
    const text = line.trim();
    if (!text) return null;
    let event: unknown;
    try {
      event = JSON.parse(text);
    } catch {
      return null; // ignore a garbled line rather than failing the whole generation
    }
    if (!event || typeof event !== "object" || !("type" in event)) return null;
    const e = event as { type: unknown; progress?: unknown; result?: unknown; error?: unknown };
    if (e.type === "result") return { kind: "result", result: e.result };
    if (e.type === "error") return { kind: "error", error: typeof e.error === "string" ? e.error : "The Architect hit an unexpected problem." };
    if (e.type === "progress" && e.progress && typeof e.progress === "object") {
      try {
        onProgress?.(e.progress as ArchitectProgress);
      } catch {
        /* a UI listener must not break the stream */
      }
    }
    return null;
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) buffer += decoder.decode(value, { stream: true });
      if (done) buffer += decoder.decode();
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const outcome = handle(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
        if (outcome) return outcome;
      }
      if (done) {
        const outcome = handle(buffer);
        return outcome ?? { kind: "ended" };
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}
