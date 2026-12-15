"use client";

import { useEffect, type RefObject } from "react";
import { useCamera } from "@/store/camera-store";

const DRAG_START_PX = 8;

/**
 * Horizontal drag rotates the camera (snapping to 90° on release), two-finger
 * pinch and mouse wheel zoom. Uses window listeners rather than pointer capture
 * so taps still reach the 3D scene underneath.
 */
export function useDragRotate(target: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = target.current;
    if (!el || !enabled) return;

    const pointers = new Map<number, { x: number; y: number }>();
    let startX = 0;
    let dragging = false;
    let lastOffset = 0;
    let lastT = 0;
    let velocity = 0;
    let pinchStart = 0;
    let zoomStart = 1;

    const pinchDist = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const cam = useCamera.getState();
      if (pointers.size >= 2) {
        const d = pinchDist();
        if (pinchStart > 0) cam.setZoom(zoomStart * (pinchStart / d));
        return;
      }
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) > DRAG_START_PX) dragging = true;
      if (!dragging) return;
      // A full-width drag turns the world roughly half way round.
      const offset = -(dx / Math.max(320, el.clientWidth)) * Math.PI * 1.1;
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1000;
      velocity = velocity * 0.6 + ((offset - lastOffset) / dt) * 0.4;
      lastOffset = offset;
      lastT = now;
      cam.setDragOffset(offset);
    };

    const finish = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size === 0) {
        if (dragging) useCamera.getState().endDrag(velocity);
        dragging = false;
        pinchStart = 0;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        startX = e.clientX;
        dragging = false;
        lastOffset = 0;
        velocity = 0;
        lastT = performance.now();
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", finish);
        window.addEventListener("pointercancel", finish);
      } else if (pointers.size === 2) {
        if (dragging) useCamera.getState().endDrag(0);
        dragging = false;
        pinchStart = pinchDist();
        zoomStart = useCamera.getState().zoom;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cam = useCamera.getState();
      cam.setZoom(cam.zoom * Math.exp(e.deltaY * 0.0012));
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      useCamera.getState().setDragOffset(0);
    };
  }, [target, enabled]);
}
