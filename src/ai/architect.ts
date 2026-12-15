import { getLevel, LEVEL_SOURCES } from "@/game/levels";
import type { GenerationRequest } from "@/schemas/generation-schema";
import type { Level } from "@/schemas/level-schema";
import { difficultyTarget, type DifficultyTarget } from "./difficulty";
import type { ProviderId } from "./providers/types";
import { buildPrompt, buildRepairPrompt, type PromptParts } from "./prompts";
import { retrieveKnowledge } from "./rag";
import { validateDraft, type SolutionStats, type ValidationStage } from "./validation";

/**
 * The Architect's generation workflow (CLAUDE.md §6):
 *   requirements -> retrieve knowledge -> prompt the model -> structured JSON
 *   -> validate (schema, rules, solver, difficulty) -> repair & retry
 *   -> accept, or fall back to a verified predefined level.
 *
 * The model is behind the ModelSession interface so the whole pipeline can be
 * tested without network access, and so the AI never touches game state: it
 * only ever hands back data, which this module validates.
 */

export interface ModelTurn {
  /** Parsed JSON from the model (unknown until validated). */
  draft: unknown;
  /** The model that actually answered, if the provider failed over to another one. */
  model?: string;
}

export interface ModelSession {
  /** First call sends the prompt; later calls send repair feedback in the same conversation. */
  next(feedback?: string): Promise<ModelTurn>;
}

export type ModelSessionFactory = (prompt: PromptParts) => ModelSession;

/** Errors from the model layer that mean "stop trying, use the fallback". */
export class ArchitectUnavailableError extends Error {
  constructor(
    message: string,
    public readonly reason: "unconfigured" | "unavailable" | "refused" | "timeout",
  ) {
    super(message);
  }
}

export interface AttemptReport {
  attempt: number;
  ok: boolean;
  stage?: ValidationStage | "model";
  errors: string[];
  ms: number;
  /** Model that produced this attempt's draft, when the provider reports it. */
  model?: string;
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  model: string;
}

export interface GenerationResult {
  ok: boolean;
  source: "architect" | "fallback";
  /** Which LLM provider produced (or tried to produce) the level; null when none is configured. */
  provider: ProviderInfo | null;
  level: Level;
  stats: SolutionStats | null;
  warnings: string[];
  attempts: AttemptReport[];
  knowledgeUsed: { id: string; title: string; kind: string }[];
  examplesUsed: string[];
  target: DifficultyTarget;
  /** Player-facing explanation when the fallback was used. */
  fallbackReason?: string;
  designNotes?: string;
  ms: number;
}

export interface GenerateOptions {
  createSession: ModelSessionFactory;
  provider?: ProviderInfo | null;
  maxAttempts?: number;
  /** Overall time budget in ms; no new attempt starts after it. */
  deadlineMs?: number;
  /** Override the id (tests). */
  id?: string;
  now?: () => number;
  /** Called as each attempt starts and when a draft is rejected (drives streamed progress). */
  onProgress?: (event: ArchitectProgress) => void;
}

/** Why a draft was sent back: a validation stage, or "model" for a garbled reply. */
export type RejectionStage = NonNullable<AttemptReport["stage"]>;

/** Progress events the API streams to the Workshop while a generation runs. */
export type ArchitectProgress =
  | { type: "attempt"; attempt: number; maxAttempts: number }
  | { type: "rejected"; attempt: number; stage: RejectionStage; model?: string };

/** A verified campaign level of the same difficulty, used when generation fails. */
export function fallbackLevel(req: GenerationRequest): Level {
  const src = LEVEL_SOURCES.find((l) => l.difficulty === req.difficulty) ?? LEVEL_SOURCES[0];
  return getLevel(src.id);
}

function friendlyReason(err: ArchitectUnavailableError): string {
  switch (err.reason) {
    case "unconfigured":
      return "The Architect isn't connected to an AI model on this server yet.";
    case "timeout":
      return "The Architect took too long to answer.";
    case "refused":
      return "The Architect declined that request.";
    default:
      return "The Architect is unavailable right now.";
  }
}

function newLevelId(now: number): string {
  return `ai-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function generateLevel(req: GenerationRequest, opts: GenerateOptions): Promise<GenerationResult> {
  const now = opts.now ?? Date.now;
  const started = now();
  const maxAttempts = opts.maxAttempts ?? 3;
  const deadline = started + (opts.deadlineMs ?? 170_000);
  const id = opts.id ?? newLevelId(started);

  const retrieval = retrieveKnowledge(req);
  const target = difficultyTarget(req);
  const prompt = buildPrompt(req, retrieval, target);
  const attempts: AttemptReport[] = [];
  const base = {
    provider: opts.provider ?? null,
    knowledgeUsed: retrieval.entries.map((e) => ({ id: e.id, title: e.title, kind: e.kind })),
    examplesUsed: retrieval.examples.map((e) => e.levelId),
    target,
  };

  const fallback = (reason: string): GenerationResult => ({
    ok: false,
    source: "fallback",
    level: fallbackLevel(req),
    stats: null,
    warnings: [],
    attempts,
    fallbackReason: reason,
    ms: now() - started,
    ...base,
  });

  let session: ModelSession;
  try {
    session = opts.createSession(prompt);
  } catch (err) {
    return fallback(err instanceof ArchitectUnavailableError ? friendlyReason(err) : "The Architect could not start.");
  }

  // A listener must never be able to break generation.
  const emit = (event: ArchitectProgress) => {
    try {
      opts.onProgress?.(event);
    } catch {
      /* ignore */
    }
  };

  let feedback: string | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1 && now() > deadline) {
      return fallback("The Architect ran out of time before finding a valid design.");
    }
    emit({ type: "attempt", attempt, maxAttempts });
    const t0 = now();
    let turn: ModelTurn;
    try {
      turn = await session.next(feedback);
    } catch (err) {
      attempts.push({ attempt, ok: false, stage: "model", errors: [err instanceof Error ? err.message : String(err)], ms: now() - t0 });
      if (err instanceof ArchitectUnavailableError) return fallback(friendlyReason(err));
      emit({ type: "rejected", attempt, stage: "model" });
      // A malformed reply is worth another try with feedback.
      feedback = buildRepairPrompt("schema", ["Your reply was not valid JSON for the level schema. Return only the level JSON."]);
      continue;
    }

    const result = validateDraft(turn.draft, req, id);
    if (result.ok) {
      attempts.push({ attempt, ok: true, errors: [], ms: now() - t0, model: turn.model });
      const notes = (turn.draft as { designNotes?: unknown }).designNotes;
      return {
        ok: true,
        source: "architect",
        level: result.level,
        stats: result.stats,
        warnings: result.warnings,
        attempts,
        designNotes: typeof notes === "string" ? notes.slice(0, 300) : undefined,
        ms: now() - started,
        ...base,
        // Report the model that actually designed the level (it may be a failover model).
        provider: base.provider && turn.model ? { ...base.provider, model: turn.model } : base.provider,
      };
    }
    attempts.push({ attempt, ok: false, stage: result.stage, errors: result.errors, ms: now() - t0, model: turn.model });
    emit({ type: "rejected", attempt, stage: result.stage, model: turn.model });
    feedback = buildRepairPrompt(result.stage, result.errors);
  }

  return fallback(`None of the Architect's ${maxAttempts} designs passed validation.`);
}
