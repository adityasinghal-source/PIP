"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import type { ThemePalette } from "./palette";

/** Sun + sky fill. One shadow-casting light keeps mobile GPUs happy. */
export function Lights({ pal, radius, shadows }: { pal: ThemePalette; radius: number; shadows: boolean }) {
  const r = radius + 2;
  return (
    <>
      <hemisphereLight args={[pal.hemiSky, pal.hemiGround, 1.15]} />
      <ambientLight intensity={0.22} />
      <directionalLight
        position={[radius * 0.6 + 4, 12, radius * 0.4 + 3]}
        intensity={2.1}
        color={pal.sun}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
    </>
  );
}

const puffGeo = new THREE.IcosahedronGeometry(1, 1);
const cloudMat = new THREE.MeshStandardMaterial({
  color: "#ffffff",
  roughness: 1,
  flatShading: true,
  emissive: "#ffffff",
  emissiveIntensity: 0.35,
});

function Cloud({ seed }: { seed: number }) {
  const puffs = useMemo(() => {
    const n = 4 + Math.floor(seed * 3);
    return Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1) - 0.5;
      const s = 0.55 + Math.sin(i * 2.3 + seed * 10) * 0.18 + (1 - Math.abs(t) * 1.6) * 0.35;
      return { x: t * 2.4, y: Math.abs(Math.sin(i * 1.7)) * 0.25, z: Math.cos(i * 3.1) * 0.35, s };
    });
  }, [seed]);
  return (
    <group>
      {puffs.map((p, i) => (
        <mesh key={i} geometry={puffGeo} material={cloudMat} position={[p.x, p.y, p.z]} scale={[p.s, p.s * 0.75, p.s]} />
      ))}
    </group>
  );
}

/** A slow carousel of low-poly clouds around and below the island. */
export function Clouds({ radius }: { radius: number }) {
  const ring = useRef<THREE.Group>(null);
  const clouds = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + Math.sin(i * 7.1) * 0.3;
        const dist = radius + 3.5 + (i % 3) * 2.2;
        return {
          pos: [Math.cos(a) * dist, -3.2 + ((i * 37) % 5) * 0.9, Math.sin(a) * dist] as [number, number, number],
          scale: 0.75 + ((i * 53) % 7) / 10,
          seed: ((i * 0.618) % 1 + 1) % 1,
          rot: a,
        };
      }),
    [radius],
  );
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.y += dt * 0.015;
  });
  return (
    <group ref={ring}>
      {clouds.map((c, i) => (
        <group key={i} position={c.pos} scale={c.scale} rotation={[0, -c.rot, 0]}>
          <Cloud seed={c.seed} />
        </group>
      ))}
      <Sparkles count={40} scale={[radius * 2.6, 6, radius * 2.6]} position={[0, 1, 0]} size={2.2} speed={0.25} opacity={0.6} color="#ffffff" />
    </group>
  );
}
