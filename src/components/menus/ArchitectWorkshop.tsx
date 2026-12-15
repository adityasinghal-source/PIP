"use client";

import { useEffect, useState } from "react";
import type { GenerationResult, RejectionStage } from "@/ai/architect";
import { difficultyTarget } from "@/ai/difficulty";
import { MECHANICS, MECHANIC_LABELS, type GenerationRequest } from "@/schemas/generation-schema";
import { useArchitect } from "@/store/architect-store";
import { useGame } from "@/store/game-store";
import { playerPerformance, useProgress } from "@/store/progress-store";
import { BackIcon, CheckIcon, CrossIcon, GearGlyph, PlayIcon, RestartIcon, SparkleIcon } from "../ui/Icons";

const DIFFICULTIES: GenerationRequest["difficulty"][] = ["easy", "medium", "hard"];
const THEMES: { id: GenerationRequest["theme"]; label: string; swatch: string }[] = [
  { id: "garden", label: "Garden", swatch: "bg-[#7fd05e]" },
  { id: "workshop", label: "Workshop", swatch: "bg-[#c98e57]" },
  { id: "citadel", label: "Citadel", swatch: "bg-[#bfb2ff]" },
];
const LOADING_LINES = [
  "Reading the design notes…",
  "Sketching a new island…",
  "Placing levers and bridges…",
  "Checking every step with the solver…",
  "Choosing where the gears go…",
  "Writing friendly hints…",
];

/** Player-facing reason a draft was sent back (validation stage → phrase). */
const REJECTION_TEXT: Record<RejectionStage, string> = {
  model: "came back garbled",
  schema: "had a formatting problem",
  rules: "broke a placement rule",
  solver: "couldn't be solved",
  difficulty: "missed the difficulty target",
};

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: React.ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1 rounded-2xl bg-ink/5 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl font-display text-sm font-semibold capitalize transition-all ${
            value === o.id ? "bg-white text-ink shadow-sm" : "text-ink/55 hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/45">{title}</h3>
      {children}
    </section>
  );
}

function LoadingView() {
  const startedAt = useArchitect((s) => s.startedAt);
  const cancel = useArchitect((s) => s.cancel);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const progress = useArchitect((s) => s.progress);
  const lastRejection = useArchitect((s) => s.lastRejection);
  const secs = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  // Once a design has been rejected, show the real repair loop instead of flavour text.
  const line =
    lastRejection && progress
      ? `Design ${progress.attempt - (progress.type === "rejected" ? 0 : 1)} ${REJECTION_TEXT[lastRejection]}. ` +
        (progress.type === "attempt" ? `Revising (try ${progress.attempt} of ${progress.maxAttempts})…` : "Revising…")
      : LOADING_LINES[Math.min(LOADING_LINES.length - 1, Math.floor(secs / 7))];
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl bg-white/70 px-4 py-6 text-center" role="status" aria-live="polite">
      <div className="relative h-16 w-16">
        <GearGlyph size={64} className="absolute inset-0 animate-[spin_3s_linear_infinite] text-[#9b7bff]" />
        <SparkleIcon size={22} className="absolute -right-1 -top-1 animate-pulse text-sun" />
      </div>
      <p className="font-display text-lg font-bold text-ink">The Architect is designing…</p>
      <p className="text-sm font-semibold text-ink/60">{line}</p>
      <p className="text-xs font-bold tabular-nums text-ink/40">{secs}s · this can take a minute or two</p>
      <button onClick={cancel} className="btn-chunky btn-soft mt-1 h-10 px-5 text-sm">
        Cancel
      </button>
    </div>
  );
}

