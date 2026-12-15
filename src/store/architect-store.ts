import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ArchitectProgress, GenerationResult, RejectionStage } from "@/ai/architect";
import { ArchitectRequestError, fetchArchitectStatus, requestGeneratedLevel, type ArchitectStatus } from "@/ai/client";
import { loadLevel } from "@/game/engine/level-index";
import type { GenerationRequest, Mechanic } from "@/schemas/generation-schema";
import { playSfx } from "@/utils/sfx";
import { useGame } from "./game-store";
import { playerPerformance, useProgress } from "./progress-store";

/**
 * State for the Architect's Workshop: what the player asked for, the request in
 * flight, and the last result (persisted so a refresh doesn't lose a puzzle).
 */
interface ArchitectState {
  difficulty: GenerationRequest["difficulty"];
  theme: GenerationRequest["theme"];
  mechanics: Mechanic[];
  status: "idle" | "loading" | "done" | "error";
  startedAt: number | null;
  error: string | null;
  /** Latest streamed progress for the request in flight. */
  progress: ArchitectProgress | null;
  /** Why the most recent design was rejected. */
  lastRejection: RejectionStage | null;
  result: GenerationResult | null;
  /** Provider connected on the server (null until checked). */
  connection: ArchitectStatus | null;
  setDifficulty: (d: GenerationRequest["difficulty"]) => void;
  setTheme: (t: GenerationRequest["theme"]) => void;
  toggleMechanic: (m: Mechanic) => void;
  checkStatus: () => Promise<void>;
  generate: () => Promise<void>;
  cancel: () => void;
  previewResult: () => void;
  playResult: () => void;
}

let inflight: AbortController | null = null;

const DEFAULT_MECHANICS: Record<GenerationRequest["difficulty"], Mechanic[]> = {
  easy: ["stairs", "bridge", "gears"],
  medium: ["stairs", "bridge", "crate", "gears"],
  hard: ["stairs", "bridge", "crate", "grate", "gears"],
};

export const useArchitect = create<ArchitectState>()(
  persist(
    (set, get) => ({
      difficulty: "easy",
      theme: "garden",
      mechanics: DEFAULT_MECHANICS.easy,
      status: "idle",
      startedAt: null,
      error: null,
      progress: null,
      lastRejection: null,
      result: null,
      connection: null,

      setDifficulty: (difficulty) => set({ difficulty, mechanics: DEFAULT_MECHANICS[difficulty] }),
      setTheme: (theme) => set({ theme }),
      toggleMechanic: (m) =>
        set((s) => ({ mechanics: s.mechanics.includes(m) ? s.mechanics.filter((x) => x !== m) : [...s.mechanics, m] })),

      checkStatus: async () => {
        const connection = await fetchArchitectStatus();
        set({ connection });
      },

      generate: async () => {
        if (get().status === "loading") return;
        inflight?.abort();
        inflight = new AbortController();
        const { difficulty, theme, mechanics } = get();
        const { records, architectHistory } = useProgress.getState();
        const req: GenerationRequest = { difficulty, theme, mechanics, performance: playerPerformance(records, architectHistory) };
        set({ status: "loading", startedAt: Date.now(), error: null, progress: null, lastRejection: null });
        try {
          const result = await requestGeneratedLevel(req, inflight.signal, (progress) =>
            set(
              progress.type === "rejected"
                ? { progress, lastRejection: progress.stage }
                : { progress },
            ),
          );
          set({ status: "done", result, startedAt: null });
          playSfx(result.source === "architect" ? "win" : "toggle");
          get().previewResult();
        } catch (err) {
          if (inflight?.signal.aborted) {
            set({ status: get().result ? "done" : "idle", startedAt: null });
            return;
          }
          set({
            status: "error",
            startedAt: null,
            error: err instanceof ArchitectRequestError ? err.message : "Something went wrong talking to the Architect.",
          });
          playSfx("nope");
        } finally {
          inflight = null;
        }
      },

      cancel: () => inflight?.abort(),

      /** Show the generated island rotating behind the Workshop panel. */
      previewResult: () => {
        const r = get().result;
        if (r) useGame.getState().startCustomLevel(r.level, { preview: true });
      },

      playResult: () => {
        const r = get().result;
        if (r) useGame.getState().startCustomLevel(r.level);
      },
    }),
    {
      name: "pip-pocket-worlds:architect",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ difficulty: s.difficulty, theme: s.theme, mechanics: s.mechanics, result: s.result }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ArchitectState>;
        // Local storage is user-editable: re-validate a saved puzzle before trusting it.
        let result = p.result ?? null;
        if (result) {
          const loaded = loadLevel(result.level);
          result = loaded.ok ? { ...result, level: loaded.level } : null;
        }
        return { ...current, ...p, result, status: result ? "done" : "idle" };
      },
    },
  ),
);
