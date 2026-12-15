import { cellKey, DIRS, OPPOSITE, step } from "@/game/engine/grid";
import { buildLevelIndex, loadLevel } from "@/game/engine/level-index";
import { findPath } from "@/game/engine/pathfinding";
import { createInitialState, edgeHeight, toggleSwitch, tryStep, type GameState, type Surface } from "@/game/engine/rules";
import { LevelDraftSchema, type GenerationRequest, type LevelDraft } from "@/schemas/generation-schema";
import type { Level } from "@/schemas/level-schema";
import { solveLevel, type SolverAction } from "@/solver/bfs";
import { draftToLevelInput } from "./convert";
import { difficultyTarget } from "./difficulty";

/**
 * The gatekeeper between the model and the game. A draft only becomes
 * playable after passing, in order:
 *   1. the draft schema (shape of the model output)
 *   2. the level schema + consistency checks (coordinates, references, overlaps)
 *   3. the BFS solver (exit reachable, gears collectable, mechanisms required)
 *   4. difficulty gates (enough moves and interactions for the requested tier)
 * Each failed stage returns precise messages that are fed back to the model.
 */

export type ValidationStage = "schema" | "rules" | "solver" | "difficulty";

export interface SolutionStats {
  moves: number;
  pulls: number;
  pushes: number;
  parMoves: number;
  explored: number;
}

export type ValidationResult =
  | { ok: true; level: Level; stats: SolutionStats; warnings: string[] }
  | { ok: false; stage: ValidationStage; errors: string[]; warnings: string[] };

const GRID_MAX = 11;
const MAX_SOLVER_NODES = 200_000;

function countInteractions(level: Level, actions: SolverAction[]) {
  const idx = buildLevelIndex(level);
  let s: GameState = createInitialState(level);
  let pulls = 0;
  let pushes = 0;
  for (const a of actions) {
    const res = a.type === "toggle" ? toggleSwitch(idx, s) : tryStep(idx, s, a.dir);
    if (!res) break;
    if (res.events.some((e) => e.type === "toggle")) pulls++;
    if (res.events.some((e) => e.type === "push")) pushes++;
    s = res.state;
  }
  return { pulls, pushes };
}

const BLOCKING = new Set(["tree", "pine", "rock", "bush", "lamp", "crate", "cog"]);

/**
 * Deterministic clean-up of purely cosmetic slips that models often make.
 * It never adds or moves tiles, mechanisms, the start or the exit, so it
 * cannot change the puzzle's logic; anything structural is left for the
 * validator to reject. Every fix is reported as a warning.
 */
export function sanitizeDraft(draft: LevelDraft): { draft: LevelDraft; fixes: string[] } {
  const fixes: string[] = [];
  const key = (x: number, z: number) => `${x},${z}`;

  const seenTiles = new Set<string>();
  const tiles = draft.tiles.filter((t) => {
    const k = key(t.x, t.z);
    if (seenTiles.has(k)) return false;
    seenTiles.add(k);
    return true;
  });
  if (tiles.length < draft.tiles.length) fixes.push(`removed ${draft.tiles.length - tiles.length} duplicate tile(s)`);

  const tileAt = new Map(tiles.map((t) => [key(t.x, t.z), t]));
  const objectCells = new Set<string>([
    key(draft.start.x, draft.start.z),
    key(draft.exit.x, draft.exit.z),
    ...draft.switches.map((s) => key(s.x, s.z)),
    ...draft.plates.map((p) => key(p.x, p.z)),
    ...draft.blocks.map((b) => key(b.x, b.z)),
    ...draft.hazards.map((h) => key(h.x, h.z)),
    ...draft.gears.map((g) => key(g.x, g.z)),
  ]);
  const decorations = draft.decorations.filter((d) => {
    const t = tileAt.get(key(d.x, d.z));
    if (!t || t.kind === "water" || t.kind === "stairs") return false;
    if (BLOCKING.has(d.kind) && objectCells.has(key(d.x, d.z))) return false;
    return true;
  });
  if (decorations.length < draft.decorations.length) {
    fixes.push(`removed ${draft.decorations.length - decorations.length} decoration(s) placed on objects, stairs, water or sky`);
  }
  return { draft: { ...draft, tiles, decorations }, fixes };
}

/**
 * Explain an unsolvable level in terms an LLM can act on: what Pip can reach,
 * and exactly which borders stop it, closest to the exit first.
 */
