"use client";

import { getLevel, WORLDS, type WorldInfo } from "@/game/levels";
import { useGame } from "@/store/game-store";
import { useProgress } from "@/store/progress-store";
import { BackIcon, GearGlyph, LockIcon, PlayIcon, StarGlyph } from "../ui/Icons";

const ISLAND_COLORS: Record<number, { top: string; side: string; rock: string; accent: string; bg: string }> = {
  1: { top: "#7fd05e", side: "#a9764b", rock: "#8e93a3", accent: "#ffb23e", bg: "from-[#c9f0ff] to-[#eafbe0]" },
  2: { top: "#d8a86f", side: "#8e6f5c", rock: "#857a74", accent: "#2ec4b6", bg: "from-[#ffe2c2] to-[#fff6ea]" },
  3: { top: "#e1dbe9", side: "#ada3bf", rock: "#9f96b5", accent: "#ff6f91", bg: "from-[#e1d9ff] to-[#ffe7f1]" },
};

/** A tiny isometric island illustration for each world card. */
function IslandArt({ world, locked }: { world: number; locked: boolean }) {
  const c = ISLAND_COLORS[world];
  return (
    <svg viewBox="0 0 160 120" className={`h-28 w-full ${locked ? "opacity-50 grayscale" : ""}`} aria-hidden>
      <ellipse cx="80" cy="112" rx="40" ry="5" fill="#1f2a44" opacity="0.08" />
      <g className={locked ? "" : "animate-float"} style={{ transformOrigin: "80px 60px" }}>
        <path d="M30 52 L80 78 L130 52 L80 96 Z" fill={c.rock} />
        <path d="M80 78 L130 52 L80 96 Z" fill="#000" opacity="0.12" />
        <path d="M30 44 L80 70 L80 80 L30 54 Z" fill={c.side} />
        <path d="M130 44 L80 70 L80 80 L130 54 Z" fill={c.side} />
        <path d="M130 44 L80 70 L80 80 L130 54 Z" fill="#000" opacity="0.15" />
        <path d="M30 44 L80 18 L130 44 L80 70 Z" fill={c.top} />
        <path d="M58 46 L80 35 L102 46 L80 57 Z" fill="#fff" opacity="0.25" />
        {world === 1 && (
          <>
            <rect x="52" y="22" width="4" height="14" fill="#8a5a3b" />
            <circle cx="54" cy="20" r="10" fill="#5fbf5a" />
            <circle cx="60" cy="16" r="6" fill="#78cf63" />
          </>
        )}
        {world === 2 && (
          <>
            <rect x="48" y="24" width="16" height="16" rx="2" fill="#d39a5c" stroke="#9a6434" strokeWidth="2" />
            <circle cx="66" cy="22" r="9" fill="none" stroke="#d9a441" strokeWidth="4" strokeDasharray="4 3" />
          </>
        )}
        {world === 3 && (
          <>
            <rect x="46" y="14" width="18" height="26" fill="#cec6da" />
            <path d="M44 14 L55 4 L66 14 Z" fill={c.accent} />
            <rect x="52" y="26" width="6" height="14" rx="3" fill="#7c5cff" />
          </>
        )}
        <path d="M96 40 a8 10 0 0 1 16 0 v6 h-16 z" fill="#e8e1d3" />
        <ellipse cx="104" cy="40" rx="5" ry="6.5" fill={locked ? "#999" : "#8f7cff"} />
        <circle cx="80" cy="44" r="4" fill={c.accent} />
      </g>
    </svg>
  );
}

function WorldCard({ w, index }: { w: WorldInfo; index: number }) {
  const startLevel = useGame((s) => s.startLevel);
  const unlocked = useProgress((s) => s.unlocked);
  const records = useProgress((s) => s.records);
  const levelId = w.levelIds[0];
  const level = getLevel(levelId);
  const isUnlocked = unlocked.includes(levelId);
  const rec = records[levelId];
  const c = ISLAND_COLORS[w.world];
  const difficultyColor = { easy: "bg-mint", medium: "bg-sun text-ink", hard: "bg-rose" }[w.difficulty];

  return (
    <article
      className={`glass-panel animate-pop-in flex w-[17.5rem] shrink-0 snap-center flex-col overflow-hidden rounded-[1.75rem] sm:w-auto`}
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <div className={`relative bg-gradient-to-b ${c.bg} px-4 pt-4`}>
        <span className="absolute left-4 top-4 rounded-full bg-white/80 px-2.5 py-0.5 font-display text-xs font-bold text-ink/70">
          World {w.world}
        </span>
        <span className={`absolute right-4 top-4 rounded-full px-2.5 py-0.5 text-xs font-bold capitalize text-white ${difficultyColor}`}>
          {w.difficulty}
        </span>
        <IslandArt world={w.world} locked={!isUnlocked} />
        {!isUnlocked && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-ink/75 text-white shadow-lg">
              <LockIcon size={26} />
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="font-display text-xl font-bold leading-tight text-ink">{w.name}</h3>
          <p className="mt-1 text-sm font-semibold text-ink/60">{w.tagline}</p>
        </div>
        <div className="flex items-center justify-between text-sm font-bold text-ink/70">
          <span className="flex items-center gap-0.5 text-[#f5b400]">
            {[1, 2, 3].map((i) => (
              <StarGlyph key={i} size={18} filled={!!rec && rec.stars >= i} className={rec && rec.stars >= i ? "" : "text-ink/20"} />
            ))}
          </span>
          <span className="flex items-center gap-1">
            <GearGlyph size={15} className="text-[#e9a400]" /> {rec?.bestGears ?? 0}/{level.gears.length}
          </span>
          <span>{rec ? `${rec.bestScore} pts` : "—"}</span>
        </div>
        <button
          disabled={!isUnlocked}
          onClick={() => startLevel(levelId)}
          className={`btn-chunky mt-auto h-12 w-full text-lg ${rec ? "btn-mint" : "btn-primary"}`}
        >
          {isUnlocked ? (
            <>
              <PlayIcon size={20} /> {rec ? "Replay" : "Play"}
            </>
          ) : (
            <>
              <LockIcon size={18} /> Finish world {w.world - 1}
            </>
          )}
        </button>
      </div>
    </article>
  );
}

export function WorldSelect() {
  const setScreen = useGame((s) => s.setScreen);
  return (
    <div className="absolute inset-0 flex flex-col bg-white/25 backdrop-blur-[3px] safe-top safe-bottom">
      <header className="flex items-center gap-3 px-4">
        <button onClick={() => setScreen("home")} className="btn-chunky btn-soft h-12 w-12" aria-label="Back">
          <BackIcon size={22} />
        </button>
        <h2 className="font-display text-2xl font-bold text-ink drop-shadow-sm sm:text-3xl">Choose a World</h2>
      </header>
      <div className="flex flex-1 items-center overflow-hidden">
        <div className="flex w-full snap-x snap-mandatory gap-4 overflow-x-auto px-6 py-6 sm:mx-auto sm:grid sm:max-w-5xl sm:grid-cols-3 sm:overflow-visible">
          {WORLDS.map((w, i) => (
            <WorldCard key={w.world} w={w} index={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
