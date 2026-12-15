import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getLevel, LEVEL_ORDER } from "@/game/levels";
import type { Performance } from "@/schemas/generation-schema";

export interface LevelRecord {
  bestScore: number;
  bestGears: number;
  bestMoves: number;
  stars: number;
}

export interface Settings {
  sound: boolean;
  highQuality: boolean;
  showGuides: boolean;
}

export interface ArchitectRecord {
  stars: number;
  movesOverPar: number;
  gearRate: number;
}

interface ProgressState {
  unlocked: string[];
  records: Record<string, LevelRecord>;
  /** Most recent solved Architect puzzles (newest last), used to adapt future generations. */
  architectHistory: ArchitectRecord[];
  settings: Settings;
  recordResult: (levelId: string, rec: LevelRecord, unlockNext: string | null) => void;
  recordArchitectResult: (rec: ArchitectRecord) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetProgress: () => void;
}

const DEFAULT_SETTINGS: Settings = { sound: true, highQuality: true, showGuides: true };

/** Progress and settings, persisted to localStorage (MVP persistence per CLAUDE.md). */
export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      unlocked: [LEVEL_ORDER[0]],
      records: {},
      architectHistory: [],
      settings: DEFAULT_SETTINGS,
      recordArchitectResult: (rec) => set((s) => ({ architectHistory: [...s.architectHistory, rec].slice(-10) })),
      recordResult: (levelId, rec, unlockNext) =>
        set((s) => {
          const prev = s.records[levelId];
          const merged: LevelRecord = prev
            ? {
                bestScore: Math.max(prev.bestScore, rec.bestScore),
                bestGears: Math.max(prev.bestGears, rec.bestGears),
                bestMoves: Math.min(prev.bestMoves, rec.bestMoves),
                stars: Math.max(prev.stars, rec.stars),
              }
            : rec;
          const unlocked = new Set(s.unlocked);
          unlocked.add(levelId);
          if (unlockNext) unlocked.add(unlockNext);
          return { records: { ...s.records, [levelId]: merged }, unlocked: [...unlocked] };
        }),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      resetProgress: () => set({ unlocked: [LEVEL_ORDER[0]], records: {}, architectHistory: [] }),
    }),
    {
      name: "pip-pocket-worlds:v1",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ProgressState>;
        return {
          ...current,
          ...p,
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
          unlocked: p.unlocked && p.unlocked.length > 0 ? p.unlocked : current.unlocked,
        };
      },
    },
  ),
);

export function totalScore(records: Record<string, LevelRecord>): number {
  return Object.values(records).reduce((sum, r) => sum + r.bestScore, 0);
}

/** Summarise campaign + Architect play into the signal the Architect adapts to. */
export function playerPerformance(records: Record<string, LevelRecord>, history: ArchitectRecord[]): Performance {
  const samples: ArchitectRecord[] = [...history];
  for (const [id, r] of Object.entries(records)) {
    try {
      const level = getLevel(id);
      samples.push({
        stars: r.stars,
        movesOverPar: r.bestMoves - level.parMoves,
        gearRate: level.gears.length ? r.bestGears / level.gears.length : 1,
      });
    } catch {
      // A record for a level that no longer exists; ignore it.
    }
  }
  if (samples.length === 0) return { levelsCompleted: 0, avgStars: 0, avgMovesOverPar: 0, gearRate: 0 };
  const avg = (f: (s: ArchitectRecord) => number) => samples.reduce((n, s) => n + f(s), 0) / samples.length;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return {
    levelsCompleted: samples.length,
    avgStars: clamp(avg((s) => s.stars), 0, 3),
    avgMovesOverPar: clamp(avg((s) => s.movesOverPar), -100, 500),
    gearRate: clamp(avg((s) => s.gearRate), 0, 1),
  };
}
