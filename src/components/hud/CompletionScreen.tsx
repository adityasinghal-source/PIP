"use client";

import { useEffect, useState } from "react";
import { nextLevelId } from "@/game/levels";
import type { ScoreBreakdown } from "@/game/scoring/score";
import { useGame } from "@/store/game-store";
import { GearGlyph, MapIcon, PlayIcon, RestartIcon, SparkleIcon, StarGlyph } from "../ui/Icons";
import { PipBadge } from "../ui/PipBadge";

const CONFETTI_COLORS = ["#ff8a3d", "#2ec4b6", "#ffd166", "#ff6f91", "#9b7bff", "#7fd05e"];

function makeConfetti() {
  return Array.from({ length: 46 }, (_, i) => ({
    left: Math.random() * 100,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    drift: `${(Math.random() - 0.5) * 30}vw`,
    spin: `${(Math.random() - 0.5) * 1080}deg`,
    dur: `${2.2 + Math.random() * 1.8}s`,
    delay: `${Math.random() * 0.6}s`,
    round: Math.random() > 0.6,
  }));
}

function Confetti() {
  const [pieces] = useState(makeConfetti);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              borderRadius: p.round ? "999px" : "3px",
              "--drift": p.drift,
              "--spin": p.spin,
              "--dur": p.dur,
              "--delay": p.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Counts a number up from 0 for a bit of arcade flair. */
function useCountUp(target: number, delayMs: number, durationMs = 700) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delayMs;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / durationMs));
      setV(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, delayMs, durationMs]);
  return v;
}

function Row({ label, value, delay }: { label: React.ReactNode; value: number; delay: number }) {
  const v = useCountUp(value, delay, 500);
  return (
    <div className="animate-fade-up flex items-center justify-between py-1.5 text-sm font-bold text-ink/70" style={{ animationDelay: `${delay}ms` }}>
      <span className="flex items-center gap-1.5">{label}</span>
      <span className="font-display text-base text-ink">+{v}</span>
    </div>
  );
}

export function CompletionScreen() {
  const result = useGame((s) => s.result);
  const resultId = useGame((s) => s.resultId);
  // Re-mount per result so the reveal delay and animations restart cleanly.
  return result ? <CompletionCard key={resultId} result={result} /> : null;
}

function CompletionCard({ result }: { result: ScoreBreakdown }) {
  const level = useGame((s) => s.level);
  const levelId = useGame((s) => s.levelId);
  const { restart, goNext, setScreen } = useGame.getState();
  const [visible, setVisible] = useState(false);

  // Let Pip reach the portal and celebrate before the card appears.
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 1300);
    return () => clearTimeout(t);
  }, []);

  const total = useCountUp(visible ? result.total : 0, 900, 900);
  if (!level || !visible) return null;
  const architect = level.source === "architect";
  const next = !architect && levelId ? nextLevelId(levelId) : null;

  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-ink/25 p-4 backdrop-blur-[2px]">
      <Confetti />
      <div className="glass-panel animate-pop-in relative w-full max-w-sm rounded-[2rem] px-6 pb-6 pt-12 text-center">
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 drop-shadow-[0_10px_14px_rgba(31,42,68,0.3)]">
          <PipBadge size={84} happy />
        </div>
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-pip">
          {architect ? "Architect puzzle solved" : `World ${level.world} complete`}
        </p>
        <h2 className="font-display text-3xl font-bold text-ink">Portal reached!</h2>

        <div className="my-3 flex items-end justify-center gap-2 text-[#f5b400]">
          {[1, 2, 3].map((i) => (
            <span key={i} className="star-pop" style={{ animationDelay: `${250 + i * 180}ms` }}>
              <StarGlyph size={i === 2 ? 52 : 40} filled={result.stars >= i} className={result.stars >= i ? "drop-shadow-[0_3px_0_#d99a00]" : "text-ink/15"} />
            </span>
          ))}
        </div>

        <div className="rounded-2xl bg-white/70 px-4 py-2">
          <Row label="Level complete" value={result.completion} delay={300} />
          <Row
            label={
              <>
                <GearGlyph size={15} className="text-[#e9a400]" /> Gears {result.gearCount}/{level.gears.length}
              </>
            }
            value={result.gears}
            delay={450}
          />
          <Row label={`Efficiency · ${result.moves} moves (par ${result.par})`} value={result.efficiency} delay={600} />
          <div className="mt-1 flex items-center justify-between border-t border-ink/10 pt-2">
            <span className="font-display text-lg font-bold text-ink">Score</span>
            <span className="font-display text-3xl font-bold text-pip">{total}</span>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button onClick={restart} className="btn-chunky btn-soft h-14 flex-1 text-lg">
            <RestartIcon size={20} /> Replay
          </button>
          {architect ? (
            <button onClick={() => setScreen("workshop")} className="btn-chunky btn-violet h-14 flex-[1.4] text-lg">
              <SparkleIcon size={20} /> New puzzle
            </button>
          ) : next ? (
            <button onClick={goNext} className="btn-chunky btn-primary h-14 flex-[1.4] text-lg">
              Next level <PlayIcon size={20} />
            </button>
          ) : (
            <button onClick={() => setScreen("worlds")} className="btn-chunky btn-primary h-14 flex-[1.4] text-lg">
              <MapIcon size={20} /> All worlds
            </button>
          )}
        </div>
        {!next && !architect && <p className="mt-3 text-sm font-bold text-ink/60">You restored every Pocket World. Pip is very proud of you.</p>}
        {architect && <p className="mt-3 text-xs font-bold text-ink/50">The Architect will use this result to pitch your next puzzle.</p>}
      </div>
    </div>
  );
}
