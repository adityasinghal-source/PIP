import { cellKey } from "@/game/engine/grid";
import type { LevelIndex } from "@/game/engine/level-index";
import { standHeight, surfaceAt, type GameState } from "@/game/engine/rules";
import type { Cell } from "@/schemas/level-schema";

/** Y at which something stands in a cell, falling back to the nominal height of a missing floor. */
export function standY(idx: LevelIndex, state: GameState, c: Cell): number {
  const s = surfaceAt(idx, state, c.x, c.z);
  if (s) return standHeight(s);
  const k = cellKey(c.x, c.z);
  const b = idx.bridgeCells.get(k);
  if (b) return b.bridge.h;
  const t = idx.tiles.get(k);
  return t ? t.h : 0;
}

/** Nominal floor height of a cell, independent of mechanism state. */
export function floorY(idx: LevelIndex, c: Cell): number {
  const k = cellKey(c.x, c.z);
  const t = idx.tiles.get(k);
  if (t) return t.kind === "stairs" ? t.h + 0.5 : t.h;
  const b = idx.bridgeCells.get(k);
  return b ? b.bridge.h : 0;
}
