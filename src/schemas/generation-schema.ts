import { z } from "zod";

/**
 * Schemas for the AI Architect.
 *
 * - GenerationRequest: what the player asks the Architect for (validated on the server).
 * - LevelDraft: the ONLY shape the model may return. It is deliberately flat and
 *   constraint-light so it maps cleanly onto structured outputs; the strict game
 *   rules live in LevelSchema + the consistency checks + the solver, which every
 *   draft must pass before it becomes playable.
 */

export const MECHANICS = ["stairs", "bridge", "crate", "grate", "gears"] as const;
export type Mechanic = (typeof MECHANICS)[number];

export const MECHANIC_LABELS: Record<Mechanic, string> = {
  stairs: "Stairs & heights",
  bridge: "Levers & bridges",
  crate: "Crates & plates",
  grate: "Spark grates",
  gears: "Bonus gears",
};

export const PerformanceSchema = z.object({
  levelsCompleted: z.number().int().min(0).max(1000),
  /** Average stars (1-3) across completed levels. */
  avgStars: z.number().min(0).max(3),
  /** Average (moves - par) on completed levels; negative means beating par. */
  avgMovesOverPar: z.number().min(-100).max(500),
  /** Fraction of available gears collected, 0..1. */
  gearRate: z.number().min(0).max(1),
});
export type Performance = z.infer<typeof PerformanceSchema>;

export const GenerationRequestSchema = z.object({
  difficulty: z.enum(["easy", "medium", "hard"]),
  theme: z.enum(["garden", "workshop", "citadel"]),
  mechanics: z.array(z.enum(MECHANICS)).max(MECHANICS.length),
  performance: PerformanceSchema.optional(),
});
export type GenerationRequest = z.infer<typeof GenerationRequestSchema>;

const Cell = z.strictObject({ x: z.number().int(), z: z.number().int() });
const Dir = z.enum(["N", "E", "S", "W"]);
const Color = z.enum(["amber", "teal", "rose", "violet"]);

export const LevelDraftSchema = z.strictObject({
  /**
   * The designer's working: the intended route written cell by cell (with
   * heights) BEFORE the tiles. It comes first so the model plans before it
   * builds. Never shown to players and never used by the game.
   */
  plan: z.string(),
  name: z.string(),
  intro: z.string(),
  designNotes: z.string(),
  tiles: z.array(
    z.strictObject({
      x: z.number().int(),
      z: z.number().int(),
      h: z.number().int(),
      kind: z.enum(["grass", "stone", "wood", "path", "stairs", "water"]),
      /** Stairs: the direction they ascend. Every other tile: "none". */
      dir: z.enum(["N", "E", "S", "W", "none"]),
    }),
  ),
  bridges: z.array(
    z.strictObject({
      id: z.string(),
      cells: z.array(Cell),
      h: z.number().int(),
      activatedBy: z.array(z.string()),
      mode: z.enum(["all", "any"]),
      invert: z.boolean(),
      color: Color,
    }),
  ),
  switches: z.array(z.strictObject({ id: z.string(), x: z.number().int(), z: z.number().int(), color: Color })),
  plates: z.array(z.strictObject({ id: z.string(), x: z.number().int(), z: z.number().int(), color: Color })),
  blocks: z.array(z.strictObject({ id: z.string(), x: z.number().int(), z: z.number().int() })),
  gears: z.array(z.strictObject({ id: z.string(), x: z.number().int(), z: z.number().int() })),
  hazards: z.array(
    z.strictObject({ id: z.string(), x: z.number().int(), z: z.number().int(), disabledBy: z.array(z.string()) }),
  ),
  decorations: z.array(
    z.strictObject({
      kind: z.enum(["tree", "pine", "rock", "bush", "flower", "tuft", "mushroom", "lamp", "crate", "cog"]),
      x: z.number().int(),
      z: z.number().int(),
    }),
  ),
  start: z.strictObject({ x: z.number().int(), z: z.number().int(), facing: Dir }),
  exit: z.strictObject({ x: z.number().int(), z: z.number().int(), activatedBy: z.array(z.string()) }),
  hints: z.array(z.strictObject({ text: z.string(), x: z.number().int(), z: z.number().int() })),
});
export type LevelDraft = z.infer<typeof LevelDraftSchema>;

/** Keywords structured outputs does not accept; validation happens in Zod + the solver instead. */
const UNSUPPORTED_KEYS = new Set([
  "$schema",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "minLength",
  "maxLength",
  "maxItems",
  "pattern",
  "format",
]);

function clean(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(clean);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (UNSUPPORTED_KEYS.has(k)) continue;
    if (k === "minItems" && typeof v === "number" && v > 1) continue;
    out[k] = clean(v);
  }
  if (out.type === "object" && out.properties && typeof out.properties === "object") {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties as object);
  }
  return out;
}

let cachedJsonSchema: Record<string, unknown> | null = null;

/** JSON Schema for the draft, in the subset the structured-output feature accepts. */
export function levelDraftJsonSchema(): Record<string, unknown> {
  if (!cachedJsonSchema) cachedJsonSchema = clean(z.toJSONSchema(LevelDraftSchema)) as Record<string, unknown>;
  return cachedJsonSchema;
}
