"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useFrame } from "@react-three/fiber";
import { cellKey, dirToYaw, DIRS, step } from "@/game/engine/grid";
import type { LevelIndex } from "@/game/engine/level-index";
import type { Tile } from "@/schemas/level-schema";
import { InstancedParts, type PartInstance } from "./InstancedParts";
import { fixedCellHandlers } from "./interaction";
import { hash2, PALETTES, type ThemePalette } from "./palette";

/** Y of the flat bottom shared by every column; rocky roots hang below it. */
export const ISLAND_BASE_Y = -0.6;
const CAP_H = 0.2;

// Shared geometry/material instances (created once, reused by every level).
const geo = {
  cap: new RoundedBoxGeometry(0.98, CAP_H, 0.98, 2, 0.05),
  box: new THREE.BoxGeometry(1, 1, 1),
  paver: new RoundedBoxGeometry(0.42, 0.06, 0.42, 1, 0.02),
  plank: new RoundedBoxGeometry(0.29, 0.06, 0.94, 1, 0.02),
  root: (() => {
    const g = new THREE.ConeGeometry(0.7, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    g.rotateX(Math.PI);
    return g;
  })(),
  step: new RoundedBoxGeometry(0.96, 1, 0.26, 1, 0.03),
  water: new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2),
};

const mat = {
  standard: new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }),
  flat: new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true }),
};

function isSolidTop(t: Tile) {
  return t.kind !== "stairs" && t.kind !== "water";
}

function buildParts(idx: LevelIndex, pal: ThemePalette) {
  const caps: PartInstance[] = [];
  const columns: PartInstance[] = [];
  const bands: PartInstance[] = [];
  const roots: PartInstance[] = [];
  const pavers: PartInstance[] = [];
  const planks: PartInstance[] = [];

  for (const t of idx.level.tiles) {
    const cell = { x: t.x, z: t.z };
    const v = hash2(t.x, t.z);

    // Column top: under the cap, at the stair base, or below the water surface.
    const top = t.kind === "stairs" ? t.h : t.kind === "water" ? t.h - 0.32 : t.h - CAP_H;
    const height = top - ISLAND_BASE_Y;
    if (height > 0.001) {
      const band = Math.min(0.34, height);
      bands.push({
        position: [t.x, top - band / 2, t.z],
        scale: [0.94, band, 0.94],
        color: pal.side,
        cell,
      });
      if (height - band > 0.001) {
        columns.push({
          position: [t.x, ISLAND_BASE_Y + (height - band) / 2, t.z],
          scale: [0.94, height - band, 0.94],
          color: v > 0.5 ? pal.sideDark : pal.side,
          cell,
        });
      }
    }

    // Rocky roots: deeper under the middle of an island, shallow at the rim.
    const neighbours = DIRS.filter((d) => {
      const n = step(cell, d);
      return idx.tiles.has(cellKey(n.x, n.z));
    }).length;
    const depth = 0.45 + neighbours * 0.28 + hash2(t.x, t.z, 3) * 0.55;
    roots.push({
      position: [t.x, ISLAND_BASE_Y - depth / 2, t.z],
      scale: [0.95, depth, 0.95],
      color: hash2(t.x, t.z, 5) > 0.5 ? pal.rock : pal.rockDark,
      rotationY: hash2(t.x, t.z, 9) > 0.5 ? 0 : Math.PI / 2,
    });

    if (!isSolidTop(t)) continue;

    const capColor =
      t.kind === "grass"
        ? pal.grass[Math.floor(v * pal.grass.length) % pal.grass.length]
        : t.kind === "path"
          ? pal.path
          : t.kind === "stone"
            ? pal.stone
            : pal.wood;
    caps.push({ position: [t.x, t.h - CAP_H / 2, t.z], color: capColor, cell });

    if (t.kind === "path" || t.kind === "stone") {
      const base = t.kind === "path" ? pal.paver : pal.stonePaver;
      const c = new THREE.Color(base);
      for (const [ox, oz] of [
        [-0.23, -0.23],
        [0.23, -0.23],
        [-0.23, 0.23],
        [0.23, 0.23],
      ]) {
        const jitter = (hash2(t.x * 3 + ox, t.z * 3 + oz) - 0.5) * 0.06;
        pavers.push({
          position: [t.x + ox, t.h + 0.005, t.z + oz],
          rotationY: (hash2(t.x + ox, t.z + oz, 2) - 0.5) * 0.12,
          color: "#" + c.clone().offsetHSL(0, 0, jitter).getHexString(),
          cell,
        });
      }
    }
    if (t.kind === "wood") {
      const rot = (t.x + t.z) % 2 === 0 ? 0 : Math.PI / 2;
      const c = new THREE.Color(pal.woodPlank);
      [-0.31, 0, 0.31].forEach((o, i) => {
        const along: [number, number] = rot === 0 ? [o, 0] : [0, o];
        planks.push({
          position: [t.x + along[0], t.h + 0.005, t.z + along[1]],
          rotationY: rot,
          color: "#" + c.clone().offsetHSL(0, 0, (hash2(t.x, t.z, i) - 0.5) * 0.08).getHexString(),
          cell,
        });
      });
    }
  }
  return { caps, columns, bands, roots, pavers, planks };
}

