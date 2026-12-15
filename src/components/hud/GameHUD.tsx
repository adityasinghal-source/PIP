"use client";

import { useEffect, useRef, useState } from "react";
import { GEAR_POINTS } from "@/game/scoring/score";
import { useCamera } from "@/store/camera-store";
import { useGame, type Toast } from "@/store/game-store";
import { MAX_LIVES } from "@/game/engine/rules";
import {
  BackIcon,
  CloseIcon,
  EnergyCell,
  GearGlyph,
  HintIcon,
  RestartIcon,
  RotateLeftIcon,
  RotateRightIcon,
  UndoIcon,
} from "../ui/Icons";

function ControlButton({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} title={label} className="btn-chunky btn-soft h-14 w-14 flex-col gap-0 sm:h-[3.75rem] sm:w-[3.75rem]">
      {children}
      <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-ink/55">{label}</span>
    </button>
  );
}

function Lives({ lives }: { lives: number }) {
  const prev = useRef(lives);
  const [drained, setDrained] = useState<number | null>(null);
  useEffect(() => {
    if (lives < prev.current) {
      setDrained(lives);
      const t = setTimeout(() => setDrained(null), 650);
      prev.current = lives;
      return () => clearTimeout(t);
    }
    prev.current = lives;
  }, [lives]);
  return (
    <div className="flex items-center gap-1" aria-label={`${lives} of ${MAX_LIVES} energy cells`}>
      {Array.from({ length: MAX_LIVES }, (_, i) => (
        <EnergyCell key={i} full={i < lives} size={22} className={drained === i ? "cell-drain" : ""} />
      ))}
    </div>
  );
}

function ToastView({ toast }: { toast: Toast }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), toast.tone === "info" ? 4200 : 2600);
    return () => clearTimeout(t);
  }, [toast.tone]);
  const color = toast.tone === "bad" ? "text-rose" : toast.tone === "good" ? "text-mint-dark" : "text-ink/80";
  return (
    <div className={`transition-all duration-300 ${visible ? "animate-fade-up opacity-100" : "-translate-y-3 opacity-0"}`} role="status">
      <p className={`glass-panel max-w-sm rounded-2xl px-4 py-2 text-center text-sm font-bold ${color}`}>{toast.text}</p>
    </div>
  );
}

export function GameHUD() {
  const level = useGame((s) => s.level);
  const game = useGame((s) => s.game);
  const history = useGame((s) => s.history);
  const hint = useGame((s) => s.hint);
  const toast = useGame((s) => s.toast);
  const { setScreen, undo, restart, showHint, dismissHint } = useGame.getState();
  const rotate = useCamera((s) => s.rotate);

  if (!level || !game) return null;
  const gears = game.collected.length;
  const playing = game.status === "playing";

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between safe-top safe-bottom">
      {/* Top bar */}
      <header className="flex items-start justify-between gap-2 px-3 sm:px-5">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2">
          <button
            onClick={() => setScreen(level.source === "architect" ? "workshop" : "worlds")}
            className="btn-chunky btn-soft h-12 w-12 shrink-0"
            aria-label={level.source === "architect" ? "Back to the Workshop" : "World map"}
          >
            <BackIcon size={22} />
          </button>
          <div className="glass-panel min-w-0 rounded-2xl px-3 py-1.5">
            <p className={`text-[10px] font-extrabold uppercase tracking-[0.18em] ${level.source === "architect" ? "text-[#8a68f5]" : "text-pip"}`}>
              {level.source === "architect" ? "Architect puzzle" : `World ${level.world}`}
            </p>
            <h1 className="truncate font-display text-[15px] font-bold leading-tight text-ink sm:text-lg">{level.name}</h1>
          </div>
        </div>
        <div className="glass-panel pointer-events-auto flex shrink-0 flex-col items-end gap-1 whitespace-nowrap rounded-2xl px-3 py-1.5 sm:flex-row sm:items-center sm:gap-4">
          <Lives lives={game.lives} />
          <div className="flex items-center gap-2.5 text-sm font-extrabold text-ink sm:gap-3">
            <span className="flex items-center gap-1" aria-label={`${gears} of ${level.gears.length} gears`}>
              <GearGlyph size={17} className="text-[#e9a400]" />
              {gears}/{level.gears.length}
            </span>
            <span aria-label="Score">
              <span className="text-ink/45">★</span> {gears * GEAR_POINTS}
            </span>
            <span className="text-ink/55" aria-label="Moves">
              {game.moves} <span className="hidden text-[10px] uppercase sm:inline">moves</span>
              <span className="text-[10px] uppercase sm:hidden">mv</span>
            </span>
          </div>
        </div>
      </header>

      {/* Toasts & hints sit between the bars, out of the way of the island centre */}
      <div className="flex flex-1 flex-col items-center justify-between px-4 pt-3">
        <div>{toast && <ToastView key={toast.id} toast={toast} />}</div>
        {hint && playing && (
          <div key={hint.id} className="glass-panel pointer-events-auto animate-pop-in mb-3 flex max-w-sm items-start gap-3 rounded-2xl p-3 pr-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sun text-ink">
              <HintIcon size={20} />
            </div>
            <p className="pt-1 text-sm font-bold leading-snug text-ink/80">{hint.text}</p>
            <button onClick={dismissHint} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/50 hover:bg-ink/5" aria-label="Dismiss hint">
              <CloseIcon size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <footer className="pointer-events-auto flex items-end justify-between gap-2 px-3 sm:px-5">
        <ControlButton label="Turn" onClick={() => rotate(-1)}>
          <RotateLeftIcon size={22} />
        </ControlButton>
        <div className="flex gap-2 sm:gap-3">
          <ControlButton label="Undo" onClick={undo} disabled={!playing || history.length === 0}>
            <UndoIcon size={22} />
          </ControlButton>
          <ControlButton label="Restart" onClick={restart}>
            <RestartIcon size={22} />
          </ControlButton>
          <ControlButton label="Hint" onClick={showHint} disabled={!playing || level.hints.length === 0}>
            <HintIcon size={22} />
          </ControlButton>
        </div>
        <ControlButton label="Turn" onClick={() => rotate(1)}>
          <RotateRightIcon size={22} />
        </ControlButton>
      </footer>
    </div>
  );
}
