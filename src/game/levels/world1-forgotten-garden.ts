import type { LevelInput } from "@/schemas/level-schema";

/**
 * World 1 — The Forgotten Garden (easy).
 * Teaches: walking, stairs, pulling a lever, crossing a bridge.
 *
 *   x→   0    1    2    3    4    5    6    7    8
 *  z0   G1g  G1T  G0   G0   G0P
 *  z1   G1@  G1   G0   P0   G1L                 G1   G1g
 *  z2   G1R  S0^  P0   P0   P1   =    =    P1   P1★
 *  z3        P0   P0   ~~   S0^                 G1P  G1R
 *  z4        G0T  G0⚑  P0   G0g
 *
 *  @ start  ★ exit  ⚑ lever  = bridge  ^ stairs (ascending north)
 */
export const forgottenGarden: LevelInput = {
  id: "w1-forgotten-garden",
  name: "The Forgotten Garden",
  world: 1,
  worldName: "The Forgotten Garden",
  theme: "garden",
  difficulty: "easy",
  intro: "The old garden bridge is folded away. Find the lever to bring it back.",
  tiles: [
    // Start ledge (raised)
    { x: 0, z: 0, h: 1, kind: "grass" },
    { x: 1, z: 0, h: 1, kind: "grass" },
    { x: 0, z: 1, h: 1, kind: "grass" },
    { x: 1, z: 1, h: 1, kind: "grass" },
    { x: 0, z: 2, h: 1, kind: "grass" },
    { x: 1, z: 2, h: 0, kind: "stairs", dir: "N" },
    // Lower lawn
    { x: 2, z: 0, h: 0, kind: "grass" },
    { x: 3, z: 0, h: 0, kind: "grass" },
    { x: 4, z: 0, h: 0, kind: "grass" },
    { x: 2, z: 1, h: 0, kind: "grass" },
    { x: 3, z: 1, h: 0, kind: "path" },
    { x: 2, z: 2, h: 0, kind: "path" },
    { x: 3, z: 2, h: 0, kind: "path" },
    { x: 1, z: 3, h: 0, kind: "path" },
    { x: 2, z: 3, h: 0, kind: "path" },
    { x: 3, z: 3, h: 0, kind: "water" },
    { x: 1, z: 4, h: 0, kind: "grass" },
    { x: 2, z: 4, h: 0, kind: "grass" },
    { x: 3, z: 4, h: 0, kind: "path" },
    { x: 4, z: 4, h: 0, kind: "grass" },
    // Bridge head (raised) and its stairs
    { x: 4, z: 1, h: 1, kind: "grass" },
    { x: 4, z: 2, h: 1, kind: "path" },
    { x: 4, z: 3, h: 0, kind: "stairs", dir: "N" },
    // Portal island
    { x: 7, z: 1, h: 1, kind: "grass" },
    { x: 8, z: 1, h: 1, kind: "grass" },
    { x: 7, z: 2, h: 1, kind: "path" },
    { x: 8, z: 2, h: 1, kind: "path" },
    { x: 7, z: 3, h: 1, kind: "grass" },
    { x: 8, z: 3, h: 1, kind: "grass" },
  ],
  bridges: [
    {
      id: "garden-bridge",
      cells: [
        { x: 5, z: 2 },
        { x: 6, z: 2 },
      ],
      h: 1,
      activatedBy: ["lever"],
      color: "amber",
    },
  ],
  switches: [{ id: "lever", x: 2, z: 4, color: "amber" }],
  gears: [
    { id: "g1", x: 0, z: 0 },
    { id: "g2", x: 4, z: 4 },
    { id: "g3", x: 8, z: 1 },
  ],
  decorations: [
    { kind: "tree", x: 1, z: 0, scale: 1.05 },
    { kind: "rock", x: 0, z: 2, scale: 0.9, rot: 0.6 },
    { kind: "pine", x: 4, z: 0, scale: 1.1 },
    { kind: "bush", x: 2, z: 0, scale: 0.9 },
    { kind: "lamp", x: 4, z: 1 },
    { kind: "tree", x: 1, z: 4, scale: 0.9, rot: 1.2 },
    { kind: "pine", x: 7, z: 3, scale: 0.95 },
    { kind: "rock", x: 8, z: 3, scale: 0.7, rot: 2.1 },
    // Non-blocking garnish
    { kind: "flower", x: 2, z: 1, ox: -0.25, oz: 0.2, color: "#ff7eb6" },
    { kind: "flower", x: 2, z: 1, ox: 0.22, oz: -0.18, color: "#ffd166" },
    { kind: "flower", x: 3, z: 0, ox: 0.25, oz: 0.25, color: "#ffffff" },
    { kind: "tuft", x: 3, z: 0, ox: -0.2, oz: -0.15 },
    { kind: "mushroom", x: 0, z: 1, ox: -0.3, oz: 0.3, scale: 0.9 },
    { kind: "tuft", x: 1, z: 1, ox: 0.3, oz: -0.3 },
    { kind: "flower", x: 7, z: 1, ox: -0.2, oz: -0.2, color: "#c8a2ff" },
    { kind: "flower", x: 7, z: 1, ox: 0.25, oz: 0.15, color: "#ff7eb6" },
    { kind: "tuft", x: 2, z: 4, ox: -0.32, oz: 0.3 },
    { kind: "tuft", x: 4, z: 4, ox: 0.3, oz: 0.3 },
    { kind: "flower", x: 1, z: 4, ox: 0.3, oz: -0.3, color: "#ffd166" },
  ],
  start: { x: 0, z: 1, facing: "E" },
  exit: { x: 8, z: 2 },
  hints: [
    { text: "Tap the stone stairs to walk Pip down onto the lawn.", target: { x: 1, z: 3 } },
    { text: "Tap the lever — Pip will walk over and pull it.", target: { x: 2, z: 4 } },
    { text: "The bridge is back! Climb the far stairs and cross to the glowing portal.", target: { x: 4, z: 2 } },
  ],
  parMoves: 18,
};
