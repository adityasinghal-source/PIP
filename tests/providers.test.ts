import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError, FinishReason, GenerateContentResponse, type GenerateContentParameters } from "@google/genai";
import { ArchitectUnavailableError, generateLevel } from "@/ai/architect";
import { levelToDraft } from "@/ai/convert";
import { buildPrompt } from "@/ai/prompts";
import { providerStatus, selectProvider } from "@/ai/providers";
import { createGeminiSession, DEFAULT_GEMINI_MODEL, parseModelJson, type GeminiClientLike } from "@/ai/providers/gemini";
import { redactSecrets } from "@/ai/providers/redact";
import { difficultyTarget } from "@/ai/difficulty";
import { retrieveKnowledge } from "@/ai/rag";
import { getLevel } from "@/game/levels";
import type { GenerationRequest } from "@/schemas/generation-schema";

const easyReq: GenerationRequest = { difficulty: "easy", theme: "garden", mechanics: ["stairs", "bridge", "gears"] };
const FAKE_KEY = "AIzaFAKEkeyFORtests_0123456789abcdef";
const prompt = buildPrompt(easyReq, retrieveKnowledge(easyReq), difficultyTarget(easyReq));

function geminiResponse(text: string, finishReason: FinishReason = FinishReason.STOP): GenerateContentResponse {
  return Object.assign(new GenerateContentResponse(), {
    candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason }],
  });
}

/** A fake SDK client that replays responses (or throws errors) and records each request. */
function fakeClient(replies: (GenerateContentResponse | Error)[]) {
  const calls: GenerateContentParameters[] = [];
  const client: GeminiClientLike = {
    models: {
      async generateContent(params) {
        // Snapshot: the session keeps appending to the same contents array.
        calls.push({ ...params, contents: structuredClone(params.contents) });
        const r = replies.shift();
        if (!r) throw new Error("no more fake replies");
        if (r instanceof Error) throw r;
        return r;
      },
    },
  };
  return { client, calls };
}

const noSleep = async () => {};
const level1Json = () => JSON.stringify(levelToDraft(getLevel("w1-forgotten-garden"), "Pull the lever, cross the bridge."));

describe("provider selection", () => {
  it("serves fallback levels (no provider) when no key is configured", () => {
    assert.equal(selectProvider(easyReq, {}), null);
    assert.deepEqual(providerStatus({}), { provider: null, label: null, model: null });
  });

  it("defaults to Gemini when GEMINI_API_KEY is set", () => {
    const p = selectProvider(easyReq, { GEMINI_API_KEY: FAKE_KEY });
    assert.equal(p?.id, "gemini");
    assert.equal(p?.model, DEFAULT_GEMINI_MODEL);
  });

  it("honours GEMINI_MODEL", () => {
    assert.equal(selectProvider(easyReq, { GEMINI_API_KEY: FAKE_KEY, GEMINI_MODEL: "gemini-custom-flash" })?.model, "gemini-custom-flash");
  });

  it("prefers Gemini over Anthropic unless AI_PROVIDER says otherwise", () => {
    const both = { GEMINI_API_KEY: FAKE_KEY, ANTHROPIC_API_KEY: "sk-ant-test-123456" };
    assert.equal(selectProvider(easyReq, both)?.id, "gemini");
    assert.equal(selectProvider(easyReq, { ...both, AI_PROVIDER: "anthropic" })?.id, "anthropic");
    assert.equal(selectProvider(easyReq, { ANTHROPIC_API_KEY: "sk-ant-test-123456" }), null, "Claude is opt-in only");
  });

  it("supports explicit mock and none, and refuses a provider whose key is missing", () => {
    assert.equal(selectProvider(easyReq, { AI_PROVIDER: "mock" })?.id, "mock");
    assert.equal(selectProvider(easyReq, { AI_PROVIDER: "none", GEMINI_API_KEY: FAKE_KEY }), null);
    assert.equal(selectProvider(easyReq, { AI_PROVIDER: "gemini" }), null);
    assert.equal(selectProvider(easyReq, { AI_PROVIDER: "anthropic" }), null);
  });

  it("never leaks the key through the status endpoint", () => {
    const status = providerStatus({ GEMINI_API_KEY: FAKE_KEY });
    assert.equal(status.provider, "gemini");
    assert.ok(!JSON.stringify(status).includes(FAKE_KEY));
  });
});

