import type { LevelInput, TileKind } from "@/schemas/level-schema";

/**
 * World 2 — The Clockwork Workshop (medium).
 * Teaches: pushing crates, pressure plates that only hold while weighed down,
 * and a bridge that needs two levers.
 *
 *   x→   0    1    2    3    4    5    6    7    8
 *  z0   ⚑a   W    W    C              W    L    W1⚑b
 *  z1   W    ▣    W    W              W    W    S^
 *  z2   W    W    W    W    =t   =t   W    W    W
 *  z3   @    ◎    W    Wg             W    W    C
 *  z4                                 W    W    Wg
 *  z5                                      =a
 *  z6                                      =a
 *  z7                                 Wg   W    W
 *  z8                                 C    W    ★
 *
 *  ▣ crate  ◎ pressure plate  =t teal bridge (plate)  =a amber bridge (both levers)
 */
const floor = (x: number, z: number, kind: TileKind = "wood", h = 0) => ({ x, z, h, kind });

export const clockworkWorkshop: LevelInput = {
  id: "w2-clockwork-workshop",
  name: "The Clockwork Workshop",
  world: 2,
  worldName: "The Clockwork Workshop",
  theme: "workshop",
  difficulty: "medium",
  intro: "Pressure plates only hold while something heavy sits on them. Crates are heavy.",
  tiles: [
    // Bench A
    ...[0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((z) => floor(x, z, (x + z) % 2 === 0 ? "wood" : "stone"))),
    // Bench B
    floor(6, 0),
    floor(7, 0, "stone"),
    floor(8, 0, "stone", 1),
    floor(6, 1, "stone"),
    floor(7, 1),
    { x: 8, z: 1, h: 0, kind: "stairs" as const, dir: "N" as const },
    ...[6, 7, 8].flatMap((x) => [2, 3, 4].map((z) => floor(x, z, (x + z) % 2 === 0 ? "wood" : "stone"))),
    // Exit bench C
    ...[6, 7, 8].flatMap((x) => [7, 8].map((z) => floor(x, z, (x + z) % 2 === 0 ? "stone" : "wood"))),
  ],
  bridges: [
    {
      id: "teal-bridge",
      cells: [
        { x: 4, z: 2 },
        { x: 5, z: 2 },
      ],
      h: 0,
      activatedBy: ["plate"],
      color: "teal",
    },
    {
      id: "amber-bridge",
      cells: [
        { x: 7, z: 5 },
        { x: 7, z: 6 },
      ],
      h: 0,
      activatedBy: ["lever-a", "lever-b"],
      mode: "all",
      color: "amber",
    },
  ],
  switches: [
    { id: "lever-a", x: 0, z: 0, color: "amber" },
    { id: "lever-b", x: 8, z: 0, color: "amber" },
  ],
  plates: [{ id: "plate", x: 1, z: 3, color: "teal" }],
  blocks: [{ id: "crate", x: 1, z: 1 }],
  gears: [
    { id: "g1", x: 3, z: 3 },
    { id: "g2", x: 8, z: 4 },
    { id: "g3", x: 6, z: 7 },
  ],
  decorations: [
    { kind: "crate", x: 3, z: 0, rot: 0.3 },
    { kind: "lamp", x: 7, z: 0 },
    { kind: "crate", x: 8, z: 3, rot: -0.2, scale: 0.9 },
    { kind: "cog", x: 6, z: 8 },
    { kind: "tuft", x: 2, z: 2, ox: 0.3, oz: 0.3 },
    { kind: "mushroom", x: 6, z: 4, ox: -0.3, oz: 0.3, scale: 0.8 },
  ],
  start: { x: 0, z: 3, facing: "E" },
  exit: { x: 8, z: 8 },
  hints: [
    { text: "Step next to the crate and tap it to push it. Get it onto the round plate.", target: { x: 1, z: 0 } },
    { text: "Pull this lever too — the amber bridge needs both levers.", target: { x: 0, z: 0 } },
    { text: "Cross the teal bridge and climb the stairs to the second lever.", target: { x: 8, z: 0 } },
  ],
  parMoves: 33,
};
