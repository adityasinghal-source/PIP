import { ApiError, FinishReason, GoogleGenAI, type Content, type GenerateContentParameters, type GenerateContentResponse } from "@google/genai";
import { levelDraftJsonSchema } from "@/schemas/generation-schema";
import { ArchitectUnavailableError, type ModelSession, type ModelTurn } from "../architect";
import type { PromptParts } from "../prompts";
import { redactSecrets } from "./redact";

/**
 * Gemini adapter for the Architect (server-only).
 *
 * Uses structured JSON output: responseMimeType "application/json" plus the
 * draft's JSON Schema, so Gemini can only answer with level data. The reply is
 * still treated as untrusted: it is parsed here and then fully validated
 * (Zod, game rules, BFS solver) by the provider-independent pipeline.
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
/**
 * Models tried, in order, when the primary is overloaded or times out
 * (override with GEMINI_FALLBACK_MODELS, comma-separated; empty to disable).
 */
export const DEFAULT_GEMINI_FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];
// The API itself gives up with a 504 after about a minute, so don't wait longer than that.
const REQUEST_TIMEOUT_MS = 75_000;
const MAX_OUTPUT_TOKENS = 32_768;
/** Extra tries on the same model for a brief overload before failing over to the next model. */
const TRANSIENT_RETRIES = 1;

/** The slice of the SDK client we use; lets tests inject a fake. */
export interface GeminiClientLike {
  models: { generateContent(params: GenerateContentParameters): Promise<GenerateContentResponse> };
}

export interface GeminiSessionOptions {
  apiKey: string;
  model: string;
  /** Tried in order if the current model is overloaded, rate limited or times out. */
  fallbackModels?: string[];
  client?: GeminiClientLike;
  /** Delay function for retry backoff (tests pass a no-op). */
  sleep?: (ms: number) => Promise<void>;
}

const BLOCKED_FINISH = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.BLOCKLIST,
  FinishReason.SPII,
  FinishReason.RECITATION,
]);

/**
 * Pull a JSON object out of model text. Structured output should give bare
 * JSON, but tolerate code fences or stray prose rather than failing outright.
 */
export function parseModelJson(text: string): unknown {
  const trimmed = text.trim();
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(unfenced.slice(start, end + 1));
      } catch {
        // fall through
      }
    }
    throw new Error("Gemini's reply was not valid JSON.");
  }
}

/** Map SDK / network failures onto the Architect's error vocabulary. */
export function mapGeminiError(err: unknown): Error {
  if (err instanceof ArchitectUnavailableError) return err;
  if (err instanceof ApiError) {
    const msg = redactSecrets(err.message ?? "").slice(0, 200);
    if (err.status === 401 || err.status === 403 || (err.status === 400 && /api[ _-]?key/i.test(msg))) {
      return new ArchitectUnavailableError("The server's Gemini API key was rejected.", "unconfigured");
    }
    if (err.status === 429) return new ArchitectUnavailableError("Gemini is rate limiting requests right now.", "unavailable");
    if (err.status === 404) {
      return new ArchitectUnavailableError("The configured Gemini model was not found. Check GEMINI_MODEL.", "unavailable");
    }
    if (err.status === 408 || err.status === 504) return new ArchitectUnavailableError("Gemini took too long to answer.", "timeout");
    if (err.status >= 500) return new ArchitectUnavailableError(`Gemini is having trouble (${err.status}).`, "unavailable");
    return new ArchitectUnavailableError(`Gemini rejected the request (${err.status}): ${msg}`, "unavailable");
  }
  if (err instanceof Error && (err.name === "AbortError" || /timed? ?out/i.test(err.message))) {
    return new ArchitectUnavailableError("Gemini took too long to answer.", "timeout");
  }
  return new ArchitectUnavailableError("Could not reach Gemini.", "unavailable");
}

function isTransient(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 429 || err.status === 503);
}

/** Errors where a different model may well succeed (capacity, quota, deadline), as opposed to a bad key or request. */
function shouldFailOver(err: unknown): boolean {
  if (err instanceof ApiError) return [404, 408, 429, 500, 502, 503, 504].includes(err.status);
  return err instanceof Error && (err.name === "AbortError" || /timed? ?out|aborted/i.test(err.message));
}

/**
 * Turn a Gemini response into a draft, appending the model's turn to the
 * conversation so repair feedback continues the same chat.
 */
export function interpretGeminiResponse(res: GenerateContentResponse, contents: Content[]): ModelTurn {
  if (res.promptFeedback?.blockReason) {
    throw new ArchitectUnavailableError("Gemini declined the request.", "refused");
  }
  const candidate = res.candidates?.[0];
  const finish = candidate?.finishReason;
  if (finish && BLOCKED_FINISH.has(finish)) {
    throw new ArchitectUnavailableError("Gemini declined the request.", "refused");
  }
  const text = res.text;
  // Keep the model's own content (including any thought signatures) in the history.
  contents.push(candidate?.content ?? { role: "model", parts: [{ text: text ?? "" }] });
  if (finish === FinishReason.MAX_TOKENS) throw new Error("Gemini ran out of room before finishing the level.");
  if (!text || !text.trim()) throw new Error("Gemini returned an empty reply.");
  return { draft: parseModelJson(text) };
}

export function createGeminiSession(prompt: PromptParts, opts: GeminiSessionOptions): ModelSession {
  if (!opts.apiKey && !opts.client) {
    throw new ArchitectUnavailableError("GEMINI_API_KEY is not configured on the server.", "unconfigured");
  }
  const ai: GeminiClientLike = opts.client ?? new GoogleGenAI({ apiKey: opts.apiKey, httpOptions: { timeout: REQUEST_TIMEOUT_MS } });
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const contents: Content[] = [{ role: "user", parts: [{ text: prompt.user }] }];
  const models = [opts.model, ...(opts.fallbackModels ?? []).filter((m) => m && m !== opts.model)];
  // Once a model fails over, the rest of the session sticks with the one that works.
  let modelIndex = 0;

  return {
    async next(feedback?: string): Promise<ModelTurn> {
      if (feedback) contents.push({ role: "user", parts: [{ text: feedback }] });
      let res: GenerateContentResponse | null = null;
      for (let attempt = 0; ; attempt++) {
        try {
          res = await ai.models.generateContent({
            model: models[modelIndex],
            contents,
            config: {
              systemInstruction: prompt.system,
              responseMimeType: "application/json",
              responseJsonSchema: levelDraftJsonSchema(),
              maxOutputTokens: MAX_OUTPUT_TOKENS,
            },
          });
          break;
        } catch (err) {
          if (isTransient(err) && attempt < TRANSIENT_RETRIES) {
            await sleep(1500 * (attempt + 1) ** 2);
            continue;
          }
          if (shouldFailOver(err) && modelIndex < models.length - 1) {
            modelIndex++;
            attempt = -1; // fresh retry budget for the next model
            continue;
          }
          throw mapGeminiError(err);
        }
      }
      return { ...interpretGeminiResponse(res, contents), model: models[modelIndex] };
    },
  };
}
