import { DIRS } from "@/game/engine/grid";
import { buildLevelIndex, type LevelIndex } from "@/game/engine/level-index";
import { createInitialState, toggleSwitch, tryStep, type GameState } from "@/game/engine/rules";
import type { Dir, Level } from "@/schemas/level-schema";
import { solverKey } from "./state";

export type SolverAction = { type: "move"; dir: Dir } | { type: "toggle" };

export interface SolveResult {
  solvable: boolean;
  /** Shortest action sequence (each step, push or toggle counts as one move). */
  actions: SolverAction[];
  explored: number;
  /** True when the search hit the node limit before finishing. */
  truncated: boolean;
  /** When unsolvable: every cell Pip stood on in any explored state ("x,z" keys). */
  reachable?: string[];
}

export interface SolveOptions {
  /** Require every gear to be collected before reaching the exit. */
  collectAllGears?: boolean;
  maxNodes?: number;
}

/**
 * Breadth-first search over the full puzzle state (Pip, switches, blocks).
 * A level is valid only if this finds a legal action sequence to the exit.
 * Dangerous moves (falls, zaps) are never part of a solution.
 */
export function solveLevel(level: Level, opts: SolveOptions = {}): SolveResult {
  const idx = buildLevelIndex(level);
  return solveFrom(idx, createInitialState(level), opts);
}

export function solveFrom(idx: LevelIndex, initial: GameState, opts: SolveOptions = {}): SolveResult {
  const includeGears = !!opts.collectAllGears;
  const totalGears = idx.level.gears.length;
  const maxNodes = opts.maxNodes ?? 250_000;

  type Node = { state: GameState; parent: number; action: SolverAction | null };
  const nodes: Node[] = [{ state: initial, parent: -1, action: null }];
  const seen = new Set<string>([solverKey(initial, includeGears)]);
  let head = 0;

  const isGoal = (s: GameState) =>
    s.status === "won" && (!includeGears || s.collected.length >= totalGears);

  while (head < nodes.length) {
    if (nodes.length > maxNodes) {
      return { solvable: false, actions: [], explored: nodes.length, truncated: true };
    }
    const current = nodes[head];
    const parentIndex = head;
    head++;

    const candidates: { action: SolverAction; state: GameState | null }[] = DIRS.map((dir) => ({
      action: { type: "move", dir } as SolverAction,
      state: tryStep(idx, current.state, dir, { allowPush: true, allowDanger: false })?.state ?? null,
    }));
    candidates.push({ action: { type: "toggle" }, state: toggleSwitch(idx, current.state)?.state ?? null });

    for (const { action, state } of candidates) {
      if (!state) continue;
      // A won state that misses gears is a dead end when gears are required.
      if (state.status === "won" && !isGoal(state)) continue;
      const key = solverKey(state, includeGears);
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ state, parent: parentIndex, action });
      if (isGoal(state)) {
        return { solvable: true, actions: rebuild(nodes, nodes.length - 1), explored: nodes.length, truncated: false };
      }
    }
  }
  const reachable = [...new Set(nodes.map((n) => `${n.state.pip.x},${n.state.pip.z}`))];
  return { solvable: false, actions: [], explored: nodes.length, truncated: false, reachable };
}

function rebuild(nodes: { parent: number; action: SolverAction | null }[], end: number): SolverAction[] {
  const actions: SolverAction[] = [];
  let i = end;
  while (nodes[i].parent !== -1) {
    actions.push(nodes[i].action!);
    i = nodes[i].parent;
  }
  return actions.reverse();
}
