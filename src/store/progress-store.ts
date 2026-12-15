import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { LEVEL_ORDER } from "@/game/levels";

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

interface ProgressState {
  unlocked: string[];
  records: Record<string, LevelRecord>;
  settings: Settings;
  recordResult: (levelId: string, rec: LevelRecord, unlockNext: string | null) => void;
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
      settings: DEFAULT_SETTINGS,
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
      resetProgress: () => set({ unlocked: [LEVEL_ORDER[0]], records: {} }),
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
