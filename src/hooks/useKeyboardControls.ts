"use client";

import { useEffect } from "react";
import { DIR_VEC, DIRS } from "@/game/engine/grid";
import type { Dir } from "@/schemas/level-schema";
import { cameraYaw, useCamera } from "@/store/camera-store";
import { useGame } from "@/store/game-store";

/**
 * Pick the grid direction that best matches a screen direction, given the
 * camera yaw. In the diagonal view, "up" means up-and-to-the-right on screen.
 */
function screenToGrid(key: "up" | "right" | "down" | "left"): Dir {
  const { quarterTurns } = useCamera.getState();
  const yaw = cameraYaw(quarterTurns, 0);
  const f = { x: -Math.sin(yaw), z: -Math.cos(yaw) }; // into the screen
  const r = { x: Math.cos(yaw), z: -Math.sin(yaw) }; // screen right
  const want =
    key === "up"
      ? { x: f.x + r.x, z: f.z + r.z }
      : key === "right"
        ? { x: r.x - f.x, z: r.z - f.z }
        : key === "down"
          ? { x: -f.x - r.x, z: -f.z - r.z }
          : { x: f.x - r.x, z: f.z - r.z };
  let best: Dir = "N";
  let bestDot = -Infinity;
  for (const d of DIRS) {
    const dot = DIR_VEC[d].x * want.x + DIR_VEC[d].z * want.z;
    if (dot > bestDot) {
      bestDot = dot;
      best = d;
    }
  }
  return best;
}

const MOVE_KEYS: Record<string, "up" | "right" | "down" | "left"> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowRight: "right",
  KeyD: "right",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
};

/** Desktop shortcuts: move, rotate, undo, restart, hint. */
export function useKeyboardControls(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat && !MOVE_KEYS[e.code]) return;
      const g = useGame.getState();
      if (g.modal) return;
      const move = MOVE_KEYS[e.code];
      if (move) {
        e.preventDefault();
        g.stepDir(screenToGrid(move));
        return;
      }
      switch (e.code) {
        case "KeyQ":
          useCamera.getState().rotate(-1);
          break;
        case "KeyE":
          useCamera.getState().rotate(1);
          break;
        case "KeyZ":
        case "Backspace":
          g.undo();
          break;
        case "KeyR":
          g.restart();
          break;
        case "KeyH":
          g.showHint();
          break;
        case "Space":
        case "Enter":
          if (g.game) g.tapCell(g.game.pip);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
