import type { ModelSessionFactory } from "../architect";

/**
 * An LLM provider for the Architect. Every provider produces the same thing:
 * a ModelSession that returns unvalidated JSON drafts. Validation, the solver,
 * repair and fallback are provider-independent and live in architect.ts.
 */
export type ProviderId = "gemini" | "anthropic" | "mock";

export interface ArchitectProvider {
  id: ProviderId;
  /** Player-facing name, e.g. "Gemini". */
  label: string;
  /** Model identifier, shown in the Workshop. */
  model: string;
  createSession: ModelSessionFactory;
}

/** Minimal view of process.env so selection can be tested without touching the real environment. */
export type EnvLike = Record<string, string | undefined>;
