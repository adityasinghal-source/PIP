import type { GameState } from "@/game/engine/rules";

/**
 * Canonical key for the parts of the game state that affect what moves are
 * possible: Pip's cell, switch states, block positions (and optionally gears).
 * Facing, move count and lives never change reachability, so they are excluded.
 */
export function solverKey(state: GameState, includeGears: boolean): string {
  const sw = Object.keys(state.switches)
    .sort()
    .map((id) => (state.switches[id] ? "1" : "0"))
    .join("");
  const blocks = Object.keys(state.blocks)
    .sort()
    .map((id) => `${id}@${state.blocks[id].x},${state.blocks[id].z}`)
    .join(";");
  const gears = includeGears ? [...state.collected].sort().join(",") : "";
  return `${state.pip.x},${state.pip.z}|${sw}|${blocks}|${gears}`;
}
