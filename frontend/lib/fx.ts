/** Sound, click bursts and small one-off signals that don't belong in Redux. */
let ac: AudioContext | undefined, on = true;
export const setSound = (v: boolean) => { on = v; };
/** The one audio context of the page. */
export const audio = () => { try { return ac ??= new AudioContext(); } catch { return undefined; } };
export function beep(notes: [number, number][], type: OscillatorType = "square") {
  if (!on) return;
  try {
    const a = audio(); if (!a) return; void a.resume();
    notes.forEach(([f, d], i) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * d; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.05, t); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d); });
  } catch { /* no audio here */ }
}
export const SFX = {
  click: () => beep([[520, .04], [780, .05]]), move: () => beep([[300, .03]]), open: () => beep([[330, .05], [440, .05], [660, .07]]),
  good: () => beep([[523, .07], [659, .07], [784, .07], [1046, .14]]), bad: () => beep([[180, .1], [120, .18]], "sawtooth"),
  boss: () => beep([[98, .16], [92, .16], [87, .34]], "sawtooth"), land: () => beep([[70, .12], [50, .16]], "triangle"),
  foe: () => beep([[520, .09], [390, .09], [260, .14]]), curse: () => beep([[220, .08], [208, .08], [196, .16]], "triangle"), tick: () => beep([[330, .16]]), go: () => beep([[880, .3]]),
};
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function burst(x: number, y: number, n = 12) {
  const box = document.getElementById("fx"); if (!box) return;
  const cols = ["#ffeed9", "#ffd166", "#2a120c", "#fff"];
  for (let i = 0; i < n; i++) {
    const e = document.createElement("i"), a = i / n * 6.283, d = calm() ? 0 : 26 + (i % 3) * 16;
    e.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % 4]}`; box.append(e);
    e.animate([{ transform: "translate(0,0)" }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px)`, opacity: 1, offset: .7 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 18}px)`, opacity: 0 }], { duration: 420, easing: "steps(7)" }).onfinish = () => e.remove();
  }
}
/* Arena shots, drawn by the battle scene. */
export const shots: { from: number; to: number; t: number }[] = [];
export const hitAt: Record<number, number> = {};
/** Seats are numbered from 0. The boss is 9. */
export const shoot = (from: number, to = 1 - from) => { shots.push({ from, to, t: performance.now() / 1000 }); };
/** The boss's speech bubble: one icon of emotes.ts, from a moment in time. */
export const feels = { icon: "", t: 0 };
export const feel = (icon: string, wait = 0) => { feels.icon = icon; feels.t = performance.now() / 1000 + wait; };
export const any = (l: string[]) => l[Math.floor(Math.random() * l.length)];
/** What each hero is doing right now, by seat. The moves are in moves.ts. */
export type Act = { m: "attack" | "hit" | "dodge" | "fall" | "cheer" | "wave"; t: number };
export const acts: Record<number, Act | undefined> = {};
/** Damage numbers that rise over the boss. t is when the hit lands. */
export const pops: { n: number; big: boolean; t: number }[] = [];
/** The last time you typed something. */
export const typedAt = { t: 0 };
/** When the boss drops into the arena, in seconds. */
export const entrance = { t: -9 };
/* Signals for the editor. */
type Sig = "steal" | "flush" | "tidy";
const subs = new Map<Sig, Set<() => void>>();
export const onSig = (s: Sig, f: () => void) => { const l = subs.get(s) ?? new Set(); subs.set(s, l); l.add(f); return () => { l.delete(f); }; };
export const signal = (s: Sig) => subs.get(s)?.forEach(f => f());
