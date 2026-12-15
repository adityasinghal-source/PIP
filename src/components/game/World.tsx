"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { LevelIndex } from "@/game/engine/level-index";
import { useGame } from "@/store/game-store";
import { Bridge } from "./Bridge";
import { CameraRig } from "./CameraRig";
import { Crate } from "./Crate";
import { Decorations } from "./Decorations";
import { Clouds, Lights } from "./Environment";
import { Gear } from "./Gear";
import { Island } from "./Island";
import { Lever } from "./Lever";
import { Overlays } from "./Overlays";
import { PALETTES } from "./palette";
import { Pip } from "./Pip";
import { Portal } from "./Portal";
import { floorY } from "./positions";
import { PressurePlate } from "./PressurePlate";
import { SparkGrate } from "./SparkGrate";

/** Everything in the 3D scene for one level. Reads level data; never mutates it. */
export function World({ idx, highQuality }: { idx: LevelIndex; highQuality: boolean }) {
  const screen = useGame((s) => s.screen);
  const level = idx.level;
  const pal = PALETTES[level.theme];
  const { minX, maxX, minZ, maxZ, maxH } = idx.bounds;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const radius = Math.hypot(maxX - minX + 1, maxZ - minZ + 1) / 2 + 0.6;
  const float = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (float.current) float.current.position.y = Math.sin(clock.elapsedTime * 0.6) * 0.04;
  });

  return (
    <>
      <Lights pal={pal} radius={radius} shadows={highQuality} />
      <CameraRig radius={radius} focusY={maxH * 0.35} showcase={screen !== "playing"} frame={screen === "workshop" ? "workshop" : "center"} />
      <Clouds radius={radius} />
      <group ref={float}>
        <group position={[-cx, 0, -cz]}>
          <Island idx={idx} highQuality={highQuality} />
          <Decorations idx={idx} />
          {level.bridges.map((b) => (
            <Bridge key={b.id} idx={idx} bridge={b} />
          ))}
          {level.switches.map((s) => (
            <Lever key={s.id} sw={s} y={floorY(idx, s)} />
          ))}
          {level.plates.map((p) => (
            <PressurePlate key={p.id} idx={idx} plate={p} y={floorY(idx, p)} />
          ))}
          {level.hazards.map((h) => (
            <SparkGrate key={h.id} idx={idx} hazard={h} y={floorY(idx, h)} />
          ))}
          {level.gears.map((g) => (
            <Gear key={g.id} gear={g} y={floorY(idx, g)} />
          ))}
          {level.blocks.map((b) => (
            <Crate key={b.id} idx={idx} blockId={b.id} />
          ))}
          <Portal idx={idx} y={floorY(idx, level.exit)} />
          <Pip idx={idx} />
          <Overlays idx={idx} />
        </group>
      </group>
    </>
  );
}
