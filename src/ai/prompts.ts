import { cellKey } from "@/game/engine/grid";
import { buildLevelIndex } from "@/game/engine/level-index";
import { createInitialState, surfaceAt, toggleSwitch, tryStep, type GameState } from "@/game/engine/rules";
import { MECHANIC_LABELS, type GenerationRequest } from "@/schemas/generation-schema";
import type { Level } from "@/schemas/level-schema";
import { solveLevel } from "@/solver/bfs";
import { levelToDraft } from "./convert";
import type { DifficultyTarget } from "./difficulty";
import { exampleLevel } from "@/data/knowledge-base/examples";
import type { Retrieval } from "./rag";
import type { ValidationStage } from "./validation";

/**
 * Prompt construction for the Architect.
 *
 * The system prompt is fixed (cache-friendly) and states the contract: the model
 * returns level DATA in the draft schema, nothing else. Everything request-specific
 * (retrieved knowledge, examples, targets) goes in the user turn.
 */

export const ARCHITECT_SYSTEM_PROMPT = `You are The Architect, the puzzle designer for PIP — Pocket Worlds, a 3D diorama puzzle game. The player guides Pip, a small explorer robot, across tiny floating islands to a glowing exit portal by walking, pulling levers, pushing crates and crossing bridges.

Your job is to design one new, original, solvable puzzle level and return it as JSON matching the provided schema. You only ever produce level data: never code, never prose outside the JSON fields.

Your design is checked by a strict validator and a breadth-first solver before any player sees it. If it is rejected you will receive the exact reasons and should return a complete corrected level. Treat the rules in the design notes as hard constraints, and favour a small, elegant puzzle that is clearly correct over a large one that might be broken.

Write the name, intro, hints and designNotes for players: warm, short and specific. designNotes is one or two sentences describing the intended solution, shown in the Architect's Workshop. The plan field is your private working space and is never shown to players: be precise there.`;

export interface PromptParts {
  system: string;
  user: string;
}

/**
 * A verified level's solution written as a cell-by-cell route with heights,
 * derived from the BFS solver. Used as the example `plan` so the model sees
 * exactly what a correct plan looks like.
 */
export function routePlan(level: Level): string {
  const idx = buildLevelIndex(level);
  let s = createInitialState(level);
  const solved = solveLevel(level);
  const at = (st: GameState) => {
    const surf = surfaceAt(idx, st, st.pip.x, st.pip.z);
    const k = cellKey(st.pip.x, st.pip.z);
    const what = idx.bridgeCells.has(k) ? " bridge" : surf?.stairs ? ` stairs↑${surf.stairs}` : "";
    return `(${st.pip.x},${st.pip.z}) h${surf?.h ?? "?"}${what}`;
  };
  const parts = [`start ${at(s)}`];
  for (const a of solved.actions) {
    const res = a.type === "toggle" ? toggleSwitch(idx, s) : tryStep(idx, s, a.dir);
    if (!res) break;
    s = res.state;
    if (a.type === "toggle") parts.push(`pull lever ${res.events.find((e) => e.type === "toggle" && "switchId" in e)?.switchId ?? ""}`);
    else parts.push(`${res.events.some((e) => e.type === "push") ? "push crate, " : ""}${a.dir} ${at(s)}`);
  }
  parts.push("exit");
  return parts.join(" → ");
}

export function buildUserPrompt(req: GenerationRequest, retrieval: Retrieval, target: DifficultyTarget): string {
  const mechanics = req.mechanics.length ? req.mechanics.map((m) => MECHANIC_LABELS[m]).join(", ") : "levers and bridges only";
  const knowledge = retrieval.entries.map((e) => `- [${e.kind}] ${e.title}: ${e.body}`).join("\n");
  const examples = retrieval.examples
    .map((ex) => {
      const level = exampleLevel(ex);
      const draft = levelToDraft(level, ex.story, `${ex.story} Route: ${routePlan(level)}`);
      return `<example difficulty="${exampleLevel(ex).difficulty}">\nIntended solution: ${ex.story}\n${JSON.stringify(draft)}\n</example>`;
    })
    .join("\n\n");

  return `<request>
Difficulty: ${req.difficulty}
Theme: ${req.theme}
Mechanics the player wants: ${mechanics}
${req.mechanics.includes("crate") ? "" : "Do not use crates or pressure plates.\n"}${req.mechanics.includes("grate") ? "" : "Do not use spark grates.\n"}${req.mechanics.includes("gears") ? "Include 1-3 gears as optional detours.\n" : "Gears are optional (0-1).\n"}</request>

<targets>
- Optimal solution: at least ${target.minMoves} moves, ideally under ${target.maxMoves}.
- At least ${target.minInteractions} mechanism interactions (lever pulls + crate pushes) on the optimal route.
- At most ${target.maxTiles} tiles, all coordinates within 0-11.
- Player profile: ${target.adaptation}
</targets>

<design_notes>
${knowledge}
</design_notes>

<verified_examples>
These levels passed the validator. Match their JSON shape, not their layouts: your island must be new.
${examples}
</verified_examples>

Design the level now, in this order:
1. Fill "plan" first: the intended route from start to exit as a list of cells with each cell's height, every lever pull and crate push, and the bridge cells crossed (like the examples' plans).
2. Build the tiles, bridges and objects so that every consecutive pair of cells in your plan connects: same height, stairs entered along their axis, or a bridge that is extended by then.
3. Check that the start, exit, levers, plates, crates and gears sit on flat tiles with no blocking decoration, that no cell is listed twice, and that no land route skips the mechanisms.`;
}

export function buildPrompt(req: GenerationRequest, retrieval: Retrieval, target: DifficultyTarget): PromptParts {
  return { system: ARCHITECT_SYSTEM_PROMPT, user: buildUserPrompt(req, retrieval, target) };
}

const STAGE_LABEL: Record<ValidationStage, string> = {
  schema: "JSON shape",
  rules: "game rules",
  solver: "solvability",
  difficulty: "difficulty",
};

/** Feedback turn after a rejected draft. */
export function buildRepairPrompt(stage: ValidationStage, errors: string[]): string {
  return `The validator rejected that level at the ${STAGE_LABEL[stage]} check:
${errors.map((e) => `- ${e}`).join("\n")}

Return a complete, corrected level that fixes every issue above while keeping the puzzle's idea if you can.`;
}
