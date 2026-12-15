"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { cameraYaw, useCamera } from "@/store/camera-store";

const PITCH = 0.62; // ~35°, close to a classic isometric diorama view

/**
 * Orbits the camera around the island. Rotation snaps to quarter turns (or
 * follows the finger while dragging); distance auto-fits the level to the
 * viewport so portrait phones see the whole puzzle.
 */
export function CameraRig({ radius, focusY, showcase }: { radius: number; focusY: number; showcase: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const yaw = useRef<number | null>(null);
  const showcaseYaw = useRef(0);
  const dist = useRef<number | null>(null);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const cam = useCamera.getState();
    let target = cameraYaw(cam.quarterTurns, cam.dragOffset);
    if (showcase) {
      showcaseYaw.current += dt * 0.12;
      target += showcaseYaw.current;
    } else {
      showcaseYaw.current = 0;
    }
    if (yaw.current === null) yaw.current = target;
    // Never spin the long way round (e.g. when leaving the rotating showcase).
    const TAU = Math.PI * 2;
    yaw.current -= Math.round((yaw.current - target) / TAU) * TAU;
    // Snappier while dragging so the world tracks the finger.
    const follow = cam.dragOffset !== 0 ? 22 : 7;
    yaw.current += (target - yaw.current) * Math.min(1, dt * follow);

    const aspect = size.width / Math.max(1, size.height);
    const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    const fit = Math.min(vHalf, hHalf);
    // Portrait screens are width-limited; the island's diagonal footprint rarely
    // fills the whole bounding circle, so we can sit a little closer there.
    const playFit = aspect < 0.8 ? 0.9 : 1.02;
    const wanted = (radius / Math.sin(fit)) * (showcase ? 1.32 : playFit) * (showcase ? 1 : cam.zoom);
    if (dist.current === null) dist.current = wanted;
    dist.current += (wanted - dist.current) * Math.min(1, dt * 4);

    const d = dist.current;
    const y = yaw.current;
    // In the showcase the island sits a little lower to leave room for the title.
    const lookY = focusY + (showcase ? radius * 0.18 : 0);
    camera.position.set(Math.sin(y) * Math.cos(PITCH) * d, lookY + Math.sin(PITCH) * d, Math.cos(y) * Math.cos(PITCH) * d);
    camera.lookAt(0, lookY, 0);
  });

  return null;
}
