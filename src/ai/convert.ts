import type { LevelDraft } from "@/schemas/generation-schema";
import type { GenerationRequest } from "@/schemas/generation-schema";
import type { Level, LevelInput } from "@/schemas/level-schema";

/**
 * Turn a model draft into a LevelInput. Pure data mapping only: anything
 * invalid is left for the schema, consistency checks and solver to reject.
 */
export function draftToLevelInput(draft: LevelDraft, req: GenerationRequest, id: string): LevelInput {
  return {
    id,
    name: draft.name.trim().slice(0, 48) || "Untitled Island",
    world: 1,
    worldName: "Architect's Workshop",
    theme: req.theme,
    difficulty: req.difficulty,
    source: "architect",
    intro: draft.intro.trim().slice(0, 160),
    tiles: draft.tiles.map((t) =>
      t.kind === "stairs" && t.dir !== "none"
        ? { x: t.x, z: t.z, h: t.h, kind: "stairs" as const, dir: t.dir }
        : { x: t.x, z: t.z, h: t.h, kind: t.kind },
    ),
    bridges: draft.bridges.map((b) => ({ ...b, cells: b.cells.map((c) => ({ x: c.x, z: c.z })) })),
    switches: draft.switches.map((s) => ({ ...s, startsOn: false })),
    plates: draft.plates,
    blocks: draft.blocks,
    gears: draft.gears,
    hazards: draft.hazards.map((h) => ({ id: h.id, x: h.x, z: h.z, disabledBy: h.disabledBy.length ? h.disabledBy : undefined })),
    decorations: draft.decorations.map((d) => ({ kind: d.kind, x: d.x, z: d.z })),
    start: draft.start,
    exit: {
      x: draft.exit.x,
      z: draft.exit.z,
      activatedBy: draft.exit.activatedBy.length ? draft.exit.activatedBy : undefined,
    },
    hints: draft.hints.slice(0, 4).map((h) => ({ text: h.text.slice(0, 140), target: { x: h.x, z: h.z } })),
    // Placeholder; the validator replaces it with the solver's optimal all-gears count.
    parMoves: 1,
  };
}

/** Inverse mapping, used to show the model verified example puzzles in the same shape it must produce. */
export function levelToDraft(level: Level, designNotes = "", plan = designNotes): LevelDraft {
  return {
    plan,
    name: level.name,
    intro: level.intro,
    designNotes,
    tiles: level.tiles.map((t) => ({ x: t.x, z: t.z, h: t.h, kind: t.kind, dir: t.kind === "stairs" && t.dir ? t.dir : "none" })),
    bridges: level.bridges.map((b) => ({
      id: b.id,
      cells: b.cells,
      h: b.h,
      activatedBy: b.activatedBy,
      mode: b.mode,
      invert: b.invert,
      color: b.color,
    })),
    switches: level.switches.map((s) => ({ id: s.id, x: s.x, z: s.z, color: s.color })),
    plates: level.plates.map((p) => ({ id: p.id, x: p.x, z: p.z, color: p.color })),
    blocks: level.blocks,
    gears: level.gears,
    hazards: level.hazards.map((h) => ({ id: h.id, x: h.x, z: h.z, disabledBy: h.disabledBy ?? [] })),
    decorations: level.decorations.map((d) => ({ kind: d.kind, x: d.x, z: d.z })),
    start: level.start,
    exit: { x: level.exit.x, z: level.exit.z, activatedBy: level.exit.activatedBy ?? [] },
    hints: level.hints.filter((h) => h.target).map((h) => ({ text: h.text, x: h.target!.x, z: h.target!.z })),
  };
}
