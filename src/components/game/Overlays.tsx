"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { cellKey } from "@/game/engine/grid";
import type { LevelIndex } from "@/game/engine/level-index";
import { reachableCells } from "@/game/engine/pathfinding";
import { surfaceAt, standHeight } from "@/game/engine/rules";
import { useGame } from "@/store/game-store";
import { useProgress } from "@/store/progress-store";
import { useHover } from "./interaction";
import { standY } from "./positions";
import { glowTexture } from "./textures";

const dotGeo = new THREE.CircleGeometry(0.07, 16).rotateX(-Math.PI / 2);
const ringGeo = new THREE.RingGeometry(0.3, 0.4, 36).rotateX(-Math.PI / 2);
const tmp = new THREE.Object3D();

/** Soft dots on every cell Pip can walk to right now (toggle in Settings). */
function GuideDots({ idx }: { idx: LevelIndex }) {
  const game = useGame((s) => s.game);
  const stepping = useGame((s) => s.stepping);
  const screen = useGame((s) => s.screen);
  const show = useProgress((s) => s.settings.showGuides);
  const ref = useRef<THREE.InstancedMesh>(null);

  const cells = useMemo(() => {
    if (!game || game.status !== "playing" || stepping) return [];
    const reach = reachableCells(idx, game);
    reach.delete(cellKey(game.pip.x, game.pip.z));
    return [...reach].map((k) => {
      const [x, z] = k.split(",").map(Number);
      const s = surfaceAt(idx, game, x, z);
      return { x, z, y: s ? standHeight(s) : 0 };
    });
  }, [idx, game, stepping]);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    cells.forEach((c, i) => {
      tmp.position.set(c.x, c.y + 0.035, c.z);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.count = cells.length;
    m.instanceMatrix.needsUpdate = true;
  }, [cells, show, screen]);

  if (!show || screen !== "playing") return null;
  return (
    <instancedMesh ref={ref} args={[dotGeo, undefined, 160]} frustumCulled={false} raycast={() => null}>
      <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  );
}

/** Desktop hover ring: white when reachable, rose when not. */
function HoverRing({ idx }: { idx: LevelIndex }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const c = useHover.getState().cell;
    const s = useGame.getState();
    if (!c || !s.game || s.screen !== "playing" || s.game.status !== "playing") {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.position.set(c.x, standY(idx, s.game, c) + 0.04, c.z);
    m.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.04);
  });
  return (
    <mesh ref={ref} geometry={ringGeo} raycast={() => null} visible={false}>
      <meshBasicMaterial color="#ffffff" transparent opacity={0.8} depthWrite={false} />
    </mesh>
  );
}

/** Burst ring where the player tapped: mint for "on my way", rose for "can't get there". */
function TapBurst({ idx }: { idx: LevelIndex }) {
  const ref = useRef<THREE.Mesh>(null);
  const seen = useRef(0);
  const t = useRef(1);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#7dffcf", transparent: true, depthWrite: false }), []);
  useFrame((_, dt) => {
    const m = ref.current;
    const s = useGame.getState();
    if (!m || !s.game) return;
    if (s.marker && s.marker.id !== seen.current) {
      seen.current = s.marker.id;
      t.current = 0;
      mat.color.set(s.marker.ok ? "#7dffcf" : "#ff7a90");
      m.position.set(s.marker.cell.x, standY(idx, s.game, s.marker.cell) + 0.05, s.marker.cell.z);
    }
    t.current = Math.min(1, t.current + dt / 0.55);
    m.visible = t.current < 1;
    m.scale.setScalar(0.6 + t.current * 0.8);
    mat.opacity = (1 - t.current) * 0.9;
  });
  return <mesh ref={ref} geometry={ringGeo} material={mat} raycast={() => null} visible={false} />;
}

/** Bouncing arrow over the current hint's target cell. */
function HintBeacon({ idx }: { idx: LevelIndex }) {
  const hint = useGame((s) => s.hint);
  const game = useGame((s) => s.game);
  const arrow = useRef<THREE.Group>(null);
  const glowMat = useMemo(
    () => new THREE.SpriteMaterial({ map: glowTexture(), color: "#ffe17a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    [],
  );
  useFrame(({ clock }) => {
    if (!arrow.current) return;
    arrow.current.position.y = 1.15 + Math.abs(Math.sin(clock.elapsedTime * 3.2)) * 0.25;
    arrow.current.rotation.y = clock.elapsedTime * 1.5;
    glowMat.opacity = 0.55 + Math.sin(clock.elapsedTime * 4) * 0.2;
  });
  if (!hint?.target || !game) return null;
  const y = standY(idx, game, hint.target);
  return (
    <group position={[hint.target.x, y, hint.target.z]} raycast={() => null}>
      <sprite material={glowMat} position={[0, 0.15, 0]} scale={[1.1, 0.5, 1]} />
      <group ref={arrow}>
        <mesh rotation-x={Math.PI} raycast={() => null}>
          <coneGeometry args={[0.16, 0.3, 4]} />
          <meshBasicMaterial color="#ffd23f" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.25, 0]} raycast={() => null}>
          <boxGeometry args={[0.09, 0.22, 0.09]} />
          <meshBasicMaterial color="#ffd23f" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function Overlays({ idx }: { idx: LevelIndex }) {
  return (
    <group>
      <GuideDots idx={idx} />
      <HoverRing idx={idx} />
      <TapBurst idx={idx} />
      <HintBeacon idx={idx} />
    </group>
  );
}
