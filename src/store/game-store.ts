import { create } from "zustand";
import { dirBetween, cellKey, sameCell, DIRS, step as stepCell } from "@/game/engine/grid";
import { buildLevelIndex, type LevelIndex } from "@/game/engine/level-index";
import { findPath } from "@/game/engine/pathfinding";
import {
  blockAt,
  createInitialState,
  isOnSwitch,
  toggleSwitch,
  tryStep,
  type GameEvent,
  type GameState,
} from "@/game/engine/rules";
import { getLevel, nextLevelId } from "@/game/levels";
import { scoreLevel, type ScoreBreakdown } from "@/game/scoring/score";
import type { Cell, Dir, Level } from "@/schemas/level-schema";
import { playSfx } from "@/utils/sfx";
import { useCamera } from "./camera-store";
import { useProgress } from "./progress-store";

export type Screen = "home" | "worlds" | "workshop" | "playing";
export type Modal = "howto" | "settings" | null;

export interface TapMarker {
  id: number;
  cell: Cell;
  ok: boolean;
}

export interface LifeEffect {
  id: number;
  reason: "fall" | "zap";
  at: Cell;
}

export interface Toast {
  id: number;
  text: string;
  tone: "info" | "good" | "bad";
}

interface GameStore {
  // --- UI ---
  screen: Screen;
  modal: Modal;
  setScreen: (s: Screen) => void;
  setModal: (m: Modal) => void;

  // --- Level ---
  levelId: string | null;
  level: Level | null;
  idx: LevelIndex | null;
  loadError: string | null;
  game: GameState | null;
  history: GameState[];
  result: ScoreBreakdown | null;
  resultId: number;

  // --- Movement pipeline (logic advances one cell per finished step animation) ---
  queue: Dir[];
  queueDanger: boolean;
  afterQueue: "toggle" | null;
  retarget: Cell | null;
  stepping: boolean;
  stepFrom: Cell | null;
  stepId: number;
  /** Bumped when Pip should snap to its logical position (undo, restart, respawn). */
  snapId: number;
  effect: LifeEffect | null;

  // --- Feedback ---
  selected: boolean;
  pokeId: number;
  marker: TapMarker | null;
  hintIndex: number;
  hint: { id: number; text: string; target?: Cell } | null;
  toast: Toast | null;

  // --- Actions ---
  /** Load a level. With `preview`, it becomes the home-screen backdrop instead of starting play. */
  startLevel: (id: string, opts?: { preview?: boolean }) => void;
  /** Load an already-validated level (e.g. from the Architect). Never pass unvalidated data. */
  startCustomLevel: (level: Level, opts?: { preview?: boolean }) => void;
  restart: () => void;
  undo: () => void;
  tapCell: (c: Cell) => void;
  tapPip: () => void;
  stepDir: (d: Dir) => void;
  completeStep: () => void;
  showHint: () => void;
  dismissHint: () => void;
  goNext: () => void;
}

let uid = 1;
const nextId = () => uid++;