function CheckRow({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <li className="flex items-start gap-2.5 py-1">
      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-white ${ok ? "bg-mint" : "bg-rose"}`}>
        {ok ? <CheckIcon size={13} strokeWidth={3.5} /> : <CrossIcon size={12} strokeWidth={3.5} />}
      </span>
      <span className="text-sm font-bold text-ink/80">
        {label}
        {detail && <span className="block text-xs font-semibold text-ink/50">{detail}</span>}
      </span>
    </li>
  );
}

function ResultView({ result }: { result: GenerationResult }) {
  const { playResult, generate } = useArchitect.getState();
  const fromAI = result.source === "architect";
  const isMock = result.provider?.id === "mock";
  const badge = !fromAI ? "Backup level" : isMock ? "Mock" : `${result.provider?.label ?? "AI"} generated`;
  const level = result.level;
  const stats = result.stats;
  return (
    <div className="flex animate-fade-up flex-col gap-3">
      {!fromAI && (
        <div className="rounded-2xl border border-sun/60 bg-sun/20 px-3 py-2 text-sm font-bold text-ink/75">
          {result.fallbackReason} Here&apos;s a verified backup puzzle instead.
        </div>
      )}
      <div className="rounded-3xl bg-white/80 p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider">
          <span className={`rounded-full px-2 py-0.5 text-white ${fromAI && !isMock ? "bg-[#8a68f5]" : "bg-ink/50"}`} title={result.provider?.model}>
            {badge}
          </span>
          <span className="rounded-full bg-ink/5 px-2 py-0.5 capitalize text-ink/60">{level.difficulty}</span>
          <span className="rounded-full bg-ink/5 px-2 py-0.5 capitalize text-ink/60">{level.theme}</span>
        </div>
        <h3 className="mt-2 font-display text-2xl font-bold leading-tight text-ink">{level.name}</h3>
        {level.intro && <p className="mt-1 text-sm font-semibold text-ink/65">{level.intro}</p>}
        {fromAI && result.designNotes && (
          <p className="mt-2 rounded-xl bg-[#f3efff] px-3 py-2 text-xs font-semibold leading-snug text-[#5b45b0]">
            <span className="font-extrabold">Architect&apos;s note: </span>
            {result.designNotes}
          </p>
        )}
        <div className="mt-2 flex gap-4 text-xs font-bold text-ink/55">
          <span>{level.tiles.length} tiles</span>
          <span className="flex items-center gap-1">
            <GearGlyph size={13} className="text-[#e9a400]" /> {level.gears.length}
          </span>
          <span>par {level.parMoves}</span>
        </div>
      </div>

      {fromAI && stats && (
        <div className="rounded-3xl bg-white/70 p-4">
          <h4 className="mb-1 font-display text-base font-bold text-ink">Validation</h4>
          <ul>
            <CheckRow ok label="Matches the level schema" />
            <CheckRow ok label="Obeys the game rules" detail="Coordinates, references and placements all check out." />
            <CheckRow
              ok
              label={`Solvable in ${stats.moves} moves`}
              detail={`${stats.pulls} lever ${stats.pulls === 1 ? "pull" : "pulls"}, ${stats.pushes} crate ${stats.pushes === 1 ? "push" : "pushes"} · all gears in ${stats.parMoves}`}
            />
            <CheckRow ok label="Can't be won by just walking" />
            <CheckRow ok label={`Meets the ${level.difficulty} target`} detail={`At least ${result.target.minMoves} moves and ${result.target.minInteractions} ${result.target.minInteractions === 1 ? "interaction" : "interactions"}`} />
          </ul>
          {result.warnings.length > 0 && <p className="mt-1 text-xs font-semibold text-ink/50">Note: {result.warnings.join(" ")}</p>}
        </div>
      )}

      {result.attempts.length > 0 && (
        <details className="rounded-3xl bg-white/60 p-4 text-sm" open={result.attempts.length > 1}>
          <summary className="cursor-pointer font-display font-bold text-ink">
            {result.attempts.length} design {result.attempts.length === 1 ? "attempt" : "attempts"} · {(result.ms / 1000).toFixed(1)}s
          </summary>
          <ol className="mt-2 flex flex-col gap-1.5">
            {result.attempts.map((a) => (
              <li key={a.attempt} className="flex gap-2">
                <span className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${a.ok ? "bg-mint" : "bg-rose"}`} />
                <span className="text-xs font-semibold text-ink/65">
                  <b className="text-ink/80">#{a.attempt}</b> {a.ok ? "Accepted" : `Rejected at ${a.stage}`}
                  {!a.ok && a.errors[0] && <span className="block text-ink/50">{a.errors[0]}</span>}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs font-semibold text-ink/50">
            Knowledge retrieved: {result.knowledgeUsed.length} design notes and {result.examplesUsed.length} verified example
            {result.examplesUsed.length === 1 ? "" : "s"}.
          </p>
        </details>
      )}

      <div className="flex gap-3">
        <button onClick={generate} className="btn-chunky btn-soft h-14 flex-1 text-base">
          <RestartIcon size={18} /> New design
        </button>
        <button onClick={playResult} className="btn-chunky btn-primary h-14 flex-[1.4] text-lg">
          <PlayIcon size={20} /> Play it
        </button>
      </div>
    </div>
  );
}

