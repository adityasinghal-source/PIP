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
/**
 * "workshop" frames the island in the area the Workshop panel leaves free:
 * right of the side panel on wide screens, above the bottom sheet on phones.
 */
export type CameraFrame = "center" | "workshop";

const WORKSHOP_PANEL_PX = 432; // side panel width + margins (sm breakpoint and up)

export function CameraRig({
  radius,
  focusY,
  showcase,
  frame = "center",
}: {
  radius: number;
  focusY: number;
  showcase: boolean;
  frame?: CameraFrame;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const yaw = useRef<number | null>(null);
  const showcaseYaw = useRef(0);
  const dist = useRef<number | null>(null);
  const shift = useRef({ x: 0, y: 0 });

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

    // The region of the screen the island should fit in, and how far its centre
    // is from the canvas centre (in pixels).
    const wide = size.width >= 640;
    let regionW = size.width;
    let regionH = size.height;
    let targetShift = { x: 0, y: 0 };
    if (frame === "workshop") {
      if (wide) {
        regionW = Math.max(240, size.width - WORKSHOP_PANEL_PX);
        targetShift = { x: (size.width - regionW) / 2, y: 0 };
      } else {
        regionH = size.height * 0.36;
        targetShift = { x: 0, y: -(size.height / 2 - (size.height * 0.08 + regionH / 2)) };
      }
    }
    const k = Math.min(1, dt * 5);
    shift.current.x += (targetShift.x - shift.current.x) * k;
    shift.current.y += (targetShift.y - shift.current.y) * k;
    if (Math.abs(shift.current.x) + Math.abs(shift.current.y) > 0.5) {
      // Off-centre projection: x<0 / y>0 slides the rendered image right / up.
      camera.setViewOffset(size.width, size.height, -shift.current.x, -shift.current.y, size.width, size.height);
    } else if (camera.view?.enabled) {
      camera.clearViewOffset();
    }

    const vHalfFull = THREE.MathUtils.degToRad(camera.fov / 2);
    // Angular half-sizes of the fitting region.
    const vHalf = Math.atan(Math.tan(vHalfFull) * (regionH / size.height));
    const hHalf = Math.atan(Math.tan(vHalfFull) * (regionW / Math.max(1, size.height)));
    const fit = Math.min(vHalf, hHalf);
    const aspect = regionW / Math.max(1, regionH);
    // Portrait screens are width-limited; the island's diagonal footprint rarely
    // fills the whole bounding circle, so we can sit a little closer there.
    const playFit = aspect < 0.8 ? 0.9 : 1.02;
    const showFit = frame === "workshop" ? 1.08 : 1.32;
    const wanted = (radius / Math.sin(fit)) * (showcase ? showFit : playFit) * (showcase ? 1 : cam.zoom);
    if (dist.current === null) dist.current = wanted;
    dist.current += (wanted - dist.current) * Math.min(1, dt * 4);

    const d = dist.current;
    const y = yaw.current;
    // In the showcase the island sits a little lower to leave room for the title.
    const lookY = focusY + (showcase && frame === "center" ? radius * 0.18 : 0);
    camera.position.set(Math.sin(y) * Math.cos(PITCH) * d, lookY + Math.sin(PITCH) * d, Math.cos(y) * Math.cos(PITCH) * d);
    camera.lookAt(0, lookY, 0);
  });

  return null;
}
