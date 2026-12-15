import type { Bridge, Cell, Dir, Hazard, Level } from "@/schemas/level-schema";
import { cellKey, OPPOSITE, sameCell, step } from "./grid";
import type { LevelIndex } from "./level-index";

/**
 * Pure puzzle rules. No rendering, no React, no timing — just
 * (level, state, action) -> new state. The solver and the store both use this.
 */

export const MAX_LIVES = 3;

export type GameStatus = "playing" | "won" | "lost";

export interface GameState {
  pip: Cell;
  facing: Dir;
  switches: Record<string, boolean>;
  blocks: Record<string, Cell>;
  collected: string[];
  moves: number;
  lives: number;
  status: GameStatus;
}

export type GameEvent =
  | { type: "step"; from: Cell; to: Cell }
  | { type: "push"; blockId: string; from: Cell; to: Cell }
  | { type: "blockFell"; blockId: string }
  | { type: "toggle"; switchId: string; on: boolean }
  | { type: "gear"; gearId: string }
  | { type: "lifeLost"; reason: "fall" | "zap"; at: Cell }
  | { type: "won" }
  | { type: "lost" };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export function createInitialState(level: Level): GameState {
  const switches: Record<string, boolean> = {};
  for (const s of level.switches) switches[s.id] = s.startsOn;
  const blocks: Record<string, Cell> = {};
  for (const b of level.blocks) blocks[b.id] = { x: b.x, z: b.z };
  return {
    pip: { x: level.start.x, z: level.start.z },
    facing: level.start.facing,
    switches,
    blocks,
    collected: [],
    moves: 0,
    lives: MAX_LIVES,
    status: "playing",
  };
}

// ---------------------------------------------------------------------------
// Derived mechanism state
// ---------------------------------------------------------------------------

export function blockAt(state: GameState, x: number, z: number): string | null {
  for (const id in state.blocks) {
    const b = state.blocks[id];
    if (b.x === x && b.z === z) return id;
  }
  return null;
}

export function isControllerActive(idx: LevelIndex, state: GameState, id: string): boolean {
  if (id in state.switches) return state.switches[id];
  const plate = idx.plates.get(id);
  if (plate) {
    if (state.pip.x === plate.x && state.pip.z === plate.z) return true;
    return blockAt(state, plate.x, plate.z) !== null;
  }
  return false;
}

function controllersSatisfied(
  idx: LevelIndex,
  state: GameState,
  ids: readonly string[],
  mode: "all" | "any",
): boolean {
  return mode === "all"
    ? ids.every((id) => isControllerActive(idx, state, id))
    : ids.some((id) => isControllerActive(idx, state, id));
}

export function isBridgeExtended(idx: LevelIndex, state: GameState, bridge: Bridge): boolean {
  const active = controllersSatisfied(idx, state, bridge.activatedBy, bridge.mode);
  return bridge.invert ? !active : active;
}

export function isHazardActive(idx: LevelIndex, state: GameState, hazard: Hazard): boolean {
  if (!hazard.disabledBy || hazard.disabledBy.length === 0) return true;
  return !controllersSatisfied(idx, state, hazard.disabledBy, "all");
}

export function isExitActive(idx: LevelIndex, state: GameState): boolean {
  const req = idx.level.exit.activatedBy;
  if (!req || req.length === 0) return true;
  return controllersSatisfied(idx, state, req, "all");
}

// ---------------------------------------------------------------------------
// Surfaces & connectivity
// ---------------------------------------------------------------------------

export interface Surface {
  /** Height of the low end (equal to the top for flat surfaces). */
  h: number;
  stairs: Dir | null;
}

/** The walkable surface at a cell, ignoring blocks, or null if Pip would fall. */
export function surfaceAt(idx: LevelIndex, state: GameState, x: number, z: number): Surface | null {
  const k = cellKey(x, z);
  const bridgeCell = idx.bridgeCells.get(k);
  if (bridgeCell) {
    return isBridgeExtended(idx, state, bridgeCell.bridge) ? { h: bridgeCell.bridge.h, stairs: null } : null;
  }
  const tile = idx.tiles.get(k);
  if (!tile || tile.kind === "water" || idx.blocked.has(k)) return null;
  if (tile.kind === "stairs") return { h: tile.h, stairs: tile.dir ?? null };
  return { h: tile.h, stairs: null };
}

/**
 * The height at which a surface meets its neighbour in direction `d`.
 * Stairs can only be entered/left along their axis; their sides are walls.
 */
export function edgeHeight(s: Surface, d: Dir): number | null {
  if (!s.stairs) return s.h;
  if (d === s.stairs) return s.h + 1;
  if (d === OPPOSITE[s.stairs]) return s.h;
  return null;
}

/** World-space Y for something standing at the centre of the surface. */
export function standHeight(s: Surface): number {
  return s.stairs ? s.h + 0.5 : s.h;
}

