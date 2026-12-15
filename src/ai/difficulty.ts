import type { GenerationRequest, Performance } from "@/schemas/generation-schema";

/**
 * Concrete, checkable targets for each difficulty, nudged by how the player
 * has been doing. The validator enforces the minimums, so "hard" can't come
 * back as a two-step stroll.
 */
export interface DifficultyTarget {
  minMoves: number;
  maxMoves: number;
  /** Minimum lever pulls + crate pushes on the optimal solution. */
  minInteractions: number;
  maxTiles: number;
  /** Plain-language adjustment the prompt and UI can show. */
  adaptation: string;
}

const BASE: Record<GenerationRequest["difficulty"], Omit<DifficultyTarget, "adaptation">> = {
  easy: { minMoves: 8, maxMoves: 22, minInteractions: 1, maxTiles: 44 },
  medium: { minMoves: 15, maxMoves: 38, minInteractions: 2, maxTiles: 56 },
  hard: { minMoves: 22, maxMoves: 55, minInteractions: 3, maxTiles: 70 },
};

/** How much to stretch or ease the puzzle based on past play: -1 (ease) .. +1 (stretch). */
export function skillSignal(p: Performance | undefined): number {
  if (!p || p.levelsCompleted === 0) return 0;
  let s = 0;
  s += (p.avgStars - 2) * 0.35; // 3 stars on average pushes up, 1 star pulls down
  s += p.avgMovesOverPar <= 0 ? 0.25 : -Math.min(0.5, p.avgMovesOverPar / 20);
  s += (p.gearRate - 0.5) * 0.4;
  s += Math.min(0.2, p.levelsCompleted * 0.05);
  return Math.max(-1, Math.min(1, s));
}

export function difficultyTarget(req: GenerationRequest): DifficultyTarget {
  const base = BASE[req.difficulty];
  const s = skillSignal(req.performance);
  const scale = 1 + s * 0.25;
  let adaptation = "No play history yet, so this uses the standard difficulty.";
  if (s > 0.25) adaptation = "You've been solving puzzles efficiently, so this one asks for a few more steps.";
  else if (s < -0.25) adaptation = "Recent puzzles took a while, so this one is a little gentler.";
  else if (req.performance && req.performance.levelsCompleted > 0) adaptation = "Pitched right at your current level.";
  return {
    minMoves: Math.max(6, Math.round(base.minMoves * scale)),
    maxMoves: Math.round(base.maxMoves * scale),
    minInteractions: base.minInteractions + (s > 0.5 && req.difficulty !== "easy" ? 1 : 0),
    maxTiles: base.maxTiles,
    adaptation,
  };
}
