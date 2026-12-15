/**
 * Tiny procedural sound effects using the Web Audio API — no audio assets to
 * download. Every call is a no-op when sound is disabled or audio is blocked.
 */

type SfxName = "step" | "toggle" | "gear" | "push" | "bridge" | "win" | "ouch" | "nope" | "tap" | "lose";

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  ac: AudioContext,
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; slideTo?: number } = {},
) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, start + dur);
  const peak = opts.gain ?? 0.12;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playSfx(name: SfxName) {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  switch (name) {
    case "step":
      tone(ac, 520 + Math.random() * 60, t, 0.06, { type: "triangle", gain: 0.035 });
      break;
    case "tap":
      tone(ac, 880, t, 0.05, { type: "sine", gain: 0.05 });
      break;
    case "toggle":
      tone(ac, 220, t, 0.08, { type: "square", gain: 0.05 });
      tone(ac, 440, t + 0.07, 0.12, { type: "triangle", gain: 0.08 });
      break;
    case "bridge":
      for (let i = 0; i < 4; i++) tone(ac, 300 + i * 70, t + i * 0.07, 0.07, { type: "triangle", gain: 0.05 });
      break;
    case "push":
      tone(ac, 140, t, 0.16, { type: "sawtooth", gain: 0.04, slideTo: 90 });
      break;
    case "gear":
      tone(ac, 988, t, 0.1, { type: "sine", gain: 0.09 });
      tone(ac, 1319, t + 0.08, 0.18, { type: "sine", gain: 0.08 });
      break;
    case "win":
      [523, 659, 784, 1047].forEach((f, i) => tone(ac, f, t + i * 0.11, 0.3, { type: "triangle", gain: 0.09 }));
      break;
    case "ouch":
      tone(ac, 400, t, 0.35, { type: "square", gain: 0.05, slideTo: 80 });
      break;
    case "lose":
      [392, 330, 262].forEach((f, i) => tone(ac, f, t + i * 0.16, 0.3, { type: "triangle", gain: 0.08 }));
      break;
    case "nope":
      tone(ac, 180, t, 0.09, { type: "square", gain: 0.035 });
      tone(ac, 150, t + 0.1, 0.1, { type: "square", gain: 0.035 });
      break;
  }
}