export function describeDeadEnd(level: Level, reachable: string[]): string[] {
  const idx = buildLevelIndex(level);
  const reach = new Set(reachable);
  const exit = level.exit;
  const borders: { dist: number; text: string }[] = [];
  const seen = new Set<string>();

  const surface = (x: number, z: number): Surface | null => {
    const t = idx.tiles.get(cellKey(x, z));
    if (!t || t.kind === "water") return null;
    return { h: t.h, stairs: t.kind === "stairs" ? (t.dir ?? null) : null };
  };

  for (const key of reach) {
    const [x, z] = key.split(",").map(Number);
    for (const d of DIRS) {
      const n = step({ x, z }, d);
      const nk = cellKey(n.x, n.z);
      if (reach.has(nk) || seen.has(`${key}>${nk}`)) continue;
      seen.add(`${key}>${nk}`);
      let why: string | null = null;
      const bridge = idx.bridgeCells.get(nk);
      const tile = idx.tiles.get(nk);
      if (bridge) {
        why = `bridge ${bridge.bridge.id} cell never becomes walkable from here (it needs ${bridge.bridge.activatedBy.join(" + ")}${bridge.bridge.invert ? " to be OFF" : ""}, and both ends must be flat at h=${bridge.bridge.h})`;
      } else if (tile) {
        const a = surface(x, z);
        const b = surface(n.x, n.z);
        const deco = idx.blocked.has(nk);
        if (tile.kind === "water") why = "it is water";
        else if (deco) why = "a blocking decoration stands there";
        else if (a && b) {
          const ea = edgeHeight(a, d);
          const eb = edgeHeight(b, OPPOSITE[d]);
          if (eb === null) why = `stairs at (${nk}) can only be entered along their ${b.stairs} axis`;
          else if (ea === null) why = `Pip is on stairs at (${key}) and can only leave along their axis`;
          else if (ea !== eb) why = `height step from ${ea} to ${eb} with no stairs`;
        }
      } else continue; // open sky: not a border worth reporting
      if (why) borders.push({ dist: Math.abs(n.x - exit.x) + Math.abs(n.z - exit.z), text: `(${key}) → (${nk}): ${why}.` });
    }
  }
  borders.sort((p, q) => p.dist - q.dist);

  const unreachable: string[] = [];
  for (const s of level.switches) if (!reach.has(cellKey(s.x, s.z))) unreachable.push(`lever ${s.id} at (${s.x},${s.z})`);
  for (const p of level.plates) if (!reach.has(cellKey(p.x, p.z))) unreachable.push(`plate ${p.id} at (${p.x},${p.z})`);

  const lines = [
    `Pip can reach ${reach.size} cells from the start (${level.start.x},${level.start.z}) but never the exit at (${exit.x},${exit.z}).`,
  ];
  if (borders.length) lines.push(`Where the route breaks, closest to the exit first: ${borders.slice(0, 6).map((b) => b.text).join(" ")}`);
  else lines.push("Every edge of the reachable area is open sky: add tiles, stairs or a bridge that leads toward the exit.");
  if (unreachable.length) lines.push(`Never reachable: ${unreachable.join(", ")}.`);
  return lines;
}

