import type { LevelInput, TileKind } from "@/schemas/level-schema";

/**
 * World 3 — The Floating Citadel (hard).
 * Combines everything: a crate on a plate silences the spark grates, one lever
 * drives two bridges in opposite directions, and the portal needs power from
 * a far-off lever. Order matters.
 *
 *   x→   0    1    2    3    4    5    6
 *  z0                  S2   S2
 *  z1   L1g  L1   S>   S2   S2★
 *  z2        =A
 *  z3        =A
 *  z4   H1   H1   H1             I1g
 *  z5   H1   H1⚑  H1   =B   =B   I1   I1⚑v
 *  z6   H1   H1   H1             I1
 *  z7   S^   H1   H1R
 *  z8   ⚡   ⚡   ◎    C0
 *  z9   C0   C0   C0   C0
 *  z10  C0   C0   ▣    C0
 *  z11  @    C0   C0   C0g
 *
 *  ⚡ spark grate (off while the plate is pressed)
 *  =A rose bridge (extends when the rose lever is ON)
 *  =B rose bridge (inverted: extends when the rose lever is OFF)
 *  ⚑v violet lever powers the portal
 */
const t = (x: number, z: number, h: number, kind: TileKind = "stone") => ({ x, z, h, kind });

export const floatingCitadel: LevelInput = {
  id: "w3-floating-citadel",
  name: "The Floating Citadel",
  world: 3,
  worldName: "The Floating Citadel",
  theme: "citadel",
  difficulty: "hard",
  intro: "One lever, two bridges, opposite moods. Think before you pull.",
  tiles: [
    // Courtyard (low)
    ...[0, 1, 2, 3].flatMap((x) => [9, 10, 11].map((z) => t(x, z, 0, (x + z) % 3 === 0 ? "path" : "stone"))),
    t(0, 8, 0, "path"),
    t(1, 8, 0, "path"),
    t(2, 8, 0),
    t(3, 8, 0),
    { x: 0, z: 7, h: 0, kind: "stairs" as const, dir: "N" as const },
    // Hub (h1)
    ...[0, 1, 2].flatMap((x) => [4, 5, 6].map((z) => t(x, z, 1, x === 1 && z === 5 ? "stone" : "grass"))),
    t(1, 7, 1, "grass"),
    t(2, 7, 1, "grass"),
    // Islet (h1)
    t(5, 4, 1, "grass"),
    t(5, 5, 1),
    t(5, 6, 1, "grass"),
    t(6, 5, 1),
    // Landing (h1) and stairs up to the tower (h2)
    t(0, 1, 1, "grass"),
    t(1, 1, 1),
    { x: 2, z: 1, h: 1, kind: "stairs" as const, dir: "E" as const },
    // Portal tower (h2)
    t(3, 0, 2, "grass"),
    t(4, 0, 2, "grass"),
    t(3, 1, 2, "path"),
    t(4, 1, 2, "path"),
  ],
  bridges: [
    {
      id: "north-bridge",
      cells: [
        { x: 1, z: 3 },
        { x: 1, z: 2 },
      ],
      h: 1,
      activatedBy: ["rose-lever"],
      color: "rose",
    },
    {
      id: "east-bridge",
      cells: [
        { x: 3, z: 5 },
        { x: 4, z: 5 },
      ],
      h: 1,
      activatedBy: ["rose-lever"],
      invert: true,
      color: "rose",
    },
  ],
  switches: [
    { id: "rose-lever", x: 1, z: 5, color: "rose" },
    { id: "violet-lever", x: 6, z: 5, color: "violet" },
  ],
  plates: [{ id: "plate", x: 2, z: 8, color: "teal" }],
  blocks: [{ id: "crate", x: 2, z: 10 }],
  hazards: [
    { id: "grate-1", x: 0, z: 8, disabledBy: ["plate"] },
    { id: "grate-2", x: 1, z: 8, disabledBy: ["plate"] },
  ],
  gears: [
    { id: "g1", x: 3, z: 11 },
    { id: "g2", x: 5, z: 4 },
    { id: "g3", x: 0, z: 1 },
  ],
  decorations: [
    { kind: "rock", x: 2, z: 7, scale: 0.8 },
    { kind: "lamp", x: 3, z: 8 },
    { kind: "lamp", x: 3, z: 0 },
    { kind: "pine", x: 0, z: 4, scale: 0.9 },
    { kind: "flower", x: 2, z: 4, ox: 0.25, oz: -0.25, color: "#c8a2ff" },
    { kind: "flower", x: 5, z: 6, ox: -0.2, oz: 0.2, color: "#ff7eb6" },
    { kind: "tuft", x: 1, z: 7, ox: 0.3, oz: 0.3 },
    { kind: "tuft", x: 0, z: 6, ox: -0.3, oz: 0.3 },
  ],
  start: { x: 0, z: 11, facing: "N" },
  exit: { x: 4, z: 1, activatedBy: ["violet-lever"] },
  hints: [
    { text: "The grates crackle while the plate is empty. Push the crate north onto it.", target: { x: 2, z: 11 } },
    { text: "Don't pull the rose lever yet — cross the east bridge first and power the portal.", target: { x: 6, z: 5 } },
    { text: "Now pull the rose lever: the north bridge rises and leads to the tower.", target: { x: 1, z: 5 } },
  ],
  parMoves: 36,
};
