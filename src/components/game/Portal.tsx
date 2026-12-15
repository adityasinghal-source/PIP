"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cellKey, DIRS, dirToYaw, step } from "@/game/engine/grid";
import type { LevelIndex } from "@/game/engine/level-index";
import { isExitActive } from "@/game/engine/rules";
import { useGame } from "@/store/game-store";
import { fixedCellHandlers } from "./interaction";
import { glowTexture } from "./textures";

const swirlVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const swirlFragment = /* glsl */ `
  uniform float uTime;
  uniform float uPower;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float swirl = sin(a * 3.0 + r * 9.0 - uTime * 3.2) * 0.5 + 0.5;
    float rings = sin(r * 14.0 - uTime * 4.0) * 0.5 + 0.5;
    vec3 col = mix(uColorA, uColorB, swirl * 0.7 + rings * 0.3);
    col += (1.0 - r) * 0.55;
    float edge = smoothstep(1.0, 0.82, r);
    vec3 dim = vec3(dot(col, vec3(0.3, 0.5, 0.2))) * 0.45;
    gl_FragColor = vec4(mix(dim, col, uPower), edge * mix(0.6, 0.95, uPower));
  }
`;

const pillarGeo = new RoundedBoxGeometry(0.15, 0.62, 0.15, 1, 0.03);
const stoneMat = new THREE.MeshStandardMaterial({ color: "#e8e1d3", roughness: 0.75 });
const archGeo = new THREE.TorusGeometry(0.3, 0.075, 8, 24, Math.PI);
const baseGeo = new THREE.CylinderGeometry(0.42, 0.45, 0.05, 32);

/** The exit: a stone arch around a swirling gateway. Dims while unpowered. */
export function Portal({ idx, y }: { idx: LevelIndex; y: number }) {
  const exit = idx.level.exit;
  const handlers = useMemo(() => fixedCellHandlers({ x: exit.x, z: exit.z }), [exit.x, exit.z]);
  const disc = useRef<THREE.Mesh>(null);
  const power = useRef<number | null>(null);

  // Face the arch toward the side Pip arrives from (first walkable neighbour).
  const yaw = useMemo(() => {
    const d = DIRS.find((dir) => {
      const n = step(exit, dir);
      const k = cellKey(n.x, n.z);
      return idx.tiles.has(k) && !idx.blocked.has(k);
    });
    return d ? dirToYaw(d) : 0;
  }, [idx, exit]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPower: { value: 1 },
      uColorA: { value: new THREE.Color("#7c5cff") },
      uColorB: { value: new THREE.Color("#5ff0ff") },
    }),
    [],
  );
  const glowMat = useMemo(
    () => new THREE.SpriteMaterial({ map: glowTexture(), color: "#9f8cff", transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
    [],
  );
  const baseMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8f7cff", emissive: "#6d5bff", emissiveIntensity: 0.8, roughness: 0.4 }), []);

  useFrame(({ clock }, dt) => {
    const game = useGame.getState().game;
    if (!game) return;
    const target = isExitActive(idx, game) ? 1 : 0;
    if (power.current === null) power.current = target;
    power.current += (target - power.current) * Math.min(1, dt * 3);
    const p = power.current;
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uPower.value = p;
    glowMat.opacity = (0.35 + Math.sin(clock.elapsedTime * 2.5) * 0.1) * (0.25 + p * 0.75);
    baseMat.emissiveIntensity = 0.1 + p * 0.9;
    if (disc.current) disc.current.scale.setScalar(0.94 + Math.sin(clock.elapsedTime * 3) * 0.03 * p);
  });

  return (
    <group position={[exit.x, y, exit.z]} {...handlers}>
      <mesh position={[0, 0.3, 0]} visible={false}>
        <boxGeometry args={[0.9, 0.9, 0.9]} />
      </mesh>
      <mesh geometry={baseGeo} material={baseMat} position={[0, 0.025, 0]} receiveShadow />
      <group rotation={[0, yaw, 0]}>
        <mesh geometry={pillarGeo} material={stoneMat} position={[-0.3, 0.31, 0]} castShadow />
        <mesh geometry={pillarGeo} material={stoneMat} position={[0.3, 0.31, 0]} castShadow />
        <mesh geometry={archGeo} material={stoneMat} position={[0, 0.62, 0]} castShadow />
        <mesh ref={disc} position={[0, 0.5, 0]}>
          <planeGeometry args={[0.5, 0.78]} />
          <shaderMaterial
            vertexShader={swirlVertex}
            fragmentShader={swirlFragment}
            uniforms={uniforms}
            transparent
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <sprite material={glowMat} position={[0, 0.52, 0]} scale={[1.5, 1.6, 1]} />
      </group>
      <Sparkles count={18} scale={[0.9, 1.2, 0.9]} position={[0, 0.6, 0]} size={2.4} speed={0.5} color="#bfb0ff" />
    </group>
  );
}
