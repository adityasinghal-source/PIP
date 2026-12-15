import type { Cell, Dir } from "@/schemas/level-schema";
import { cellKey, DIRS, sameCell, step } from "./grid";
import type { LevelIndex } from "./level-index";
import { tryStep, type GameState } from "./rules";

/**
 * Breadth-first search over Pip's position for tap-to-move.
 *
 * During a walk only Pip moves (no pushes, no toggles), so the only state that
 * changes is Pip's own cell — which can still matter, because standing on a
 * pressure plate may hold a bridge open. `tryStep` evaluates every move with
 * Pip at the new cell, so a path never walks onto a bridge that would retract.
 *
 * The exit portal is only ever the final cell of a path (walking through it
 * would end the level early).
 */
export function findPath(idx: LevelIndex, state: GameState, target: Cell): Dir[] | null {
  if (sameCell(state.pip, target)) return [];
  const startKey = cellKey(state.pip.x, state.pip.z);
  const prev = new Map<string, { from: string; dir: Dir }>();
  const states = new Map<string, GameState>([[startKey, state]]);
  const queue: string[] = [startKey];
  const targetKey = cellKey(target.x, target.z);

  while (queue.length > 0) {
    const k = queue.shift()!;
    const s = states.get(k)!;
    for (const d of DIRS) {
      const res = tryStep(idx, s, d, { allowPush: false, allowDanger: false });
      if (!res) continue;
      const n = res.state.pip;
      const nk = cellKey(n.x, n.z);
      if (states.has(nk)) continue;
      prev.set(nk, { from: k, dir: d });
      if (nk === targetKey) return reconstruct(prev, startKey, nk);
      // Do not route through the exit; keep going only on ordinary cells.
      if (res.state.status !== "playing") continue;
      states.set(nk, res.state);
      queue.push(nk);
    }
  }
  return null;
}

function reconstruct(prev: Map<string, { from: string; dir: Dir }>, start: string, end: string): Dir[] {
  const dirs: Dir[] = [];
  let cur = end;
  while (cur !== start) {
    const p = prev.get(cur)!;
    dirs.push(p.dir);
    cur = p.from;
  }
  return dirs.reverse();
}

/** All cells Pip can currently walk to (used for the reachable-tile overlay). */
export function reachableCells(idx: LevelIndex, state: GameState): Set<string> {
  const startKey = cellKey(state.pip.x, state.pip.z);
  const seen = new Set<string>([startKey]);
  const states: GameState[] = [state];
  while (states.length > 0) {
    const s = states.shift()!;
    for (const d of DIRS) {
      const res = tryStep(idx, s, d, { allowPush: false, allowDanger: false });
      if (!res) continue;
      const nk = cellKey(res.state.pip.x, res.state.pip.z);
      if (seen.has(nk)) continue;
      seen.add(nk);
      if (res.state.status === "playing") states.push(res.state);
    }
  }
  return seen;
}

/** Follow a list of directions from a cell. */
export function walk(from: Cell, dirs: readonly Dir[]): Cell {
  return dirs.reduce<Cell>((c, d) => step(c, d), from);
}
