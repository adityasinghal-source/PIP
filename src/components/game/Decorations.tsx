"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { LevelIndex } from "@/game/engine/level-index";
import type { Decoration } from "@/schemas/level-schema";
import { CrateModel } from "./Crate";
import { makeGearGeometry } from "./Gear";
import { hash2 } from "./palette";
import { floorY } from "./positions";

// Shared low-poly geometry and flat-shaded materials.
const G = {
  trunk: new THREE.CylinderGeometry(0.055, 0.08, 0.4, 6),
  blob: new THREE.IcosahedronGeometry(0.3, 0),
  cone: new THREE.ConeGeometry(0.3, 0.42, 7),
  rock: new THREE.DodecahedronGeometry(0.26, 0),
  stem: new THREE.CylinderGeometry(0.012, 0.012, 0.14, 4),
  petal: new THREE.IcosahedronGeometry(0.045, 0),
  blade: new THREE.ConeGeometry(0.025, 0.16, 3),
  capDome: new THREE.SphereGeometry(0.075, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  mushStem: new THREE.CylinderGeometry(0.025, 0.03, 0.08, 6),
  post: new THREE.CylinderGeometry(0.035, 0.05, 0.62, 6),
  bulb: new THREE.IcosahedronGeometry(0.08, 1),
  cage: new THREE.CylinderGeometry(0.1, 0.12, 0.04, 6),
  cog: makeGearGeometry(10, 0.36, 0.29, 0.1, 0.09),
};

const flat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
const M = {
  bark: flat("#8a5a3b"),
  leafA: flat("#5fbf5a"),
  leafB: flat("#4fae55"),
  leafC: flat("#78cf63"),
  pine: flat("#3f9a62"),
  pineDark: flat("#357f53"),
  rock: flat("#a5aab8"),
  rockDark: flat("#8d93a3"),
  stem: flat("#5aa64e"),
  blade: flat("#6cc65a"),
  mushCap: flat("#ff6b6b"),
  mushStem: flat("#fff3e0"),
  iron: new THREE.MeshStandardMaterial({ color: "#3b4252", roughness: 0.5, metalness: 0.4 }),
  bulb: new THREE.MeshBasicMaterial({ color: "#ffe29a", toneMapped: false }),
  brass: new THREE.MeshStandardMaterial({ color: "#d9a441", roughness: 0.35, metalness: 0.7 }),
};

const petalMats = new Map<string, THREE.Material>();
function petalMat(color: string) {
  let m = petalMats.get(color);
  if (!m) {
    m = flat(color);
    petalMats.set(color, m);
  }
  return m;
}

function Tree({ seed }: { seed: number }) {
  const lean = (seed - 0.5) * 0.15;
  return (
    <group rotation={[lean, seed * 6, -lean]}>
      <mesh geometry={G.trunk} material={M.bark} position={[0, 0.2, 0]} castShadow />
      <mesh geometry={G.blob} material={seed > 0.5 ? M.leafA : M.leafC} position={[0, 0.55, 0]} scale={[1.15, 1, 1.15]} castShadow />
      <mesh geometry={G.blob} material={M.leafB} position={[0.14, 0.75, 0.05]} scale={0.7} castShadow />
      <mesh geometry={G.blob} material={M.leafC} position={[-0.12, 0.7, -0.1]} scale={0.6} castShadow />
    </group>
  );
}

function Pine({ seed }: { seed: number }) {
  return (
    <group rotation={[0, seed * 6, 0]}>
      <mesh geometry={G.trunk} material={M.bark} position={[0, 0.12, 0]} scale={[0.8, 0.6, 0.8]} castShadow />
      <mesh geometry={G.cone} material={M.pineDark} position={[0, 0.38, 0]} scale={[1.25, 1, 1.25]} castShadow />
      <mesh geometry={G.cone} material={M.pine} position={[0, 0.62, 0]} scale={[0.95, 0.9, 0.95]} castShadow />
      <mesh geometry={G.cone} material={M.pineDark} position={[0, 0.84, 0]} scale={[0.62, 0.75, 0.62]} castShadow />
    </group>
  );
}

function Rock({ seed }: { seed: number }) {
  return (
    <group rotation={[0, seed * 6, 0]}>
      <mesh geometry={G.rock} material={M.rock} position={[0, 0.13, 0]} scale={[1.2, 0.75, 1]} castShadow receiveShadow />
      <mesh geometry={G.rock} material={M.rockDark} position={[0.22, 0.07, 0.16]} scale={0.45} castShadow />
    </group>
  );
}

function Bush({ seed }: { seed: number }) {
  return (
    <group rotation={[0, seed * 6, 0]}>
      <mesh geometry={G.blob} material={M.leafA} position={[0, 0.18, 0]} scale={[0.95, 0.75, 0.95]} castShadow />
      <mesh geometry={G.blob} material={M.leafC} position={[0.2, 0.13, 0.1]} scale={0.6} castShadow />
      <mesh geometry={G.blob} material={M.leafB} position={[-0.18, 0.12, -0.08]} scale={0.55} castShadow />
    </group>
  );
}

function Flower({ color }: { color: string }) {
  return (
    <group>
      <mesh geometry={G.stem} material={M.stem} position={[0, 0.07, 0]} />
      <mesh geometry={G.petal} material={petalMat(color)} position={[0, 0.15, 0]} scale={[1.2, 0.7, 1.2]} />
      <mesh geometry={G.petal} material={petalMat("#fff3b0")} position={[0, 0.17, 0]} scale={0.45} />
    </group>
  );
}

function Tuft({ seed }: { seed: number }) {
  return (
    <group rotation={[0, seed * 6, 0]}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} geometry={G.blade} material={M.blade} position={[Math.cos(i * 1.7) * 0.04, 0.07, Math.sin(i * 1.7) * 0.04]} rotation={[Math.cos(i) * 0.3, 0, Math.sin(i) * 0.3]} />
      ))}
    </group>
  );
}

