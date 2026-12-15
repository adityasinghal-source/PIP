"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import type { Cell } from "@/schemas/level-schema";
import { cellHandlers } from "./interaction";

export interface PartInstance {
  position: [number, number, number];
  scale?: [number, number, number];
  rotationY?: number;
  color: string;
  /** The grid cell a tap on this instance refers to (omit for non-interactive parts). */
  cell?: Cell;
}

interface Props {
  items: PartInstance[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  interactive?: boolean;
}

const tmp = new THREE.Object3D();
const tmpColor = new THREE.Color();

/**
 * One draw call for many identical parts (tile caps, columns, pavers…).
 * Per-instance colour gives variation without extra materials.
 */
export function InstancedParts({ items, geometry, material, castShadow, receiveShadow, interactive }: Props) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      tmp.position.set(...it.position);
      tmp.rotation.set(0, it.rotationY ?? 0, 0);
      tmp.scale.set(...(it.scale ?? [1, 1, 1]));
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
      mesh.setColorAt(i, tmpColor.set(it.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
  }, [items]);

  const handlers = useMemo(
    () =>
      cellHandlers((e: ThreeEvent<MouseEvent | PointerEvent>) =>
        e.instanceId !== undefined ? (items[e.instanceId]?.cell ?? null) : null,
      ),
    [items],
  );

  if (items.length === 0) return null;
  return (
    <instancedMesh
      // Re-create when the instance count changes (InstancedMesh capacity is fixed).
      key={items.length}
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      {...(interactive ? handlers : {})}
    />
  );
}
