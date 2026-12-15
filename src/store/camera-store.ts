import { create } from "zustand";

/**
 * Camera orientation, kept apart from game state: rotating the view never
 * changes the puzzle. The view snaps to 90° steps; `dragOffset` is the live,
 * un-snapped rotation while a finger is dragging.
 */
interface CameraState {
  /** Number of quarter turns (unbounded so animation always takes the short way). */
  quarterTurns: number;
  dragOffset: number;
  /** Multiplier on the auto-fitted camera distance (pinch / wheel). */
  zoom: number;
  setZoom: (z: number) => void;
  rotate: (delta: 1 | -1) => void;
  setDragOffset: (rad: number) => void;
  /** Finish a drag: snap to the nearest quarter turn, nudged by flick velocity. */
  endDrag: (velocity: number) => void;
  reset: () => void;
}

const QUARTER = Math.PI / 2;

export const useCamera = create<CameraState>()((set) => ({
  quarterTurns: 0,
  dragOffset: 0,
  zoom: 1,
  setZoom: (z) => set({ zoom: Math.min(1.5, Math.max(0.6, z)) }),
  rotate: (delta) => set((s) => ({ quarterTurns: s.quarterTurns + delta })),
  setDragOffset: (rad) => set({ dragOffset: rad }),
  endDrag: (velocity) =>
    set((s) => {
      const projected = s.dragOffset + velocity * 0.18;
      let turns = Math.round(projected / QUARTER);
      // A clear flick always moves at least one step.
      if (turns === 0 && Math.abs(velocity) > 2.2) turns = velocity > 0 ? 1 : -1;
      return { quarterTurns: s.quarterTurns + turns, dragOffset: 0 };
    }),
  reset: () => set({ quarterTurns: 0, dragOffset: 0, zoom: 1 }),
}));

export const BASE_YAW = Math.PI / 4;

export function cameraYaw(quarterTurns: number, dragOffset: number): number {
  return BASE_YAW + quarterTurns * QUARTER + dragOffset;
}
