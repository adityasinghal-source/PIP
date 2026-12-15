"use client";

import { useEffect, useState } from "react";
import { useGame } from "@/store/game-store";
import { EnergyCell, MapIcon, RestartIcon } from "../ui/Icons";

export function FailScreen() {
  const status = useGame((s) => s.game?.status);
  return status === "lost" ? <FailCard /> : null;
}

function FailCard() {
  const { restart, setScreen } = useGame.getState();
  const [visible, setVisible] = useState(false);

  // Give the fall animation a moment before the card appears.
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 900);
    return () => clearTimeout(t);
  }, []);

  if (!visible) return null;
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-ink/30 p-4 backdrop-blur-[2px]">
      <div className="glass-panel animate-pop-in w-full max-w-xs rounded-[2rem] p-6 text-center">
        <div className="mx-auto mb-2 flex w-fit gap-1.5 opacity-70">
          <EnergyCell full={false} size={30} />
          <EnergyCell full={false} size={30} />
          <EnergyCell full={false} size={30} />
        </div>
        <h2 className="font-display text-2xl font-bold text-ink">Out of energy</h2>
        <p className="mt-1 text-sm font-semibold text-ink/60">Pip needs a recharge. Have another go — you&apos;ve got this.</p>
        <div className="mt-5 flex flex-col gap-3">
          <button onClick={restart} className="btn-chunky btn-primary h-14 w-full text-lg">
            <RestartIcon size={20} /> Try again
          </button>
          <button onClick={() => setScreen(useGame.getState().level?.source === "architect" ? "workshop" : "worlds")} className="btn-chunky btn-soft h-12 w-full text-base">
            <MapIcon size={18} /> World map
          </button>
        </div>
      </div>
    </div>
  );
}