describe("Gemini response parsing", () => {
  it("parses bare, fenced and prose-wrapped JSON", () => {
    assert.deepEqual(parseModelJson('{"a":1}'), { a: 1 });
    assert.deepEqual(parseModelJson('```json\n{"a":1}\n```'), { a: 1 });
    assert.deepEqual(parseModelJson('Here you go: {"a":{"b":2}} enjoy'), { a: { b: 2 } });
  });

  it("rejects text that is not JSON", () => {
    assert.throws(() => parseModelJson("I cannot design that."), /not valid JSON/);
  });
});

describe("Gemini session", () => {
  it("requests structured JSON with the draft schema and the system prompt", async () => {
    const { client, calls } = fakeClient([geminiResponse(level1Json())]);
    const session = createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "gemini-test", client, sleep: noSleep });
    const turn = await session.next();
    assert.equal((turn.draft as { name: string }).name, "The Forgotten Garden");
    const cfg = calls[0].config!;
    assert.equal(calls[0].model, "gemini-test");
    assert.equal(cfg.responseMimeType, "application/json");
    assert.ok(cfg.responseJsonSchema && typeof cfg.responseJsonSchema === "object");
    assert.equal(cfg.systemInstruction, prompt.system);
  });

  it("continues the same conversation for repair feedback", async () => {
    const { client, calls } = fakeClient([geminiResponse('{"name":"broken"}'), geminiResponse(level1Json())]);
    const session = createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "m", client, sleep: noSleep });
    await session.next();
    await session.next("Fix the bridge.");
    const contents = calls[1].contents as { role: string; parts: { text: string }[] }[];
    assert.deepEqual(contents.map((c) => c.role), ["user", "model", "user"]);
    assert.equal(contents[2].parts[0].text, "Fix the bridge.");
  });

  it("retries rate limits, then succeeds", async () => {
    const { client, calls } = fakeClient([new ApiError({ message: "quota", status: 429 }), geminiResponse(level1Json())]);
    const session = createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "m", client, sleep: noSleep });
    await session.next();
    assert.equal(calls.length, 2);
  });

  it("maps API errors to Architect errors", async () => {
    const cases: [ApiError, ArchitectUnavailableError["reason"], RegExp?][] = [
      [new ApiError({ message: "quota", status: 429 }), "unavailable", /rate limit/],
      [new ApiError({ message: "API key not valid. Please pass a valid API key.", status: 400 }), "unconfigured"],
      [new ApiError({ message: "denied", status: 403 }), "unconfigured"],
      [new ApiError({ message: "models/x is not found", status: 404 }), "unavailable", /GEMINI_MODEL/],
      [new ApiError({ message: "boom", status: 500 }), "unavailable"],
    ];
    for (const [err, reason, pattern] of cases) {
      const { client } = fakeClient([err, err, err]);
      const session = createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "m", client, sleep: noSleep });
      await assert.rejects(session.next(), (e: unknown) => {
        assert.ok(e instanceof ArchitectUnavailableError, `status ${err.status}`);
        assert.equal(e.reason, reason, `status ${err.status}`);
        if (pattern) assert.match(e.message, pattern);
        assert.ok(!e.message.includes(FAKE_KEY));
        return true;
      });
    }
  });

  it("treats safety blocks as refusals and truncation as a retryable error", async () => {
    const blocked = fakeClient([geminiResponse("", FinishReason.SAFETY)]);
    await assert.rejects(
      createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "m", client: blocked.client, sleep: noSleep }).next(),
      (e: unknown) => e instanceof ArchitectUnavailableError && e.reason === "refused",
    );
    const cut = fakeClient([geminiResponse('{"name":"half', FinishReason.MAX_TOKENS)]);
    await assert.rejects(
      createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "m", client: cut.client, sleep: noSleep }).next(),
      (e: unknown) => e instanceof Error && !(e instanceof ArchitectUnavailableError) && /ran out of room/.test(e.message),
    );
  });

  it("fails over to the next model when the primary is overloaded, and reports which model answered", async () => {
    const overloaded = new ApiError({ message: "high demand", status: 503 });
    const deadline = new ApiError({ message: "Deadline expired", status: 504 });
    const { client, calls } = fakeClient([overloaded, overloaded, deadline, geminiResponse(level1Json()), geminiResponse(level1Json())]);
    const session = createGeminiSession(prompt, {
      apiKey: FAKE_KEY,
      model: "primary",
      fallbackModels: ["second", "third"],
      client,
      sleep: noSleep,
    });
    const turn = await session.next();
    assert.deepEqual(calls.map((c) => c.model), ["primary", "primary", "second", "third"]);
    assert.equal(turn.model, "third");
    await session.next("again");
    assert.equal(calls[4].model, "third", "sticks with the model that worked");
  });

  it("does not fail over on a rejected key", async () => {
    const { client, calls } = fakeClient([new ApiError({ message: "denied", status: 403 })]);
    const session = createGeminiSession(prompt, { apiKey: FAKE_KEY, model: "a", fallbackModels: ["b"], client, sleep: noSleep });
    await assert.rejects(session.next(), (e: unknown) => e instanceof ArchitectUnavailableError && e.reason === "unconfigured");
    assert.equal(calls.length, 1);
  });

  it("refuses to start without a key", () => {
    assert.throws(() => createGeminiSession(prompt, { apiKey: "", model: "m" }), ArchitectUnavailableError);
  });
});

