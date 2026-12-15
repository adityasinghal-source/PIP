import type { Cell, Dir } from "@/schemas/level-schema";

/** Grid conventions: +x is East, +z is South (screen-down when unrotated). */
export const DIRS: readonly Dir[] = ["N", "E", "S", "W"];

export const DIR_VEC: Record<Dir, Cell> = {
  N: { x: 0, z: -1 },
  E: { x: 1, z: 0 },
  S: { x: 0, z: 1 },
  W: { x: -1, z: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = { N: "S", E: "W", S: "N", W: "E" };

export function cellKey(x: number, z: number): string {
  return `${x},${z}`;
}

export function step(c: Cell, d: Dir): Cell {
  return { x: c.x + DIR_VEC[d].x, z: c.z + DIR_VEC[d].z };
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.z === b.z;
}

/** Returns the direction from a to an orthogonally adjacent b, or null. */
export function dirBetween(a: Cell, b: Cell): Dir | null {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx === 1 && dz === 0) return "E";
  if (dx === -1 && dz === 0) return "W";
  if (dx === 0 && dz === 1) return "S";
  if (dx === 0 && dz === -1) return "N";
  return null;
}

/** Yaw (radians, around +Y) that makes a model whose front faces +Z look along `d`. */
export function dirToYaw(d: Dir): number {
  const v = DIR_VEC[d];
  return Math.atan2(v.x, v.z);
}
