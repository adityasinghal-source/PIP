"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { LevelIndex } from "@/game/engine/level-index";
import { isHazardActive } from "@/game/engine/rules";
import type { Hazard } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";

const barGeo = new THREE.BoxGeometry(0.08, 0.04, 0.8);
const boltGeo = new THREE.BoxGeometry(0.03, 0.22, 0.03);

/** A metal grate that crackles with sparks while live. Stepping on it costs a life. */
export function SparkGrate({ idx, hazard, y }: { idx: LevelIndex; hazard: Hazard; y: number }) {
  const bolts = useRef<THREE.Group>(null);
  const handlers = useMemo(() => fixedCellHandlers({ x: hazard.x, z: hazard.z }), [hazard.x, hazard.z]);
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#596173", metalness: 0.6, roughness: 0.4, emissive: "#5ff5ff", emissiveIntensity: 0 }), []);
  const boltMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#bffaff", toneMapped: false, transparent: true }), []);

  useFrame(() => {
    const game = useGame.getState().game;
    if (!game || !bolts.current) return;
    const live = isHazardActive(idx, game, hazard);
    metal.emissiveIntensity = live ? 0.25 + Math.random() * 0.35 : 0;
    bolts.current.visible = live;
    if (live) {
      bolts.current.children.forEach((c) => {
        c.visible = Math.random() > 0.35;
        c.position.set((Math.random() - 0.5) * 0.7, 0.1 + Math.random() * 0.08, (Math.random() - 0.5) * 0.7);
        c.rotation.set(Math.random() * 1.2 - 0.6, Math.random() * 3, Math.random() * 1.2 - 0.6);
        c.scale.y = 0.5 + Math.random();
      });
      boltMat.opacity = 0.6 + Math.random() * 0.4;
    }
  });

  return (
    <group position={[hazard.x, y, hazard.z]} {...handlers}>
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[0.88, 0.02, 0.88]} />
        <meshStandardMaterial color="#2e3443" roughness={0.8} />
      </mesh>
      {[-0.3, -0.15, 0, 0.15, 0.3].map((x) => (
        <mesh key={x} geometry={barGeo} material={metal} position={[x, 0.035, 0]} />
      ))}
      <group ref={bolts}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} geometry={boltGeo} material={boltMat} />
        ))}
      </group>
    </group>
  );
}
