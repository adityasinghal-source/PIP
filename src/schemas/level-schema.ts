import { z } from "zod";

/**
 * The single source of truth for what a PIP level looks like.
 *
 * Predefined levels are validated against this schema at load time, and the
 * AI Architect (a later phase) will be required to produce exactly this shape.
 * Keep it data-only: no functions, no code, nothing executable.
 */

export const DirSchema = z.enum(["N", "E", "S", "W"]);

const coord = z.number().int().min(0).max(31);
const height = z.number().int().min(0).max(6);

export const CellSchema = z.object({ x: coord, z: coord });

export const TileKindSchema = z.enum(["grass", "stone", "wood", "path", "stairs", "water"]);

export const TileSchema = z
  .object({
    x: coord,
    z: coord,
    /** Height of the walkable top surface (for stairs: the low end). */
    h: height,
    kind: TileKindSchema,
    /** Stairs only: the direction in which the stairs ascend. */
    dir: DirSchema.optional(),
  })
  .refine((t) => t.kind !== "stairs" || t.dir !== undefined, {
    message: "Stairs tiles must declare the direction they ascend (dir).",
  });

/** A list of controller ids (switches or pressure plates) that drive a mechanism. */
const ControllerList = z.array(z.string().min(1)).min(1);

export const BridgeSchema = z.object({
  id: z.string().min(1),
  /** Ordered from the anchored end outwards; the bridge extends in this order. */
  cells: z.array(CellSchema).min(1).max(12),
  h: height,
  activatedBy: ControllerList,
  /** "all" (default): every controller must be active. "any": one is enough. */
  mode: z.enum(["all", "any"]).default("all"),
  /** When true the bridge is extended while its controllers are NOT active. */
  invert: z.boolean().default(false),
  color: z.enum(["amber", "teal", "rose", "violet"]).default("amber"),
});

export const SwitchSchema = z.object({
  id: z.string().min(1),
  x: coord,
  z: coord,
  startsOn: z.boolean().default(false),
  color: z.enum(["amber", "teal", "rose", "violet"]).default("amber"),
});

export const PlateSchema = z.object({
  id: z.string().min(1),
  x: coord,
  z: coord,
  color: z.enum(["amber", "teal", "rose", "violet"]).default("teal"),
});

export const BlockSchema = z.object({ id: z.string().min(1), x: coord, z: coord });

export const GearSchema = z.object({ id: z.string().min(1), x: coord, z: coord });

export const HazardSchema = z.object({
  id: z.string().min(1),
  x: coord,
  z: coord,
  /** Optional controllers that switch this spark grate OFF while active. */
  disabledBy: z.array(z.string().min(1)).optional(),
});

export const DecorationKindSchema = z.enum([
  "tree",
  "pine",
  "rock",
  "bush",
  "flower",
  "tuft",
  "mushroom",
  "lamp",
  "crate",
  "cog",
]);

/** Decorations that physically occupy their tile (Pip cannot walk there). */
export const BLOCKING_DECORATIONS = new Set<z.infer<typeof DecorationKindSchema>>([
  "tree",
  "pine",
  "rock",
  "bush",
  "lamp",
  "crate",
  "cog",
]);

export const DecorationSchema = z.object({
  kind: DecorationKindSchema,
  x: coord,
  z: coord,
  /** Small visual offset within the tile, in tile units (-0.45..0.45). */
  ox: z.number().min(-0.45).max(0.45).default(0),
  oz: z.number().min(-0.45).max(0.45).default(0),
  scale: z.number().min(0.3).max(2).default(1),
  rot: z.number().default(0),
  color: z.string().optional(),
});

export const HintSchema = z.object({
  text: z.string().min(1),
  target: CellSchema.optional(),
});

export const ThemeSchema = z.enum(["garden", "workshop", "citadel"]);

export const LevelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  world: z.number().int().min(1).max(9),
  worldName: z.string().min(1),
  theme: ThemeSchema,
  difficulty: z.enum(["easy", "medium", "hard"]),
  /** Where the level came from: the hand-made campaign or the AI Architect. */
  source: z.enum(["campaign", "architect"]).default("campaign"),
  intro: z.string().default(""),
  tiles: z.array(TileSchema).min(2).max(400),
  bridges: z.array(BridgeSchema).default([]),
  switches: z.array(SwitchSchema).default([]),
  plates: z.array(PlateSchema).default([]),
  blocks: z.array(BlockSchema).default([]),
  gears: z.array(GearSchema).default([]),
  hazards: z.array(HazardSchema).default([]),
  decorations: z.array(DecorationSchema).default([]),
  start: z.object({ x: coord, z: coord, facing: DirSchema.default("S") }),
  exit: z.object({ x: coord, z: coord, activatedBy: z.array(z.string().min(1)).optional() }),
  hints: z.array(HintSchema).default([]),
  /** Optimal number of moves when collecting every gear (used for the efficiency bonus). */
  parMoves: z.number().int().min(1),
});

export type Dir = z.infer<typeof DirSchema>;
export type Cell = z.infer<typeof CellSchema>;
export type TileKind = z.infer<typeof TileKindSchema>;
export type Tile = z.infer<typeof TileSchema>;
export type Bridge = z.infer<typeof BridgeSchema>;
export type Switch = z.infer<typeof SwitchSchema>;
export type Plate = z.infer<typeof PlateSchema>;
export type Block = z.infer<typeof BlockSchema>;
export type Gear = z.infer<typeof GearSchema>;
export type Hazard = z.infer<typeof HazardSchema>;
export type Decoration = z.infer<typeof DecorationSchema>;
export type DecorationKind = z.infer<typeof DecorationKindSchema>;
export type Hint = z.infer<typeof HintSchema>;
export type Theme = z.infer<typeof ThemeSchema>;
export type MechanismColor = Bridge["color"];

/** A level after schema parsing (defaults applied). */
export type Level = z.infer<typeof LevelSchema>;
/** A level as authored (defaults optional). */
export type LevelInput = z.input<typeof LevelSchema>;
