import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateLevel, type ArchitectProgress, type ModelSession } from "@/ai/architect";
import { levelToDraft } from "@/ai/convert";
import { readEventStream } from "@/ai/stream";
import { getLevel } from "@/game/levels";
import type { GenerationRequest } from "@/schemas/generation-schema";

const easyReq: GenerationRequest = { difficulty: "easy", theme: "garden", mechanics: ["stairs", "bridge", "gears"] };

/** A byte stream delivered in the given chunks (to exercise lines split across reads). */
function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
}

describe("streamed generation", () => {
  it("reports each attempt and rejection as progress", async () => {
    const replies: unknown[] = [{ nonsense: true }, levelToDraft(getLevel("w1-forgotten-garden"), "notes")];
    const session: ModelSession = { next: async () => ({ draft: replies.shift() }) };
    const events: ArchitectProgress[] = [];
    const result = await generateLevel(easyReq, { createSession: () => session, maxAttempts: 3, onProgress: (e) => events.push(e) });
    assert.equal(result.source, "architect");
    assert.deepEqual(events, [
      { type: "attempt", attempt: 1, maxAttempts: 3 },
      { type: "rejected", attempt: 1, stage: "schema", model: undefined },
      { type: "attempt", attempt: 2, maxAttempts: 3 },
    ]);
  });

  it("keeps generating when a progress listener throws", async () => {
    const session: ModelSession = { next: async () => ({ draft: levelToDraft(getLevel("w1-forgotten-garden"), "notes") }) };
    const result = await generateLevel(easyReq, {
      createSession: () => session,
      onProgress: () => {
        throw new Error("listener bug");
      },
    });
    assert.equal(result.source, "architect");
  });

  it("parses pings, progress and a result split across chunks", async () => {
    const progress: ArchitectProgress[] = [];
    const out = await readEventStream(
      streamOf(['{"type":"ping"}\n{"type":"progress","progress":{"type":"attempt","attempt":1,"maxA', 'ttempts":4}}\n', '{"type":"result","result":{"ok":true}}\n']),
      (p) => progress.push(p),
    );
    assert.deepEqual(out, { kind: "result", result: { ok: true } });
    assert.deepEqual(progress, [{ type: "attempt", attempt: 1, maxAttempts: 4 }]);
  });

  it("accepts a final line without a trailing newline and skips garbled lines", async () => {
    const out = await readEventStream(streamOf(['not json\n{"type":"ping"}\n{"type":"result","result":42}']));
    assert.deepEqual(out, { kind: "result", result: 42 });
  });

  it("surfaces server errors and streams that end early", async () => {
    assert.deepEqual(await readEventStream(streamOf(['{"type":"error","error":"boom"}\n'])), { kind: "error", error: "boom" });
    assert.deepEqual(await readEventStream(streamOf(['{"type":"ping"}\n{"type":"ping"}\n'])), { kind: "ended" });
  });
});
