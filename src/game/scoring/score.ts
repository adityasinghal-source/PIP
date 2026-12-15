/**
 * Scoring rules (CLAUDE.md §4):
 *  - completion: 100
 *  - each gear: 25
 *  - efficiency: up to 50, losing 5 points per move over par
 */
export const COMPLETION_POINTS = 100;
export const GEAR_POINTS = 25;
export const MAX_EFFICIENCY_BONUS = 50;
export const EFFICIENCY_PENALTY_PER_MOVE = 5;

export interface ScoreBreakdown {
  completion: number;
  gears: number;
  gearCount: number;
  efficiency: number;
  total: number;
  moves: number;
  par: number;
  stars: 1 | 2 | 3;
}

export function efficiencyBonus(moves: number, par: number): number {
  const over = Math.max(0, moves - par);
  return Math.max(0, MAX_EFFICIENCY_BONUS - over * EFFICIENCY_PENALTY_PER_MOVE);
}

export function scoreLevel(moves: number, par: number, gearCount: number, totalGears: number): ScoreBreakdown {
  const gears = gearCount * GEAR_POINTS;
  const efficiency = efficiencyBonus(moves, par);
  const allGears = gearCount >= totalGears;
  const stars: 1 | 2 | 3 = allGears && efficiency >= 30 ? 3 : allGears || efficiency >= 30 ? 2 : 1;
  return {
    completion: COMPLETION_POINTS,
    gears,
    gearCount,
    efficiency,
    total: COMPLETION_POINTS + gears + efficiency,
    moves,
    par,
    stars,
  };
}
