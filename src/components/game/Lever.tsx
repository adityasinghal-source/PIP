"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import type { Switch } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";
import { MECH_COLORS } from "./palette";

const OFF_ANGLE = -0.65;
const ON_ANGLE = 0.65;

/** A floor lever. Its gem lights up in the colour of the mechanism it drives. */
export function Lever({ sw, y }: { sw: Switch; y: number }) {
  const arm = useRef<THREE.Group>(null);
  const angle = useRef<number | null>(null);
  const col = MECH_COLORS[sw.color];
  const gemMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: col.base, emissive: col.glow, emissiveIntensity: 0.2, roughness: 0.3 }),
    [col.base, col.glow],
  );
  const knobMat = useMemo(() => new THREE.MeshStandardMaterial({ color: col.base, roughness: 0.35 }), [col.base]);
  const handlers = useMemo(() => fixedCellHandlers({ x: sw.x, z: sw.z }), [sw.x, sw.z]);

  useFrame((_, dt) => {
    const on = !!useGame.getState().game?.switches[sw.id];
    const target = on ? ON_ANGLE : OFF_ANGLE;
    if (angle.current === null) angle.current = target;
    // Springy: overshoot a touch for a satisfying clunk.
    angle.current += (target - angle.current) * Math.min(1, dt * 14);
    if (arm.current) arm.current.rotation.x = angle.current;
    gemMat.emissiveIntensity += ((on ? 1.6 : 0.15) - gemMat.emissiveIntensity) * Math.min(1, dt * 8);
  });

  return (
    <group position={[sw.x, y, sw.z]} {...handlers}>
      {/* Generous invisible hit area for fingers */}
      <mesh position={[0, 0.3, 0]} visible={false}>
        <boxGeometry args={[0.9, 0.6, 0.9]} />
      </mesh>
      <RoundedBox args={[0.56, 0.12, 0.44]} radius={0.04} position={[0, 0.06, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#7d8597" roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[0.12, 0.03, 0.3]} radius={0.01} position={[0, 0.125, 0]}>
        <meshStandardMaterial color="#2b3242" roughness={0.8} />
      </RoundedBox>
      <mesh position={[0.2, 0.13, 0.15]} material={gemMat}>
        <sphereGeometry args={[0.045, 12, 10]} />
      </mesh>
      <mesh position={[-0.2, 0.13, 0.15]} material={gemMat}>
        <sphereGeometry args={[0.045, 12, 10]} />
      </mesh>
      <group ref={arm} position={[0, 0.12, 0]}>
        <mesh position={[0, 0.17, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.34, 8]} />
          <meshStandardMaterial color="#c9ced8" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.36, 0]} material={knobMat} castShadow>
          <sphereGeometry args={[0.075, 16, 12]} />
        </mesh>
      </group>
    </group>
  );
}
