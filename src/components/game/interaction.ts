import type { ThreeEvent } from "@react-three/fiber";
import { create } from "zustand";
import type { Cell } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";

/** Pixels a pointer may travel between down and up and still count as a tap. */
const TAP_SLOP = 10;

interface HoverState {
  cell: Cell | null;
  set: (c: Cell | null) => void;
}

/** Hovered cell (desktop only), kept out of the game store to avoid re-renders. */
export const useHover = create<HoverState>()((set) => ({
  cell: null,
  set: (cell) => set({ cell }),
}));

function canInteract(): boolean {
  const s = useGame.getState();
  return s.screen === "playing" && s.modal === null && !!s.game && s.game.status === "playing";
}

/** Shared pointer handlers: every clickable thing in the world resolves to a grid cell. */
export function cellHandlers(resolve: (e: ThreeEvent<MouseEvent | PointerEvent>) => Cell | null) {
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > TAP_SLOP || !canInteract()) return;
      const c = resolve(e);
      if (!c) return;
      e.stopPropagation();
      useGame.getState().tapCell(c);
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (e.pointerType !== "mouse" || !canInteract()) return;
      const c = resolve(e);
      if (!c) return;
      e.stopPropagation();
      const cur = useHover.getState().cell;
      if (!cur || cur.x !== c.x || cur.z !== c.z) useHover.getState().set(c);
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      useHover.getState().set(null);
      document.body.style.cursor = "";
    },
  };
}

export function fixedCellHandlers(cell: Cell) {
  return cellHandlers(() => cell);
}
