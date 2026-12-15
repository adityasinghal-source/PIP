import type { MechanismColor, Theme } from "@/schemas/level-schema";

/** Restrained, harmonious colours per world. All 3D colours live here. */
export interface ThemePalette {
  grass: string[];
  path: string;
  paver: string;
  stone: string;
  stonePaver: string;
  wood: string;
  woodPlank: string;
  side: string;
  sideDark: string;
  rock: string;
  rockDark: string;
  water: string;
  sky: [string, string, string];
  sun: string;
  hemiSky: string;
  hemiGround: string;
}

export const PALETTES: Record<Theme, ThemePalette> = {
  garden: {
    grass: ["#7fd05e", "#76c957", "#86d665", "#7acc5a"],
    path: "#eadbb8",
    paver: "#d8c49c",
    stone: "#cfd2da",
    stonePaver: "#bfc3cd",
    wood: "#c88f5c",
    woodPlank: "#b97f4d",
    side: "#a9764b",
    sideDark: "#8d603b",
    rock: "#8e93a3",
    rockDark: "#767b8c",
    water: "#5fcbe8",
    sky: ["#9fdcf7", "#d9f1f7", "#fff0d9"],
    sun: "#fff1d6",
    hemiSky: "#e3f5ff",
    hemiGround: "#9bcf8a",
  },
  workshop: {
    grass: ["#86c95f", "#7ec158", "#8ccf66", "#80c45b"],
    path: "#e3cfa6",
    paver: "#cfb88e",
    stone: "#c9c4be",
    stonePaver: "#b8b2ab",
    wood: "#c98e57",
    woodPlank: "#b77c47",
    side: "#8e6f5c",
    sideDark: "#735746",
    rock: "#857a74",
    rockDark: "#6c625d",
    water: "#5fc3d8",
    sky: ["#ffcf9e", "#ffe6c8", "#fff6ea"],
    sun: "#ffe7c4",
    hemiSky: "#fff0dc",
    hemiGround: "#c9a27e",
  },
  citadel: {
    grass: ["#94d67f", "#8bce77", "#9ddc88", "#90d27b"],
    path: "#efe3cf",
    paver: "#dccdb4",
    stone: "#e1dbe9",
    stonePaver: "#cec6da",
    wood: "#c38d63",
    woodPlank: "#b07c53",
    side: "#c8bfd6",
    sideDark: "#ada3bf",
    rock: "#9f96b5",
    rockDark: "#857c9c",
    water: "#7fd3ef",
    sky: ["#bfb2ff", "#e9d9ff", "#ffe3ee"],
    sun: "#fff0e6",
    hemiSky: "#efe8ff",
    hemiGround: "#b7a7d1",
  },
};

export const MECH_COLORS: Record<MechanismColor, { base: string; glow: string }> = {
  amber: { base: "#ffb23e", glow: "#ffcf5a" },
  teal: { base: "#2ec4b6", glow: "#5ff5e6" },
  rose: { base: "#ff6f91", glow: "#ff9cb4" },
  violet: { base: "#9b7bff", glow: "#c3adff" },
};

export const PIP_COLORS = {
  shell: "#f7f2e8",
  shellShade: "#e7dfd0",
  accent: "#ff8a3d",
  visor: "#1b2433",
  eye: "#79f2ff",
  limb: "#3a4356",
};

/** Deterministic pseudo-random in [0,1) for stable per-tile variation. */
export function hash2(x: number, z: number, salt = 0): number {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