export const useGame = create<GameStore>()((set, get) => {
  // -------------------------------------------------------------------------
  // Internal helpers
  // -------------------------------------------------------------------------

  const toast = (text: string, tone: Toast["tone"] = "info") => set({ toast: { id: nextId(), text, tone } });

  /** Translate rule events into sound, toasts and progress. */
  const handleEvents = (events: GameEvent[], after: GameState) => {
    for (const e of events) {
      switch (e.type) {
        case "step":
          playSfx("step");
          break;
        case "push":
          playSfx("push");
          break;
        case "toggle":
          playSfx("toggle");
          setTimeout(() => playSfx("bridge"), 160);
          break;
        case "gear":
          setTimeout(() => playSfx("gear"), 150);
          break;
        case "blockFell":
          toast("The crate tumbled into the clouds…", "bad");
          break;
        case "lifeLost":
          playSfx("ouch");
          toast(e.reason === "zap" ? "Zap! Pip lost an energy cell." : "Whoops! Pip fell — one energy cell lost.", "bad");
          break;
        case "won":
          finishLevel(after);
          break;
        case "lost":
          setTimeout(() => playSfx("lose"), 400);
          break;
      }
    }
  };

  const finishLevel = (final: GameState) => {
    const { level, levelId } = get();
    if (!level || !levelId) return;
    const result = scoreLevel(final.moves, level.parMoves, final.collected.length, level.gears.length);
    set({ result, resultId: nextId(), hint: null });
    setTimeout(() => playSfx("win"), 250);
    if (level.source === "architect") {
      // Generated puzzles don't touch campaign progress, but they do inform the next generation.
      useProgress.getState().recordArchitectResult({
        stars: result.stars,
        movesOverPar: result.moves - result.par,
        gearRate: level.gears.length ? result.gearCount / level.gears.length : 1,
      });
      return;
    }
    useProgress.getState().recordResult(
      levelId,
      { bestScore: result.total, bestGears: result.gearCount, bestMoves: result.moves, stars: result.stars },
      nextLevelId(levelId),
    );
  };

  /** Take the next queued step (or the queued lever pull). */
  const advance = () => {
    const { idx, game, queue, afterQueue, queueDanger } = get();
    if (!idx || !game) return;
    if (game.status !== "playing") {
      set({ queue: [], afterQueue: null, stepping: false });
      return;
    }

    if (queue.length > 0) {
      const [d, ...rest] = queue;
      const danger = queueDanger && rest.length === 0;
      const res = tryStep(idx, game, d, { allowPush: true, allowDanger: danger });
      if (!res) {
        set({ queue: [], afterQueue: null, stepping: false });
        return;
      }
      const lost = res.events.find((e) => e.type === "lifeLost");
      set({
        game: res.state,
        queue: lost ? [] : rest,
        afterQueue: lost ? null : afterQueue,
        stepping: true,
        stepFrom: game.pip,
        stepId: get().stepId + 1,
        effect: lost && lost.type === "lifeLost" ? { id: nextId(), reason: lost.reason, at: lost.at } : null,
      });
      handleEvents(res.events, res.state);
      return;
    }

    if (afterQueue === "toggle") {
      const res = toggleSwitch(idx, game);
      set({ afterQueue: null, stepping: false });
      if (res) {
        set({ game: res.state });
        handleEvents(res.events, res.state);
      }
      return;
    }
    set({ stepping: false });
  };

  const pushHistory = () => {
    const { game, history } = get();
    if (!game) return;
    set({ history: [...history.slice(-99), game] });
  };

  const feedback = (cell: Cell, ok: boolean) => set({ marker: { id: nextId(), cell, ok } });

  /**
   * Decide what a tap on `c` means and queue it. Assumes Pip is idle.
   * `autoPull`: tapping a lever walks there and pulls it; keyboard steps only walk.
   */
  const plan = (c: Cell, autoPull = true) => {
    const { idx, game } = get();
    if (!idx || !game || game.status !== "playing") return;
    const k = cellKey(c.x, c.z);

    // Tap on Pip's own cell: pull the lever underneath, or just say hi.
    if (sameCell(c, game.pip)) {
      if (isOnSwitch(idx, game)) {
        pushHistory();
        set({ queue: [], afterQueue: "toggle", queueDanger: false });
        advance();
      } else {
        get().tapPip();
      }
      return;
    }

    // Tap on a crate: push it if adjacent, otherwise walk next to it.
    if (blockAt(game, c.x, c.z)) {
      const d = dirBetween(game.pip, c);
      if (d && tryStep(idx, game, d, { allowPush: true, allowDanger: false })) {
        pushHistory();
        feedback(c, true);
        set({ queue: [d], afterQueue: null, queueDanger: false });
        advance();
        return;
      }
      if (d) {
        feedback(c, false);
        playSfx("nope");
        toast("That crate won't budge from this side.");
        return;
      }
      let best: Dir[] | null = null;
      for (const nd of DIRS) {
        const n = stepCell(c, nd);
        const p = findPath(idx, game, n);
        if (p && (!best || p.length < best.length)) best = p;
      }
      if (best && best.length > 0) {
        pushHistory();
        feedback(c, true);
        set({ queue: best, afterQueue: null, queueDanger: false });
        advance();
      } else {
        feedback(c, false);
        playSfx("nope");
      }
      return;
    }

    const path = findPath(idx, game, c);
    if (path && path.length > 0) {
      pushHistory();
      feedback(c, true);
      set({ queue: path, afterQueue: autoPull && idx.switchAt.has(k) ? "toggle" : null, queueDanger: false });
      advance();
      return;
    }

    // A deliberate tap on an adjacent dangerous cell is honoured (it costs a life).
    const d = dirBetween(game.pip, c);
    if (d && tryStep(idx, game, d, { allowPush: false, allowDanger: true })) {
      pushHistory();
      feedback(c, false);
      set({ queue: [d], afterQueue: null, queueDanger: true });
      advance();
      return;
    }

    feedback(c, false);
    playSfx("nope");
  };

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  return {
    screen: "home",
    modal: null,
    setScreen: (screen) => set({ screen, modal: null }),
    setModal: (modal) => set({ modal }),

    levelId: null,
    level: null,
    idx: null,
    loadError: null,
    game: null,
    history: [],
    result: null,
    resultId: 0,

    queue: [],
    queueDanger: false,
    afterQueue: null,
    retarget: null,
    stepping: false,
    stepFrom: null,
    stepId: 0,
    snapId: 0,
    effect: null,

    selected: true,
    pokeId: 0,
    marker: null,
    hintIndex: 0,
    hint: null,
    toast: null,

    startLevel: (id, opts) => {
      try {
        get().startCustomLevel(getLevel(id), opts);
      } catch (err) {
        const preview = !!opts?.preview;
        set({ loadError: err instanceof Error ? err.message : String(err), screen: preview ? get().screen : "playing" });
      }
    },

    startCustomLevel: (level, opts) => {
      const preview = !!opts?.preview;
      try {
        const idx = buildLevelIndex(level);
        useCamera.getState().reset();
        set({
          levelId: level.id,
          level,
          idx,
          loadError: null,
          game: createInitialState(level),
          history: [],
          result: null,
          queue: [],
          afterQueue: null,
          retarget: null,
          stepping: false,
          stepFrom: null,
          snapId: get().snapId + 1,
          effect: null,
          marker: null,
          hintIndex: 0,
          hint: null,
          toast: !preview && level.intro ? { id: nextId(), text: level.intro, tone: "info" } : null,
          screen: preview ? get().screen : "playing",
          modal: preview ? get().modal : null,
        });
      } catch (err) {
        set({ loadError: err instanceof Error ? err.message : String(err), screen: preview ? get().screen : "playing" });
      }
    },

    restart: () => {
      const { level } = get();
      if (!level) return;
      set({
        game: createInitialState(level),
        history: [],
        result: null,
        queue: [],
        afterQueue: null,
        retarget: null,
        stepping: false,
        stepFrom: null,
        snapId: get().snapId + 1,
        effect: null,
        marker: null,
        hint: null,
      });
      playSfx("tap");
    },

    undo: () => {
      const { history, game } = get();
      if (!game || game.status !== "playing" || history.length === 0) return;
      const prev = history[history.length - 1];
      set({
        // Undo rewinds the puzzle, not the energy you already lost.
        game: { ...prev, lives: Math.min(prev.lives, game.lives) },
        history: history.slice(0, -1),
        queue: [],
        afterQueue: null,
        retarget: null,
        stepping: false,
        stepFrom: null,
        snapId: get().snapId + 1,
        effect: null,
      });
      playSfx("tap");
    },

    tapCell: (c) => {
      const { game, stepping } = get();
      if (!game || game.status !== "playing") return;
      if (stepping) {
        // Re-plan as soon as the current step lands, so input stays responsive.
        set({ retarget: c, queue: [], afterQueue: null });
        return;
      }
      plan(c);
    },

    tapPip: () => {
      playSfx("tap");
      set({ selected: true, pokeId: get().pokeId + 1 });
    },

    stepDir: (d) => {
      const { game, stepping } = get();
      if (!game || game.status !== "playing" || stepping) return;
      plan(stepCell(game.pip, d), false);
    },

    completeStep: () => {
      const { retarget } = get();
      set({ stepping: false, effect: null });
      if (retarget) {
        set({ retarget: null });
        plan(retarget);
        return;
      }
      advance();
    },

    showHint: () => {
      const { level, hintIndex } = get();
      if (!level || level.hints.length === 0) return;
      const h = level.hints[hintIndex % level.hints.length];
      set({ hint: { id: nextId(), text: h.text, target: h.target }, hintIndex: hintIndex + 1 });
      playSfx("tap");
    },

    dismissHint: () => set({ hint: null }),

    goNext: () => {
      const { levelId, level } = get();
      if (level?.source === "architect") {
        set({ screen: "workshop" });
        return;
      }
      const next = levelId ? nextLevelId(levelId) : null;
      if (next) get().startLevel(next);
      else set({ screen: "worlds" });
    },
  };
});
