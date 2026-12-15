"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { LevelIndex } from "@/game/engine/level-index";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";
import { floorY } from "./positions";

const SIZE = 0.8;
const bodyGeo = new RoundedBoxGeometry(SIZE, SIZE, SIZE, 2, 0.05);
const beamGeo = new RoundedBoxGeometry(0.11, SIZE + 0.02, 0.11, 1, 0.025);
const slatGeo = new RoundedBoxGeometry(SIZE + 0.02, 0.1, 0.1, 1, 0.025);
const bodyMat = new THREE.MeshStandardMaterial({ color: "#d39a5c", roughness: 0.8 });
const beamMatStatic = new THREE.MeshStandardMaterial({ color: "#9a6434", roughness: 0.85 });
// Pushable crates get teal metal straps so they read as "interactive" at a glance.
const pushBodyMat = new THREE.MeshStandardMaterial({ color: "#e2ad6c", roughness: 0.75 });
const pushBeamMat = new THREE.MeshStandardMaterial({ color: "#23a897", roughness: 0.45, metalness: 0.35 });
const emblemGeo = new THREE.CircleGeometry(0.17, 24).rotateX(-Math.PI / 2);
const arrowGeo = new THREE.ConeGeometry(0.06, 0.1, 3).rotateX(Math.PI / 2);
const emblemMat = new THREE.MeshBasicMaterial({ color: "#2ec4b6", toneMapped: false });
const arrowMat = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });

/** Crate visual, shared by pushable crates and decorative (static) ones. */
export function CrateModel({ pushable = false }: { pushable?: boolean }) {
  const bodyMat_ = pushable ? pushBodyMat : bodyMat;
  const beamMat = pushable ? pushBeamMat : beamMatStatic;
  return (
    <group>
      <mesh geometry={bodyGeo} material={bodyMat_} position={[0, SIZE / 2, 0]} castShadow receiveShadow />
      {pushable && (
        <group position={[0, SIZE + 0.004, 0]}>
          <mesh geometry={emblemGeo} material={emblemMat} />
          {[0, 1, 2, 3].map((i) => (
            <mesh
              key={i}
              geometry={arrowGeo}
              material={arrowMat}
              position={[Math.sin((i * Math.PI) / 2) * 0.09, 0.01, Math.cos((i * Math.PI) / 2) * 0.09]}
              rotation={[0, (i * Math.PI) / 2, 0]}
            />
          ))}
        </group>
      )}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} geometry={beamGeo} material={beamMat} position={[(sx * SIZE) / 2.15, SIZE / 2, (sz * SIZE) / 2.15]} />
      ))}
      {[-1, 1].map((sz) => (
        <group key={sz}>
          <mesh geometry={slatGeo} material={beamMat} position={[0, SIZE - 0.06, (sz * SIZE) / 2.15]} />
          <mesh geometry={slatGeo} material={beamMat} position={[0, 0.06, (sz * SIZE) / 2.15]} />
          <mesh geometry={slatGeo} material={beamMat} position={[(sz * SIZE) / 2.15, SIZE - 0.06, 0]} rotation-y={Math.PI / 2} />
          <mesh geometry={slatGeo} material={beamMat} position={[(sz * SIZE) / 2.15, 0.06, 0]} rotation-y={Math.PI / 2} />
        </group>
      ))}
    </group>
  );
}

/** A pushable crate that slides to its logical cell. */
export function Crate({ idx, blockId }: { idx: LevelIndex; blockId: string }) {
  const g = useRef<THREE.Group>(null);
  const placed = useRef(false);
  const snapSeen = useRef(-1);

  useFrame((_, dt) => {
    const s = useGame.getState();
    const b = s.game?.blocks[blockId];
    if (!g.current) return;
    if (!b) {
      // Fell into the clouds.
      g.current.position.y -= dt * 6;
      g.current.visible = g.current.position.y > -6;
      return;
    }
    g.current.visible = true;
    const tx = b.x;
    const tz = b.z;
    const ty = floorY(idx, b);
    if (!placed.current || s.snapId !== snapSeen.current) {
      g.current.position.set(tx, ty, tz);
      placed.current = true;
      snapSeen.current = s.snapId;
      return;
    }
    const k = Math.min(1, dt * 11);
    g.current.position.x += (tx - g.current.position.x) * k;
    g.current.position.z += (tz - g.current.position.z) * k;
    g.current.position.y += (ty - g.current.position.y) * k;
  });

  const block = useGame((s) => s.game?.blocks[blockId]);
  const handlers = block ? fixedCellHandlers(block) : {};
  return (
    <group ref={g} {...handlers}>
      <CrateModel pushable />
    </group>
  );
}