describe("full pipeline through providers", () => {
  it("validates a Gemini draft with Zod, the rules and the solver before accepting it", async () => {
    // First reply is malformed (missing fields), second is a valid level.
    const { client } = fakeClient([geminiResponse('```json\n{"name":"oops"}\n```'), geminiResponse(level1Json())]);
    const res = await generateLevel(easyReq, {
      createSession: (p) => createGeminiSession(p, { apiKey: FAKE_KEY, model: "gemini-test", client, sleep: noSleep }),
      provider: { id: "gemini", label: "Gemini", model: "gemini-test" },
    });
    assert.equal(res.ok, true);
    assert.equal(res.source, "architect");
    assert.equal(res.provider?.id, "gemini");
    assert.equal(res.attempts[0].stage, "schema");
    assert.ok(res.stats && res.stats.moves > 0, "solver produced a solution");
    assert.equal(res.level.parMoves, getLevel("w1-forgotten-garden").parMoves);
  });

  it("falls back to a verified level when Gemini is rate limited throughout", async () => {
    const err = new ApiError({ message: "quota", status: 429 });
    const { client } = fakeClient([err, err, err]);
    const res = await generateLevel(easyReq, {
      createSession: (p) => createGeminiSession(p, { apiKey: FAKE_KEY, model: "m", client, sleep: noSleep }),
    });
    assert.equal(res.source, "fallback");
    assert.match(res.fallbackReason ?? "", /unavailable/);
  });

  it("runs the mock provider through the same validation", async () => {
    const mock = selectProvider(easyReq, { AI_PROVIDER: "mock" })!;
    const res = await generateLevel(easyReq, { createSession: mock.createSession, provider: mock });
    assert.equal(res.ok, true);
    assert.equal(res.provider?.id, "mock");
    assert.match(res.level.name, /\(mock\)/);
  });
});

describe("secret redaction", () => {
  it("removes configured keys and Google-style keys from text", () => {
    const text = `failed with key ${FAKE_KEY} and AIzaSyAnotherLookingKey_abcdefghij123`;
    const out = redactSecrets(text, { GEMINI_API_KEY: FAKE_KEY });
    assert.ok(!out.includes(FAKE_KEY));
    assert.ok(!out.includes("AIzaSyAnother"));
  });
});
