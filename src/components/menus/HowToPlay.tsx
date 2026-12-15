"use client";

import { useGame } from "@/store/game-store";
import { EnergyCell, GearGlyph, HintIcon, RotateRightIcon, UndoIcon } from "../ui/Icons";
import { Modal } from "../ui/Modal";
import { PipBadge } from "../ui/PipBadge";

const STEPS = [
  {
    icon: <PipBadge size={34} />,
    title: "Tap to move",
    body: "Tap any tile and Pip walks there by the shortest safe path. Pip can't cross gaps, climb cliffs or walk through trees.",
  },
  {
    icon: <RotateRightIcon size={26} />,
    title: "Turn the world",
    body: "Drag left or right (or use the turn buttons, or Q / E) to spin the island in quarter turns. Pinch or scroll to zoom.",
  },
  {
    icon: <span className="block h-6 w-6 rounded-full border-4 border-[#ffb23e] bg-[#7d8597]" />,
    title: "Levers & bridges",
    body: "Tap a lever and Pip walks over and pulls it. Bridges with the same colour gems answer to it.",
  },
  {
    icon: <span className="block h-6 w-6 rounded-md border-[3px] border-[#9a6434] bg-[#d39a5c]" />,
    title: "Crates & plates",
    body: "Stand next to a crate and tap it to push. Plates only stay down while something sits on them.",
  },
  {
    icon: <GearGlyph size={26} className="text-[#e9a400]" />,
    title: "Gears & the portal",
    body: "Collect golden gears for bonus points, then step into the glowing portal. Fewer moves earn an efficiency bonus.",
  },
  {
    icon: <EnergyCell full size={26} />,
    title: "Energy cells",
    body: "Pip has three. Falling or touching live spark grates costs one. Run out and the attempt ends.",
  },
];

export function HowToPlay() {
  const close = useGame((s) => s.setModal);
  return (
    <Modal title="How to Play" onClose={() => close(null)}>
      <ul className="flex flex-col gap-3">
        {STEPS.map((s) => (
          <li key={s.title} className="flex gap-3 rounded-2xl bg-white/70 p-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cream text-ink shadow-sm">{s.icon}</div>
            <div>
              <p className="font-display text-base font-bold text-ink">{s.title}</p>
              <p className="text-sm font-semibold leading-snug text-ink/65">{s.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-ink/50">
        <span className="flex items-center gap-1">
          <UndoIcon size={14} /> Undo (Z)
        </span>
        <span className="flex items-center gap-1">
          <HintIcon size={14} /> Hint (H)
        </span>
        <span>Arrow keys / WASD also move Pip</span>
      </p>
    </Modal>
  );
}