export function validateDraft(raw: unknown, req: GenerationRequest, id: string): ValidationResult {
  const warnings: string[] = [];

  // 1. Shape of the model output.
  const parsed = LevelDraftSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      stage: "schema",
      errors: parsed.error.issues.slice(0, 12).map((i) => `${i.path.join(".") || "draft"}: ${i.message}`),
      warnings,
    };
  }
  const cleaned = sanitizeDraft(parsed.data);
  const draft: LevelDraft = cleaned.draft;
  if (cleaned.fixes.length) warnings.push(`Auto-fixed: ${cleaned.fixes.join("; ")}.`);

  const outOfGrid = [
    ...draft.tiles.map((t) => ({ x: t.x, z: t.z, what: "tile" })),
    ...draft.bridges.flatMap((b) => b.cells.map((c) => ({ ...c, what: `bridge ${b.id}` }))),
  ].filter((c) => c.x < 0 || c.z < 0 || c.x > GRID_MAX || c.z > GRID_MAX);
  if (outOfGrid.length > 0) {
    return {
      ok: false,
      stage: "rules",
      errors: outOfGrid.slice(0, 6).map((c) => `${c.what} at (${c.x},${c.z}) is outside the 0-${GRID_MAX} grid.`),
      warnings,
    };
  }
  const tooHigh = draft.tiles.filter((t) => t.h < 0 || t.h > 4);
  if (tooHigh.length > 0) {
    return { ok: false, stage: "rules", errors: tooHigh.slice(0, 6).map((t) => `Tile (${t.x},${t.z}) has height ${t.h}; use 0-4.`), warnings };
  }
  const badStairs = draft.tiles.filter((t) => (t.kind === "stairs") !== (t.dir !== "none"));
  if (badStairs.length > 0) {
    return {
      ok: false,
      stage: "rules",
      errors: badStairs.slice(0, 6).map((t) => `Tile (${t.x},${t.z}): stairs need a dir N/E/S/W and every other kind needs dir "none".`),
      warnings,
    };
  }

  // 2. Level schema and game-rule consistency.
  const loaded = loadLevel(draftToLevelInput(draft, req, id));
  if (!loaded.ok) return { ok: false, stage: "rules", errors: loaded.errors.slice(0, 12), warnings };
  let level = loaded.level;

  const target = difficultyTarget(req);
  if (level.tiles.length > target.maxTiles) {
    return { ok: false, stage: "rules", errors: [`Too many tiles (${level.tiles.length}); keep it under ${target.maxTiles}.`], warnings };
  }

  // 3. Solvability.
  const idx = buildLevelIndex(level);
  if (findPath(idx, createInitialState(level), level.exit)) {
    return {
      ok: false,
      stage: "solver",
      errors: ["Pip can walk straight to the exit without using any mechanism. Break every land route between start and exit."],
      warnings,
    };
  }
  const solved = solveLevel(level, { maxNodes: MAX_SOLVER_NODES });
  if (!solved.solvable) {
    return {
      ok: false,
      stage: "solver",
      errors: solved.truncated
        ? ["The puzzle is too large for the solver to verify. Make it smaller with fewer crates."]
        : ["The exit cannot be reached by any sequence of legal moves.", ...describeDeadEnd(level, solved.reachable ?? [])],
      warnings,
    };
  }
  const withGears = level.gears.length > 0 ? solveLevel(level, { collectAllGears: true, maxNodes: MAX_SOLVER_NODES }) : solved;
  if (!withGears.solvable) {
    return {
      ok: false,
      stage: "solver",
      errors: ["At least one gear cannot be collected on a route that still reaches the exit. Move gears onto reachable cells away from the exit."],
      warnings,
    };
  }

  // 4. Difficulty gates.
  const { pulls, pushes } = countInteractions(level, solved.actions);
  const moves = solved.actions.length;
  const errors: string[] = [];
  if (moves < target.minMoves) {
    errors.push(`Too easy: the optimal solution is only ${moves} moves; a ${req.difficulty} puzzle needs at least ${target.minMoves}.`);
  }
  if (pulls + pushes < target.minInteractions) {
    errors.push(
      `Too few mechanism interactions: the optimal solution uses ${pulls} lever pulls and ${pushes} crate pushes; ${req.difficulty} needs at least ${target.minInteractions} combined.`,
    );
  }
  const allowed = new Set(req.mechanics);
  if (!allowed.has("crate") && (level.blocks.length > 0 || level.plates.length > 0)) {
    errors.push("Crates and pressure plates were not requested. Remove them.");
  }
  if (!allowed.has("grate") && level.hazards.length > 0) errors.push("Spark grates were not requested. Remove them.");
  if (errors.length > 0) return { ok: false, stage: "difficulty", errors, warnings };
  if (moves > target.maxMoves) warnings.push(`Longer than usual for ${req.difficulty} (${moves} moves).`);

  if (allowed.has("bridge") && level.bridges.length === 0) warnings.push("Levers & bridges were requested but not used.");
  if (allowed.has("crate") && level.blocks.length === 0) warnings.push("Crates were requested but not used.");
  if (allowed.has("grate") && level.hazards.length === 0) warnings.push("Spark grates were requested but not used.");

  level = { ...level, parMoves: withGears.actions.length };
  return {
    ok: true,
    level,
    stats: { moves, pulls, pushes, parMoves: level.parMoves, explored: solved.explored + withGears.explored },
    warnings,
  };
}
