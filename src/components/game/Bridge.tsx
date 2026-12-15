"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cellKey, DIR_VEC, DIRS, dirBetween, dirToYaw, step } from "@/game/engine/grid";
import type { LevelIndex } from "@/game/engine/level-index";
import { isBridgeExtended } from "@/game/engine/rules";
import type { Bridge as BridgeData, Dir } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";
import { MECH_COLORS } from "./palette";

const plankGeo = new RoundedBoxGeometry(0.92, 0.09, 0.27, 1, 0.025);
const railGeo = new THREE.BoxGeometry(0.06, 0.06, 1);
const postGeo = new RoundedBoxGeometry(0.11, 0.42, 0.11, 1, 0.025);
const gemGeo = new THREE.OctahedronGeometry(0.075, 0);
const woodA = new THREE.MeshStandardMaterial({ color: "#c0844a", roughness: 0.85 });
const woodB = new THREE.MeshStandardMaterial({ color: "#a96f3a", roughness: 0.85 });
const rope = new THREE.MeshStandardMaterial({ color: "#7a5432", roughness: 0.9 });

/** Direction each bridge cell extends in (supports straight and bent bridges). */
function cellDirs(idx: LevelIndex, b: BridgeData): Dir[] {
  const dirs: Dir[] = [];
  for (let i = 0; i < b.cells.length; i++) {
    if (i > 0) {
      dirs.push(dirBetween(b.cells[i - 1], b.cells[i]) ?? "E");
      continue;
    }
    if (b.cells.length > 1) {
      dirs.push(dirBetween(b.cells[0], b.cells[1]) ?? "E");
      continue;
    }
    // Single-cell bridge: extend away from whichever neighbour is solid ground.
    const anchor = DIRS.find((d) => {
      const n = step(b.cells[0], d);
      return idx.tiles.has(cellKey(n.x, n.z));
    });
    dirs.push(anchor ? (({ N: "S", S: "N", E: "W", W: "E" }) as const)[anchor] : "E");
  }
  return dirs;
}

/**
 * A wooden bridge whose planks slide out cell by cell from the anchored end
 * when its controllers are active, and fold back when they are not.
 */
export function Bridge({ idx, bridge }: { idx: LevelIndex; bridge: BridgeData }) {
  const dirs = useMemo(() => cellDirs(idx, bridge), [idx, bridge]);
  const cellsRef = useRef<(THREE.Group | null)[]>([]);
  const progress = useRef<number | null>(null);
  const gemMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: MECH_COLORS[bridge.color].base, roughness: 0.3, emissive: MECH_COLORS[bridge.color].glow }),
    [bridge.color],
  );
  const n = bridge.cells.length;

  useFrame((_, dt) => {
    const game = useGame.getState().game;
    if (!game) return;
    const target = isBridgeExtended(idx, game, bridge) ? 1 : 0;
    if (progress.current === null) progress.current = target;
    const p = progress.current;
    const speed = 2.6 / Math.max(1, n * 0.6);
    progress.current = target > p ? Math.min(target, p + dt * speed) : Math.max(target, p - dt * speed);
    const pp = progress.current;
    gemMat.emissiveIntensity = 0.15 + pp * 1.1;

    cellsRef.current.forEach((g, i) => {
      if (!g) return;
      // Cell i fills during its slice of the overall progress.
      const f = THREE.MathUtils.clamp(pp * n - i, 0, 1);
      const eased = 1 - Math.pow(1 - f, 3);
      g.visible = eased > 0.01;
      const v = DIR_VEC[dirs[i]];
      const back = (1 - eased) * 0.5;
      g.position.set(bridge.cells[i].x - v.x * back, bridge.h - 0.05 - (1 - eased) * 0.08, bridge.cells[i].z - v.z * back);
      g.scale.set(1, 1, Math.max(0.001, eased));
    });
  });

  // Posts mark both ends so a retracted bridge still reads as "something goes here".
  const first = bridge.cells[0];
  const last = bridge.cells[n - 1];
  const v0 = DIR_VEC[dirs[0]];
  const vN = DIR_VEC[dirs[n - 1]];
  const posts: { x: number; z: number; yaw: number }[] = [
    { x: first.x - v0.x * 0.5, z: first.z - v0.z * 0.5, yaw: dirToYaw(dirs[0]) },
    { x: last.x + vN.x * 0.5, z: last.z + vN.z * 0.5, yaw: dirToYaw(dirs[n - 1]) },
  ];

  return (
    <group>
      {bridge.cells.map((c, i) => (
        <group
          key={`${c.x},${c.z}`}
          ref={(g) => {
            cellsRef.current[i] = g;
          }}
          rotation={[0, dirToYaw(dirs[i]), 0]}
          {...fixedCellHandlers(c)}
        >
          {[-0.33, 0, 0.33].map((o, j) => (
            <mesh key={j} geometry={plankGeo} material={j % 2 ? woodB : woodA} position={[0, 0, o]} rotation={[0, (j - 1) * 0.03, 0]} castShadow receiveShadow />
          ))}
          {[-0.46, 0.46].map((x) => (
            <mesh key={x} geometry={railGeo} material={rope} position={[x, 0.07, 0]} />
          ))}
        </group>
      ))}
      {posts.map((p, i) => (
        <group key={i} position={[p.x, bridge.h, p.z]} rotation={[0, p.yaw, 0]}>
          {[-0.46, 0.46].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh geometry={postGeo} material={woodB} position={[0, 0.16, 0]} castShadow />
              <mesh geometry={gemGeo} material={gemMat} position={[0, 0.43, 0]} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
