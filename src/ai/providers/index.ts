import type { GenerationRequest } from "@/schemas/generation-schema";
import { createClaudeSession, DEFAULT_ANTHROPIC_MODEL } from "./anthropic";
import { createGeminiSession, DEFAULT_GEMINI_FALLBACK_MODELS, DEFAULT_GEMINI_MODEL } from "./gemini";
import { createMockSession } from "./mock";
import type { ArchitectProvider, EnvLike, ProviderId } from "./types";

export type { ArchitectProvider, ProviderId } from "./types";

/**
 * Pick the Architect's LLM provider from server environment variables.
 *
 *   AI_PROVIDER=gemini | anthropic | mock | none   (optional, explicit choice)
 *   GEMINI_API_KEY, GEMINI_MODEL                  (Gemini: the default real provider)
 *   ANTHROPIC_API_KEY, ANTHROPIC_MODEL            (Claude: opt-in via AI_PROVIDER)
 *
 * With no AI_PROVIDER: Gemini if GEMINI_API_KEY is set, otherwise none, in which
 * case the Architect serves verified fallback levels. Returns null when no
 * provider is usable. Keys are only ever read here, on the server.
 */
export function selectProvider(req: GenerationRequest, env: EnvLike = process.env): ArchitectProvider | null {
  const choice = (env.AI_PROVIDER ?? "").trim().toLowerCase();
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const anthropicKey = env.ANTHROPIC_API_KEY?.trim() || env.ANTHROPIC_AUTH_TOKEN?.trim();

  const gemini = (): ArchitectProvider | null => {
    if (!geminiKey) return null;
    const model = env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
    const fallbackModels =
      env.GEMINI_FALLBACK_MODELS === undefined
        ? DEFAULT_GEMINI_FALLBACK_MODELS
        : env.GEMINI_FALLBACK_MODELS.split(",").map((m) => m.trim()).filter(Boolean);
    return {
      id: "gemini",
      label: "Gemini",
      model,
      createSession: (prompt) => createGeminiSession(prompt, { apiKey: geminiKey, model, fallbackModels }),
    };
  };
  const anthropic = (): ArchitectProvider | null => {
    if (!anthropicKey) return null;
    const model = env.ANTHROPIC_MODEL?.trim() || env.ARCHITECT_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL;
    return {
      id: "anthropic",
      label: "Claude",
      model,
      createSession: (prompt) => createClaudeSession(prompt, { model, effort: env.ARCHITECT_EFFORT }),
    };
  };
  const mock = (): ArchitectProvider => ({ id: "mock", label: "Mock generator", model: "mock", createSession: () => createMockSession(req) });

  switch (choice) {
    case "gemini":
      return gemini();
    case "anthropic":
    case "claude":
      return anthropic();
    case "mock":
      return mock();
    case "none":
    case "off":
      return null;
    default:
      return gemini();
  }
}

export interface ProviderStatus {
  provider: ProviderId | null;
  label: string | null;
  model: string | null;
}

/** Safe-to-share status for the Workshop: which provider and model, never any key. */
export function providerStatus(env: EnvLike = process.env): ProviderStatus {
  const p = selectProvider({ difficulty: "easy", theme: "garden", mechanics: ["bridge"] }, env);
  return { provider: p?.id ?? null, label: p?.label ?? null, model: p?.model ?? null };
}
