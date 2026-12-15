"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { dirToYaw } from "@/game/engine/grid";
import type { LevelIndex } from "@/game/engine/level-index";
import type { Cell } from "@/schemas/level-schema";
import { useGame } from "@/store/game-store";
import { PIP_COLORS } from "./palette";
import { standY } from "./positions";
import { blobShadowTexture } from "./textures";

/** Seconds per grid step. Short enough to feel snappy, long enough to read. */
export const STEP_TIME = 0.26;

type Mode = "idle" | "step" | "fall" | "zap";

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const shortAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Pip, the exploration robot. Purely presentational: it animates toward the
 * logical state in the store and reports back when each step has landed, which
 * is what lets the store advance to the next step.
 */
export function Pip({ idx }: { idx: LevelIndex }) {
  const root = useRef<THREE.Group>(null);
  const yawGroup = useRef<THREE.Group>(null);
  const bodyGroup = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Mesh>(null);
  const eyeR = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const antenna = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const eyeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: PIP_COLORS.eye, toneMapped: false }), []);
  const tipMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffb36b", toneMapped: false }), []);

  const a = useRef({
    mode: "idle" as Mode,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    t: 0,
    effectT: 0,
    pendingEffect: null as null | "fall" | "zap",
    stepSeen: -1,
    snapSeen: -1,
    pokeSeen: 0,
    pokeT: 1,
    popT: 1,
    yaw: 0,
    walkPhase: 0,
    walkAmt: 0,
    blinkIn: 2.5,
    celebrateT: 0,
  });

  const worldPos = (c: Cell, out: THREE.Vector3) => {
    const g = useGame.getState().game!;
    return out.set(c.x, standY(idx, g, c), c.z);
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const s = useGame.getState();
    const game = s.game;
    const r = root.current;
    if (!game || !r || !yawGroup.current || !bodyGroup.current) return;
    const an = a.current;
    const time = state.clock.elapsedTime;

    // --- React to store changes -------------------------------------------
    if (s.snapId !== an.snapSeen) {
      an.snapSeen = s.snapId;
      an.stepSeen = s.stepId;
      an.mode = "idle";
      worldPos(game.pip, r.position);
      an.yaw = dirToYaw(game.facing);
      an.popT = 0;
      an.celebrateT = 0;
    }
    if (s.stepId !== an.stepSeen) {
      an.stepSeen = s.stepId;
      an.from.copy(r.position);
      const target = s.effect ? s.effect.at : game.pip;
      worldPos(target, an.to);
      an.pendingEffect = s.effect ? s.effect.reason : null;
      an.t = 0;
      an.mode = "step";
    }
    // Safety net: if the store is waiting on a step that this Pip never animated
    // (e.g. issued before Pip mounted), release it rather than stalling input.
    if (s.stepping && an.mode === "idle" && s.stepId === an.stepSeen) {
      s.completeStep();
    }
    if (s.pokeId !== an.pokeSeen) {
      an.pokeSeen = s.pokeId;
      an.pokeT = 0;
    }

    const respawn = () => {
      worldPos(game.pip, r.position);
      an.yaw = dirToYaw(game.facing);
      an.popT = 0;
      an.mode = "idle";
      r.rotation.set(0, 0, 0);
      useGame.getState().completeStep();
    };

    // --- Locomotion -------------------------------------------------------
    let hop = 0;
    let targetYaw = dirToYaw(game.facing);
    if (an.mode === "step") {
      an.t = Math.min(1, an.t + dt / STEP_TIME);
      const e = easeInOut(an.t);
      r.position.lerpVectors(an.from, an.to, e);
      hop = Math.sin(Math.PI * an.t) * 0.07;
      const dx = an.to.x - an.from.x;
      const dz = an.to.z - an.from.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.01) targetYaw = Math.atan2(dx, dz);
      an.walkAmt = Math.min(1, an.walkAmt + dt * 10);
      if (an.t >= 1) {
        if (an.pendingEffect) {
          an.mode = an.pendingEffect;
          an.effectT = 0;
        } else {
          an.mode = "idle";
          s.completeStep();
        }
      }
    } else {
      an.walkAmt = Math.max(0, an.walkAmt - dt * 6);
    }

    if (an.mode === "fall") {
      an.effectT += dt;
      r.position.y = an.to.y - an.effectT * an.effectT * 7;
      r.rotation.z += dt * 5;
      if (an.effectT > 0.85) respawn();
    } else if (an.mode === "zap") {
      an.effectT += dt;
      r.position.x = an.to.x + (Math.random() - 0.5) * 0.06;
      r.position.z = an.to.z + (Math.random() - 0.5) * 0.06;
      eyeMat.color.set(Math.floor(an.effectT * 20) % 2 ? "#ffffff" : "#ff5d73");
      if (an.effectT > 0.7) {
        eyeMat.color.set(PIP_COLORS.eye);
        respawn();
      }
    }

    an.walkPhase += dt * 17 * an.walkAmt;
    an.yaw += shortAngle(targetYaw - an.yaw) * Math.min(1, dt * 16);

    // --- Celebration, poke, pop-in -----------------------------------------
    let extraY = hop;
    let spin = 0;
    if (game.status === "won" && an.mode === "idle") {
      an.celebrateT += dt;
      extraY += Math.abs(Math.sin(an.celebrateT * 5.5)) * 0.32;
      spin = an.celebrateT * 5;
    }
    if (an.pokeT < 1) {
      an.pokeT = Math.min(1, an.pokeT + dt / 0.6);
      extraY += Math.sin(Math.PI * an.pokeT) * 0.28;
      spin += easeInOut(an.pokeT) * Math.PI * 2;
    }
    if (an.popT < 1) an.popT = Math.min(1, an.popT + dt / 0.4);
    const sc = easeOutBack(an.popT);
    r.scale.setScalar(Math.max(0.001, sc));

    yawGroup.current.rotation.y = an.yaw + spin;
    bodyGroup.current.position.y = extraY + Math.sin(time * 2.4) * 0.012 * (1 - an.walkAmt);
    bodyGroup.current.rotation.x = an.walkAmt * 0.12;

    // --- Limbs, head, eyes ------------------------------------------------
    const swing = Math.sin(an.walkPhase) * an.walkAmt;
    if (legL.current && legR.current) {
      legL.current.rotation.x = swing * 0.75;
      legR.current.rotation.x = -swing * 0.75;
    }
    if (armL.current && armR.current) {
      const cheer = game.status === "won" ? -2.4 + Math.sin(time * 10) * 0.3 : 0;
      armL.current.rotation.x = -swing * 0.7 + cheer;
      armR.current.rotation.x = swing * 0.7 + cheer;
    }
    if (head.current) {
      head.current.rotation.z = Math.sin(time * 1.3) * 0.04 * (1 - an.walkAmt);
      head.current.rotation.y = Math.sin(time * 0.7) * 0.12 * (1 - an.walkAmt);
    }
    if (antenna.current) antenna.current.rotation.z = Math.sin(time * 2.1) * 0.14 + swing * 0.15;
    tipMat.color.setHSL(0.07, 1, 0.62 + Math.sin(time * 4) * 0.08);

    an.blinkIn -= dt;
    let eyeScale = 1;
    if (an.blinkIn < 0) {
      eyeScale = 0.12;
      if (an.blinkIn < -0.12) an.blinkIn = 2 + Math.random() * 3;
    }
    if (game.status === "won") eyeScale = 0.55; // happy squint
    eyeL.current?.scale.set(1, eyeScale, 1);
    eyeR.current?.scale.set(1, eyeScale, 1);

    // --- Selection ring & contact shadow ------------------------------------
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      const show = s.selected && game.status === "playing" && s.screen === "playing" && an.mode !== "fall";
      m.opacity = show ? 0.55 + Math.sin(time * 3.5) * 0.2 : 0;
      ring.current.scale.setScalar(1 + Math.sin(time * 3.5) * 0.05);
    }
    if (shadow.current) {
      const m = shadow.current.material as THREE.MeshBasicMaterial;
      m.opacity = an.mode === "fall" ? Math.max(0, 1 - an.effectT * 2) : 1 - Math.min(0.6, extraY * 1.5);
    }
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const s = useGame.getState();
    if (e.delta > 10 || s.screen !== "playing" || !s.game || s.game.status !== "playing") return;
    e.stopPropagation();
    s.tapCell(s.game.pip);
  };

  const shell = PIP_COLORS.shell;
  return (
    <group ref={root} onClick={onClick}>
      {/* Ground ring + soft contact shadow */}
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[0.34, 0.42, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} position-y={0.015}>
        <planeGeometry args={[0.8, 0.8]} />
        <meshBasicMaterial map={blobShadowTexture()} transparent depthWrite={false} />
      </mesh>

      <group ref={yawGroup}>
        <group ref={bodyGroup} scale={0.86}>
          {/* Legs */}
          {([-1, 1] as const).map((side) => (
            <group key={side} ref={side < 0 ? legL : legR} position={[side * 0.1, 0.17, 0]}>
              <mesh position={[0, -0.07, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.05, 0.14, 10]} />
                <meshStandardMaterial color={PIP_COLORS.limb} roughness={0.6} />
              </mesh>
              <RoundedBox args={[0.13, 0.07, 0.19]} radius={0.03} position={[0, -0.14, 0.025]} castShadow>
                <meshStandardMaterial color={PIP_COLORS.accent} roughness={0.55} />
              </RoundedBox>
            </group>
          ))}

          {/* Body */}
          <RoundedBox args={[0.36, 0.26, 0.3]} radius={0.08} smoothness={3} position={[0, 0.3, 0]} castShadow>
            <meshStandardMaterial color={PIP_COLORS.shellShade} roughness={0.45} />
          </RoundedBox>
          <RoundedBox args={[0.16, 0.08, 0.03]} radius={0.015} position={[0, 0.29, 0.155]}>
            <meshStandardMaterial color={PIP_COLORS.accent} roughness={0.4} />
          </RoundedBox>
          <mesh position={[0.045, 0.29, 0.172]}>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshBasicMaterial color="#fff6c2" toneMapped={false} />
          </mesh>

          {/* Arms */}
          {([-1, 1] as const).map((side) => (
            <group key={side} ref={side < 0 ? armL : armR} position={[side * 0.215, 0.37, 0]}>
              <mesh position={[side * 0.015, -0.08, 0]} castShadow>
                <capsuleGeometry args={[0.04, 0.1, 4, 8]} />
                <meshStandardMaterial color={PIP_COLORS.limb} roughness={0.6} />
              </mesh>
              <mesh position={[side * 0.015, -0.17, 0]}>
                <sphereGeometry args={[0.05, 12, 10]} />
                <meshStandardMaterial color={shell} roughness={0.4} />
              </mesh>
            </group>
          ))}

          {/* Head */}
          <group ref={head} position={[0, 0.62, 0]}>
            <RoundedBox args={[0.54, 0.38, 0.44]} radius={0.12} smoothness={4} castShadow>
              <meshStandardMaterial color={shell} roughness={0.38} />
            </RoundedBox>
            {/* Visor */}
            <RoundedBox args={[0.42, 0.23, 0.04]} radius={0.06} smoothness={3} position={[0, -0.01, 0.205]}>
              <meshStandardMaterial color={PIP_COLORS.visor} roughness={0.15} metalness={0.3} />
            </RoundedBox>
            {/* Eyes */}
            <mesh ref={eyeL} position={[-0.095, 0, 0.23]} material={eyeMat}>
              <capsuleGeometry args={[0.035, 0.05, 4, 10]} />
            </mesh>
            <mesh ref={eyeR} position={[0.095, 0, 0.23]} material={eyeMat}>
              <capsuleGeometry args={[0.035, 0.05, 4, 10]} />
            </mesh>
            {/* Ear bolts */}
            {([-1, 1] as const).map((side) => (
              <mesh key={side} position={[side * 0.28, 0, 0]} rotation-z={Math.PI / 2}>
                <cylinderGeometry args={[0.07, 0.07, 0.05, 16]} />
                <meshStandardMaterial color={PIP_COLORS.accent} roughness={0.45} />
              </mesh>
            ))}
            {/* Antenna */}
            <group ref={antenna} position={[0.08, 0.19, -0.04]}>
              <mesh position={[0, 0.08, 0]}>
                <cylinderGeometry args={[0.012, 0.016, 0.16, 6]} />
                <meshStandardMaterial color={PIP_COLORS.limb} />
              </mesh>
              <mesh position={[0, 0.18, 0]} material={tipMat}>
                <sphereGeometry args={[0.042, 14, 10]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