function connects(a: Surface, b: Surface, d: Dir): boolean {
  const ea = edgeHeight(a, d);
  const eb = edgeHeight(b, OPPOSITE[d]);
  return ea !== null && eb !== null && ea === eb;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export interface StepOptions {
  /** Allow pushing a block that sits in the way. */
  allowPush: boolean;
  /** Allow a step that ends in a fall or a zap (only for deliberate taps). */
  allowDanger: boolean;
}

/** Can a block move onto this cell? Blocks need flat, empty, uncluttered floor. */
function canBlockEnter(idx: LevelIndex, state: GameState, c: Cell, h: number): boolean {
  const s = surfaceAt(idx, state, c.x, c.z);
  if (!s || s.stairs || s.h !== h) return false;
  const k = cellKey(c.x, c.z);
  if (blockAt(state, c.x, c.z)) return false;
  if (idx.switchAt.has(k) || idx.gearAt.has(k) || idx.hazardAt.has(k) || k === idx.exitKey) return false;
  return true;
}

/**
 * Settle the world after an action: blocks with no floor fall away, then
 * check what happened to Pip (fall, zap, gear, exit).
 */
function resolve(idx: LevelIndex, state: GameState, events: GameEvent[]): GameState {
  let s = state;

  for (const id in s.blocks) {
    const b = s.blocks[id];
    if (!surfaceAt(idx, s, b.x, b.z)) {
      const blocks = { ...s.blocks };
      delete blocks[id];
      s = { ...s, blocks };
      events.push({ type: "blockFell", blockId: id });
    }
  }

  const here = surfaceAt(idx, s, s.pip.x, s.pip.z);
  const hazard = idx.hazardAt.get(cellKey(s.pip.x, s.pip.z));
  const zapped = !!hazard && isHazardActive(idx, s, hazard);
  if (!here || zapped) {
    const lives = s.lives - 1;
    events.push({ type: "lifeLost", reason: here ? "zap" : "fall", at: s.pip });
    if (lives <= 0) {
      events.push({ type: "lost" });
      return { ...s, lives: 0, status: "lost" };
    }
    // Respawn at the start. Mechanisms keep their state; that is the cost of the mistake.
    return {
      ...s,
      lives,
      pip: { x: idx.level.start.x, z: idx.level.start.z },
      facing: idx.level.start.facing,
    };
  }

  const gearId = idx.gearAt.get(cellKey(s.pip.x, s.pip.z));
  if (gearId && !s.collected.includes(gearId)) {
    s = { ...s, collected: [...s.collected, gearId] };
    events.push({ type: "gear", gearId });
  }

  if (cellKey(s.pip.x, s.pip.z) === idx.exitKey && isExitActive(idx, s)) {
    s = { ...s, status: "won" };
    events.push({ type: "won" });
  }
  return s;
}

/** Attempt to move Pip one cell. Returns null when the move is illegal. */
export function tryStep(
  idx: LevelIndex,
  state: GameState,
  dir: Dir,
  opts: StepOptions = { allowPush: true, allowDanger: false },
): ActionResult | null {
  if (state.status !== "playing") return null;
  const from = state.pip;
  const to = step(from, dir);
  const fromSurf = surfaceAt(idx, state, from.x, from.z);
  const toSurf = surfaceAt(idx, state, to.x, to.z);
  if (!fromSurf || !toSurf || !connects(fromSurf, toSurf, dir)) return null;

  const events: GameEvent[] = [];
  let next: GameState = { ...state, facing: dir };

  const pushed = blockAt(state, to.x, to.z);
  if (pushed) {
    if (!opts.allowPush) return null;
    const dest = step(to, dir);
    if (toSurf.stairs || !canBlockEnter(idx, state, dest, toSurf.h)) return null;
    next = { ...next, blocks: { ...next.blocks, [pushed]: dest } };
    events.push({ type: "push", blockId: pushed, from: to, to: dest });
  }

  next = { ...next, pip: to, moves: state.moves + 1 };
  events.push({ type: "step", from, to });
  const resolved = resolve(idx, next, events);

  if (!opts.allowDanger && events.some((e) => e.type === "lifeLost")) return null;
  return { state: resolved, events };
}

/** Flip the switch Pip is standing on. Returns null if there is none. */
export function toggleSwitch(idx: LevelIndex, state: GameState): ActionResult | null {
  if (state.status !== "playing") return null;
  const sw = idx.switchAt.get(cellKey(state.pip.x, state.pip.z));
  if (!sw) return null;
  const on = !state.switches[sw.id];
  const events: GameEvent[] = [{ type: "toggle", switchId: sw.id, on }];
  const next: GameState = {
    ...state,
    switches: { ...state.switches, [sw.id]: on },
    moves: state.moves + 1,
  };
  return { state: resolve(idx, next, events), events };
}

export function isOnSwitch(idx: LevelIndex, state: GameState): boolean {
  return idx.switchAt.has(cellKey(state.pip.x, state.pip.z));
}

export function isExitCell(idx: LevelIndex, c: Cell): boolean {
  return sameCell(c, idx.level.exit);
}
