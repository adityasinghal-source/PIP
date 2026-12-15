import {
  BLOCKING_DECORATIONS,
  LevelSchema,
  type Bridge,
  type Hazard,
  type Level,
  type Plate,
  type Switch,
  type Tile,
} from "@/schemas/level-schema";
import { cellKey } from "./grid";

/**
 * Fast lookup tables built once per level. Everything in the rules engine reads
 * the level through this index instead of scanning arrays.
 */
export interface LevelIndex {
  level: Level;
  tiles: Map<string, Tile>;
  bridgeCells: Map<string, { bridge: Bridge; order: number }>;
  bridges: Map<string, Bridge>;
  switches: Map<string, Switch>;
  switchAt: Map<string, Switch>;
  plates: Map<string, Plate>;
  plateAt: Map<string, Plate>;
  gearAt: Map<string, string>;
  hazardAt: Map<string, Hazard>;
  blocked: Set<string>;
  exitKey: string;
  /** Bounds of the playable area, used for centering the scene. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; maxH: number };
}

export function buildLevelIndex(level: Level): LevelIndex {
  const tiles = new Map<string, Tile>();
  for (const t of level.tiles) tiles.set(cellKey(t.x, t.z), t);

  const bridgeCells = new Map<string, { bridge: Bridge; order: number }>();
  const bridges = new Map<string, Bridge>();
  for (const b of level.bridges) {
    bridges.set(b.id, b);
    b.cells.forEach((c, order) => bridgeCells.set(cellKey(c.x, c.z), { bridge: b, order }));
  }

  const switches = new Map<string, Switch>();
  const switchAt = new Map<string, Switch>();
  for (const s of level.switches) {
    switches.set(s.id, s);
    switchAt.set(cellKey(s.x, s.z), s);
  }

  const plates = new Map<string, Plate>();
  const plateAt = new Map<string, Plate>();
  for (const p of level.plates) {
    plates.set(p.id, p);
    plateAt.set(cellKey(p.x, p.z), p);
  }

  const gearAt = new Map<string, string>();
  for (const g of level.gears) gearAt.set(cellKey(g.x, g.z), g.id);

  const hazardAt = new Map<string, Hazard>();
  for (const h of level.hazards) hazardAt.set(cellKey(h.x, h.z), h);

  const blocked = new Set<string>();
  for (const d of level.decorations) {
    if (BLOCKING_DECORATIONS.has(d.kind)) blocked.add(cellKey(d.x, d.z));
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxH = 0;
  const extend = (x: number, z: number, h: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
    maxH = Math.max(maxH, h);
  };
  for (const t of level.tiles) extend(t.x, t.z, t.h + (t.kind === "stairs" ? 1 : 0));
  for (const b of level.bridges) for (const c of b.cells) extend(c.x, c.z, b.h);

  return {
    level,
    tiles,
    bridgeCells,
    bridges,
    switches,
    switchAt,
    plates,
    plateAt,
    gearAt,
    hazardAt,
    blocked,
    exitKey: cellKey(level.exit.x, level.exit.z),
    bounds: { minX, maxX, minZ, maxZ, maxH },
  };
}

/**
 * Game-rule checks that a schema alone cannot express: references resolve,
 * nothing overlaps, every object stands on solid ground.
 * Returns a list of human-readable problems (empty = OK).
 */
export function checkLevelConsistency(level: Level): string[] {
  const problems: string[] = [];
  const idx = buildLevelIndex(level);

  const seenTiles = new Set<string>();
  for (const t of level.tiles) {
    const k = cellKey(t.x, t.z);
    if (seenTiles.has(k)) problems.push(`Duplicate tile at ${k}.`);
    seenTiles.add(k);
    if (t.kind === "stairs" && !t.dir) problems.push(`Stairs at ${k} have no direction.`);
  }

  const ids = new Set<string>();
  const claimId = (id: string, what: string) => {
    if (ids.has(id)) problems.push(`Duplicate id "${id}" (${what}).`);
    ids.add(id);
  };

  const isFlatFloor = (x: number, z: number) => {
    const t = idx.tiles.get(cellKey(x, z));
    return !!t && t.kind !== "stairs" && t.kind !== "water" && !idx.blocked.has(cellKey(x, z));
  };

  for (const b of level.bridges) {
    claimId(b.id, "bridge");
    for (const c of b.cells) {
      const k = cellKey(c.x, c.z);
      if (idx.tiles.has(k)) problems.push(`Bridge ${b.id} overlaps a tile at ${k}.`);
    }
    for (const ref of b.activatedBy) {
      if (!idx.switches.has(ref) && !idx.plates.has(ref)) {
        problems.push(`Bridge ${b.id} references unknown controller "${ref}".`);
      }
    }
  }

  const occupied = new Map<string, string>();
  const occupy = (x: number, z: number, what: string) => {
    const k = cellKey(x, z);
    const prev = occupied.get(k);
    if (prev) problems.push(`${what} overlaps ${prev} at ${k}.`);
    occupied.set(k, what);
  };

  for (const s of level.switches) {
    claimId(s.id, "switch");
    if (!isFlatFloor(s.x, s.z)) problems.push(`Switch ${s.id} is not on flat open ground.`);
    occupy(s.x, s.z, `switch ${s.id}`);
  }
  for (const p of level.plates) {
    claimId(p.id, "plate");
    if (!isFlatFloor(p.x, p.z)) problems.push(`Plate ${p.id} is not on flat open ground.`);
    occupy(p.x, p.z, `plate ${p.id}`);
  }
  for (const b of level.blocks) {
    claimId(b.id, "block");
    if (!isFlatFloor(b.x, b.z)) problems.push(`Block ${b.id} is not on flat open ground.`);
    if (!idx.plateAt.has(cellKey(b.x, b.z))) occupy(b.x, b.z, `block ${b.id}`);
  }
  for (const g of level.gears) {
    claimId(g.id, "gear");
    const k = cellKey(g.x, g.z);
    const onBridge = idx.bridgeCells.has(k);
    if (!onBridge && (!idx.tiles.has(k) || idx.blocked.has(k) || idx.tiles.get(k)?.kind === "water")) {
      problems.push(`Gear ${g.id} is not on walkable ground.`);
    }
  }
  for (const h of level.hazards) {
    claimId(h.id, "hazard");
    if (!isFlatFloor(h.x, h.z)) problems.push(`Hazard ${h.id} is not on flat open ground.`);
    occupy(h.x, h.z, `hazard ${h.id}`);
    for (const ref of h.disabledBy ?? []) {
      if (!idx.switches.has(ref) && !idx.plates.has(ref)) {
        problems.push(`Hazard ${h.id} references unknown controller "${ref}".`);
      }
    }
  }

  if (!isFlatFloor(level.start.x, level.start.z)) problems.push("Start is not on flat open ground.");
  if (!isFlatFloor(level.exit.x, level.exit.z)) problems.push("Exit is not on flat open ground.");
  occupy(level.exit.x, level.exit.z, "exit portal");
  if (level.start.x === level.exit.x && level.start.z === level.exit.z) {
    problems.push("Start and exit are the same cell.");
  }
  for (const ref of level.exit.activatedBy ?? []) {
    if (!idx.switches.has(ref) && !idx.plates.has(ref)) {
      problems.push(`Exit references unknown controller "${ref}".`);
    }
  }
  const startKey = cellKey(level.start.x, level.start.z);
  if (level.blocks.some((b) => cellKey(b.x, b.z) === startKey)) problems.push("A block sits on the start.");
  if (idx.hazardAt.has(startKey)) problems.push("A hazard sits on the start.");

  return problems;
}

export type LevelLoadResult = { ok: true; level: Level } | { ok: false; errors: string[] };

/** Parse unknown data into a Level and run consistency checks. */
export function loadLevel(data: unknown): LevelLoadResult {
  const parsed = LevelSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "level"}: ${i.message}`),
    };
  }
  const problems = checkLevelConsistency(parsed.data);
  if (problems.length > 0) return { ok: false, errors: problems };
  return { ok: true, level: parsed.data };
}
