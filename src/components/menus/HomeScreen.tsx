"use client";

import { LEVEL_ORDER } from "@/game/levels";
import { useGame } from "@/store/game-store";
import { totalScore, useProgress } from "@/store/progress-store";
import { GearGlyph, HelpIcon, MapIcon, PlayIcon, SettingsIcon, SparkleIcon } from "../ui/Icons";
import { PipBadge } from "../ui/PipBadge";

export function HomeScreen() {
  const startLevel = useGame((s) => s.startLevel);
  const setScreen = useGame((s) => s.setScreen);
  const setModal = useGame((s) => s.setModal);
  const unlocked = useProgress((s) => s.unlocked);
  const records = useProgress((s) => s.records);

  // Play continues from the furthest unlocked level the player hasn't finished.
  const nextUp = LEVEL_ORDER.find((id) => unlocked.includes(id) && !records[id]) ?? LEVEL_ORDER[0];
  const gears = Object.values(records).reduce((n, r) => n + r.bestGears, 0);
  const score = totalScore(records);
  const started = Object.keys(records).length > 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-5 safe-top safe-bottom">
      <header className="animate-fade-up mt-4 flex flex-col items-center sm:mt-8">
        <div className="flex items-center gap-3">
          <div className="animate-float drop-shadow-[0_10px_14px_rgba(31,42,68,0.25)]">
            <PipBadge size={68} />
          </div>
          <h1 className="logo-text text-[4.6rem] leading-none sm:text-[6rem]">PIP</h1>
        </div>
        <p className="mt-3 rounded-full bg-white/70 px-4 py-1 font-display text-sm font-semibold uppercase tracking-[0.35em] text-ink/80 shadow-sm backdrop-blur sm:text-base">
          Pocket Worlds
        </p>
      </header>

      <div className="pointer-events-auto flex w-full max-w-xs flex-col items-center gap-3 animate-fade-up [animation-delay:120ms]">
        {started && (
          <div className="glass-panel mb-1 flex items-center gap-4 rounded-full px-4 py-1.5 text-sm font-bold text-ink/80">
            <span className="flex items-center gap-1.5">
              <GearGlyph size={16} className="text-[#e9a400]" /> {gears}
            </span>
            <span className="h-4 w-px bg-ink/15" />
            <span>{score.toLocaleString()} pts</span>
          </div>
        )}
        <button onClick={() => startLevel(nextUp)} className="btn-chunky btn-primary h-16 w-full text-2xl">
          <PlayIcon size={26} /> {started ? "Continue" : "Play"}
        </button>
        <div className="flex w-full gap-3">
          <button onClick={() => setScreen("worlds")} className="btn-chunky btn-mint h-13 flex-1 py-3 text-lg">
            <MapIcon size={22} /> Worlds
          </button>
          <button onClick={() => setScreen("workshop")} className="btn-chunky btn-violet h-13 flex-1 py-3 text-lg">
            <SparkleIcon size={20} /> Architect
          </button>
        </div>
        <div className="flex w-full gap-3">
          <button onClick={() => setModal("howto")} className="btn-chunky btn-soft h-12 flex-1 text-base">
            <HelpIcon size={20} /> How to Play
          </button>
          <button onClick={() => setModal("settings")} className="btn-chunky btn-soft h-12 w-12 shrink-0" aria-label="Settings">
            <SettingsIcon size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
