"use client";

import { Component, Suspense, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { useDragRotate } from "@/hooks/useDragRotate";
import { useGame } from "@/store/game-store";
import { useProgress } from "@/store/progress-store";
import { World } from "./World";

class CanvasErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(err: unknown) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div className="glass-panel max-w-sm rounded-3xl p-6">
            <p className="font-display text-xl text-ink">Pip can&apos;t see the island</p>
            <p className="mt-2 text-sm text-ink/70">
              Your browser could not start 3D graphics (WebGL). Try another browser or enable hardware acceleration.
            </p>
            <p className="mt-3 text-xs text-ink/40">{this.state.error}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** The always-mounted 3D view. On the home screen it doubles as an animated backdrop. */
export default function GameCanvas() {
  const wrap = useRef<HTMLDivElement>(null);
  const idx = useGame((s) => s.idx);
  const screen = useGame((s) => s.screen);
  const modal = useGame((s) => s.modal);
  const levelId = useGame((s) => s.levelId);
  const hq = useProgress((s) => s.settings.highQuality);

  useDragRotate(wrap, screen === "playing" && modal === null);

  return (
    <div ref={wrap} className="absolute inset-0 touch-none select-none" aria-label="3D puzzle view">
      <CanvasErrorBoundary>
        <Canvas
          key={hq ? "hq" : "lq"}
          // three r18x removed PCFSoftShadowMap; ask for PCF directly to avoid the fallback warning.
          shadows={hq ? "percentage" : false}
          dpr={hq ? [1, 2] : [1, 1.25]}
          camera={{ fov: 30, near: 0.5, far: 220, position: [18, 14, 18] }}
          gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, powerPreference: "high-performance" }}
          onPointerMissed={() => useGame.getState().dismissHint()}
        >
          <Suspense fallback={null}>{idx && <World key={levelId ?? "none"} idx={idx} highQuality={hq} />}</Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