export function Island({ idx, highQuality }: { idx: LevelIndex; highQuality: boolean }) {
  const pal = PALETTES[idx.level.theme];
  const parts = useMemo(() => buildParts(idx, pal), [idx, pal]);
  const stairs = idx.level.tiles.filter((t) => t.kind === "stairs");
  const water = idx.level.tiles.filter((t) => t.kind === "water");

  return (
    <group>
      <InstancedParts items={parts.caps} geometry={geo.cap} material={mat.standard} receiveShadow castShadow={highQuality} interactive />
      <InstancedParts items={parts.bands} geometry={geo.box} material={mat.standard} receiveShadow castShadow={highQuality} interactive />
      <InstancedParts items={parts.columns} geometry={geo.box} material={mat.standard} receiveShadow interactive />
      <InstancedParts items={parts.roots} geometry={geo.root} material={mat.flat} />
      <InstancedParts items={parts.pavers} geometry={geo.paver} material={mat.standard} receiveShadow interactive />
      <InstancedParts items={parts.planks} geometry={geo.plank} material={mat.standard} receiveShadow interactive />
      {stairs.map((t) => (
        <Stairs key={`${t.x},${t.z}`} tile={t} pal={pal} />
      ))}
      {water.map((t) => (
        <Water key={`${t.x},${t.z}`} tile={t} pal={pal} />
      ))}
    </group>
  );
}

function Stairs({ tile, pal }: { tile: Tile; pal: ThemePalette }) {
  const handlers = useMemo(() => fixedCellHandlers({ x: tile.x, z: tile.z }), [tile.x, tile.z]);
  const yaw = dirToYaw(tile.dir ?? "N");
  const colors = [pal.path, pal.paver, pal.path, pal.paver];
  return (
    <group position={[tile.x, tile.h, tile.z]} rotation={[0, yaw, 0]} {...handlers}>
      {[0, 1, 2, 3].map((i) => {
        const hgt = (i + 1) * 0.25;
        return (
          <mesh
            key={i}
            geometry={geo.step}
            position={[0, hgt / 2, -0.375 + i * 0.25]}
            scale={[1, hgt, 1]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color={colors[i]} roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
}

const waterMaterial = new THREE.MeshStandardMaterial({
  transparent: true,
  opacity: 0.82,
  roughness: 0.15,
  metalness: 0.1,
});

function Water({ tile, pal }: { tile: Tile; pal: ThemePalette }) {
  const handlers = useMemo(() => fixedCellHandlers({ x: tile.x, z: tile.z }), [tile.x, tile.z]);
  const m = useMemo(() => {
    const mm = waterMaterial.clone();
    mm.color.set(pal.water);
    mm.emissive.set(pal.water);
    mm.emissiveIntensity = 0.15;
    return mm;
  }, [pal.water]);
  useFrame(({ clock }) => {
    m.emissiveIntensity = 0.14 + Math.sin(clock.elapsedTime * 1.6 + tile.x) * 0.06;
  });
  return (
    <group {...handlers}>
      <mesh position={[tile.x, tile.h - 0.14, tile.z]} geometry={geo.water} material={m} receiveShadow />
    </group>
  );
}
