import * as THREE from "three";

let blob: THREE.Texture | null = null;
let glow: THREE.Texture | null = null;

function radialTexture(stops: [number, string][]): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft dark disc for contact shadows (cheap, works without shadow maps). */
export function blobShadowTexture(): THREE.Texture {
  if (!blob) {
    blob = radialTexture([
      [0, "rgba(20,30,50,0.55)"],
      [0.55, "rgba(20,30,50,0.25)"],
      [1, "rgba(20,30,50,0)"],
    ]);
  }
  return blob;
}

/** White radial glow, tinted by material colour and drawn additively. */
export function glowTexture(): THREE.Texture {
  if (!glow) {
    glow = radialTexture([
      [0, "rgba(255,255,255,1)"],
      [0.25, "rgba(255,255,255,0.55)"],
      [1, "rgba(255,255,255,0)"],
    ]);
  }
  return glow;
}
