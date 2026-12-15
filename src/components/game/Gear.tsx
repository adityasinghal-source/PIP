"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Gear as GearData } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";
import { glowTexture } from "./textures";

/** Build a toothed gear outline, extruded into a chunky coin. */
export function makeGearGeometry(teeth = 8, outer = 0.2, inner = 0.155, hole = 0.06, depth = 0.07) {
  const shape = new THREE.Shape();
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 4 === 1 || i % 4 === 2 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, hole, 0, Math.PI * 2, true);
  shape.holes.push(holePath);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
  g.center();
  return g;
}

const gearGeo = makeGearGeometry();
const gearMat = new THREE.MeshStandardMaterial({
  color: "#ffc23d",
  metalness: 0.65,
  roughness: 0.28,
  emissive: "#ff9d00",
  emissiveIntensity: 0.25,
});

/** A collectible golden gear: bobs and spins, then pops when Pip grabs it. */
export function Gear({ gear, y }: { gear: GearData; y: number }) {
  const g = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Sprite>(null);
  const collectT = useRef(-1);
  const handlers = useMemo(() => fixedCellHandlers({ x: gear.x, z: gear.z }), [gear.x, gear.z]);
  const haloMat = useMemo(
    () => new THREE.SpriteMaterial({ map: glowTexture(), color: "#ffd25e", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    [],
  );

  useFrame(({ clock }, dt) => {
    const game = useGame.getState().game;
    if (!g.current || !game) return;
    const collected = game.collected.includes(gear.id);
    const t = clock.elapsedTime;
    if (!collected) {
      collectT.current = -1;
      g.current.visible = true;
      g.current.scale.setScalar(1);
      g.current.position.y = y + 0.42 + Math.sin(t * 2.2 + gear.x) * 0.05;
      g.current.rotation.y = t * 1.6;
      haloMat.opacity = 0.45 + Math.sin(t * 3) * 0.1;
      return;
    }
    // Collected: brief delay (Pip is still walking in), then spring up and vanish.
    if (collectT.current < 0) collectT.current = 0;
    collectT.current += dt;
    const k = Math.max(0, collectT.current - 0.15) / 0.4;
    if (k >= 1) {
      g.current.visible = false;
      return;
    }
    g.current.position.y = y + 0.42 + k * 0.6;
    g.current.rotation.y += dt * 18;
    g.current.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.5 - k * 0.9);
    haloMat.opacity = 0.6 * (1 - k);
  });

  return (
    <group position={[gear.x, 0, gear.z]} {...handlers}>
      <group ref={g} position={[0, y + 0.42, 0]}>
        <mesh geometry={gearGeo} material={gearMat} castShadow />
        <sprite ref={halo} material={haloMat} scale={[0.75, 0.75, 0.75]} />
      </group>
    </group>
  );
}