export function ArchitectWorkshop() {
  const setScreen = useGame((s) => s.setScreen);
  const { difficulty, theme, mechanics, status, error, result, connection } = useArchitect();
  const { setDifficulty, setTheme, toggleMechanic, generate } = useArchitect.getState();
  const records = useProgress((s) => s.records);
  const history = useProgress((s) => s.architectHistory);
  const target = difficultyTarget({ difficulty, theme, mechanics, performance: playerPerformance(records, history) });

  useEffect(() => {
    const a = useArchitect.getState();
    void a.checkStatus();
    if (a.result) a.previewResult();
  }, []);

  const loading = status === "loading";
  const noMechanism = !mechanics.includes("bridge") && !mechanics.includes("crate") && !mechanics.includes("grate");

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col safe-top">
      <header className="pointer-events-auto flex items-center gap-3 px-4">
        <button onClick={() => setScreen("home")} className="btn-chunky btn-soft h-12 w-12 shrink-0" aria-label="Back">
          <BackIcon size={22} />
        </button>
        <div className="min-w-0">
          <h2 className="truncate font-display text-2xl font-bold text-ink drop-shadow-sm">Architect&apos;s Workshop</h2>
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink/60">
            <span
              className={`h-2 w-2 rounded-full ${
                connection === null ? "bg-ink/20" : connection.provider === "mock" ? "bg-[#8a68f5]" : connection.configured ? "bg-mint" : "bg-sun"
              }`}
            />
            {connection === null
              ? "Checking connection…"
              : connection.provider === "mock"
                ? "Mock generator (offline, no AI)"
                : connection.configured
                  ? `${connection.label} is ready · ${connection.model}`
                  : "Offline: backup puzzles only"}
          </p>
        </div>
      </header>

      <div className="flex-1" />

      <aside className="glass-panel pointer-events-auto flex max-h-[62dvh] flex-col gap-4 overflow-y-auto rounded-t-[2rem] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:absolute sm:bottom-4 sm:left-4 sm:top-24 sm:max-h-none sm:w-[24rem] sm:rounded-[2rem]">
        {loading ? (
          <LoadingView />
        ) : (
          <>
            <Section title="Difficulty">
              <Segmented label="Difficulty" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES.map((d) => ({ id: d, label: d }))} />
            </Section>
            <Section title="World style">
              <Segmented
                label="Theme"
                value={theme}
                onChange={setTheme}
                options={THEMES.map((t) => ({ id: t.id, label: (<><span className={`h-3 w-3 rounded-full ${t.swatch}`} />{t.label}</>) }))}
              />
            </Section>
            <Section title="Mechanics">
              <div className="flex flex-wrap gap-2">
                {MECHANICS.map((m) => {
                  const on = mechanics.includes(m);
                  return (
                    <button
                      key={m}
                      aria-pressed={on}
                      onClick={() => toggleMechanic(m)}
                      className={`rounded-full px-3 py-2 text-sm font-bold transition-all ${on ? "bg-[#8a68f5] text-white shadow-[0_3px_0_#6a4bd6]" : "bg-ink/5 text-ink/55 hover:bg-ink/10"}`}
                    >
                      {MECHANIC_LABELS[m]}
                    </button>
                  );
                })}
              </div>
              {noMechanism && <p className="text-xs font-bold text-rose">Pick levers, crates or grates: every puzzle needs at least one mechanism.</p>}
            </Section>
            <p className="rounded-2xl bg-[#f3efff] px-3 py-2 text-xs font-bold leading-snug text-[#5b45b0]">
              <SparkleIcon size={13} className="mr-1 inline align-[-2px]" />
              {target.adaptation}
            </p>
            <button onClick={generate} disabled={noMechanism} className="btn-chunky btn-violet h-14 w-full text-lg">
              <SparkleIcon size={20} /> {result ? "Generate another" : "Generate puzzle"}
            </button>
            {status === "error" && error && (
              <p className="rounded-2xl bg-rose/10 px-3 py-2 text-sm font-bold text-rose" role="alert">
                {error}
              </p>
            )}
          </>
        )}
        {result && !loading && <ResultView result={result} />}
      </aside>
    </div>
  );
}
