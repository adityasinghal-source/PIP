"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { LevelIndex } from "@/game/engine/level-index";
import { isControllerActive } from "@/game/engine/rules";
import type { Plate } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";
import { MECH_COLORS } from "./palette";

/** A round plate that sinks and glows while Pip or a crate weighs it down. */
export function PressurePlate({ idx, plate, y }: { idx: LevelIndex; plate: Plate; y: number }) {
  const top = useRef<THREE.Mesh>(null);
  const col = MECH_COLORS[plate.color];
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: col.base, emissive: col.glow, emissiveIntensity: 0.1, roughness: 0.35 }),
    [col.base, col.glow],
  );
  const handlers = useMemo(() => fixedCellHandlers({ x: plate.x, z: plate.z }), [plate.x, plate.z]);

  useFrame((_, dt) => {
    const game = useGame.getState().game;
    if (!game || !top.current) return;
    const pressed = isControllerActive(idx, game, plate.id);
    const ty = pressed ? 0.025 : 0.055;
    top.current.position.y += (ty - top.current.position.y) * Math.min(1, dt * 12);
    mat.emissiveIntensity += ((pressed ? 1.4 : 0.12) - mat.emissiveIntensity) * Math.min(1, dt * 8);
  });

  return (
    <group position={[plate.x, y, plate.z]} {...handlers}>
      <mesh position={[0, 0.015, 0]} receiveShadow>
        <cylinderGeometry args={[0.4, 0.42, 0.03, 32]} />
        <meshStandardMaterial color="#6f7687" roughness={0.6} />
      </mesh>
      <mesh ref={top} position={[0, 0.055, 0]} material={mat} receiveShadow>
        <cylinderGeometry args={[0.32, 0.34, 0.05, 32]} />
      </mesh>
    </group>
  );
}
