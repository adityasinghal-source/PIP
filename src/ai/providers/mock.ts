import { getLevel, LEVEL_SOURCES } from "@/game/levels";
import type { GenerationRequest } from "@/schemas/generation-schema";
import type { ModelSession } from "../architect";
import { levelToDraft } from "../convert";

/**
 * Offline mock "model" for development and demos without an API key
 * (AI_PROVIDER=mock). It does NOT design anything: it replays verified
 * campaign levels as drafts, nearest difficulty first, moving to the next one
 * whenever the validator sends repair feedback. That exercises the full
 * validate → repair → accept/fallback pipeline with zero network calls.
 * Results are labelled "Mock" in the Workshop so they are never mistaken for AI output.
 */
const ORDER: Record<GenerationRequest["difficulty"], string[]> = {
  easy: ["easy", "medium", "hard"],
  medium: ["medium", "hard", "easy"],
  hard: ["hard", "medium", "easy"],
};

export function createMockSession(req: GenerationRequest): ModelSession {
  const queue = ORDER[req.difficulty].flatMap((d) => LEVEL_SOURCES.filter((l) => l.difficulty === d).map((l) => l.id));
  let i = 0;
  return {
    async next() {
      const id = queue[Math.min(i, queue.length - 1)];
      i++;
      const level = getLevel(id);
      return { draft: { ...levelToDraft(level, "Mock generator: a verified campaign layout replayed without AI."), name: `${level.name} (mock)` } };
    },
  };
}