function Mushroom() {
  return (
    <group>
      <mesh geometry={G.mushStem} material={M.mushStem} position={[0, 0.04, 0]} />
      <mesh geometry={G.capDome} material={M.mushCap} position={[0, 0.075, 0]} />
      <mesh geometry={G.mushStem} material={M.mushStem} position={[0.07, 0.03, 0.04]} scale={0.6} />
      <mesh geometry={G.capDome} material={M.mushCap} position={[0.07, 0.05, 0.04]} scale={0.6} />
    </group>
  );
}

function Lamp() {
  const bulb = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (bulb.current) bulb.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.2) * 0.06);
  });
  return (
    <group>
      <mesh geometry={G.cage} material={M.iron} position={[0, 0.02, 0]} />
      <mesh geometry={G.post} material={M.iron} position={[0, 0.31, 0]} castShadow />
      <mesh geometry={G.cage} material={M.iron} position={[0, 0.64, 0]} />
      <mesh ref={bulb} geometry={G.bulb} material={M.bulb} position={[0, 0.74, 0]} />
      <mesh geometry={G.cage} material={M.iron} position={[0, 0.84, 0]} scale={[0.8, 1, 0.8]} />
    </group>
  );
}

function Cog() {
  const wheel = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (wheel.current) wheel.current.rotation.z += dt * 0.6;
  });
  return (
    <group>
      <mesh material={M.iron} position={[0, 0.06, 0]} castShadow>
        <boxGeometry args={[0.5, 0.12, 0.3]} />
      </mesh>
      <mesh ref={wheel} geometry={G.cog} material={M.brass} position={[0, 0.48, 0]} castShadow />
    </group>
  );
}

function DecorationModel({ d }: { d: Decoration }) {
  const seed = hash2(d.x, d.z, d.ox * 10 + d.oz * 7);
  switch (d.kind) {
    case "tree":
      return <Tree seed={seed} />;
    case "pine":
      return <Pine seed={seed} />;
    case "rock":
      return <Rock seed={seed} />;
    case "bush":
      return <Bush seed={seed} />;
    case "flower":
      return <Flower color={d.color ?? "#ff7eb6"} />;
    case "tuft":
      return <Tuft seed={seed} />;
    case "mushroom":
      return <Mushroom />;
    case "lamp":
      return <Lamp />;
    case "crate":
      return <CrateModel />;
    case "cog":
      return <Cog />;
  }
}

/** Environmental dressing. Purely visual; blocking kinds are enforced by the rules engine. */
export function Decorations({ idx }: { idx: LevelIndex }) {
  const items = useMemo(() => idx.level.decorations, [idx]);
  return (
    <group>
      {items.map((d, i) => (
        <group key={i} position={[d.x + d.ox, floorY(idx, d), d.z + d.oz]} rotation={[0, d.rot, 0]} scale={d.scale}>
          <DecorationModel d={d} />
        </group>
      ))}
    </group>
  );
}
