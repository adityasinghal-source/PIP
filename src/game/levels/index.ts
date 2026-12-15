import { loadLevel } from "@/game/engine/level-index";
import type { Level, LevelInput } from "@/schemas/level-schema";
import { forgottenGarden } from "./world1-forgotten-garden";
import { clockworkWorkshop } from "./world2-clockwork-workshop";
import { floatingCitadel } from "./world3-floating-citadel";

/**
 * The campaign. To add a level: author a LevelInput file and append it here.
 * Every entry is schema-validated and consistency-checked on load, and the
 * test suite proves each one is solvable with the BFS solver.
 */
export const LEVEL_SOURCES: readonly LevelInput[] = [forgottenGarden, clockworkWorkshop, floatingCitadel];

export interface WorldInfo {
  world: number;
  name: string;
  tagline: string;
  difficulty: "easy" | "medium" | "hard";
  levelIds: string[];
}

export const WORLDS: readonly WorldInfo[] = [
  {
    world: 1,
    name: "The Forgotten Garden",
    tagline: "Stairs, levers and a sleepy bridge.",
    difficulty: "easy",
    levelIds: [forgottenGarden.id],
  },
  {
    world: 2,
    name: "The Clockwork Workshop",
    tagline: "Crates, pressure plates and teamwork between levers.",
    difficulty: "medium",
    levelIds: [clockworkWorkshop.id],
  },
  {
    world: 3,
    name: "The Floating Citadel",
    tagline: "Everything at once, high above the clouds.",
    difficulty: "hard",
    levelIds: [floatingCitadel.id],
  },
];

const cache = new Map<string, Level>();

export class LevelLoadError extends Error {
  constructor(
    public readonly levelId: string,
    public readonly problems: string[],
  ) {
    super(`Level "${levelId}" is invalid: ${problems.join(" ")}`);
  }
}

export function getLevel(id: string): Level {
  const hit = cache.get(id);
  if (hit) return hit;
  const src = LEVEL_SOURCES.find((l) => l.id === id);
  if (!src) throw new LevelLoadError(id, ["No such level."]);
  const res = loadLevel(src);
  if (!res.ok) throw new LevelLoadError(id, res.errors);
  cache.set(id, res.level);
  return res.level;
}

export const LEVEL_ORDER: readonly string[] = LEVEL_SOURCES.map((l) => l.id);

export function nextLevelId(id: string): string | null {
  const i = LEVEL_ORDER.indexOf(id);
  return i >= 0 && i < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[i + 1] : null;
}
