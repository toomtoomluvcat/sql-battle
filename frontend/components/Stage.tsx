"use client";
import { useEffect, useRef } from "react";
import { ART, PAL, wide, type Ctx } from "@/lib/sprites";
import { calm } from "@/lib/fx";
import { moodOf, portrait, SIZE } from "@/lib/portraits";
import { spriteOf } from "@/lib/looks";
import { drawIdle } from "@/lib/idle";
import { drawEmote, emoteOf } from "@/lib/emotes";
import { paintPlace } from "./Scene";
/** How big each character stands next to a person. */
const BIG: Record<string, number> = { kraken: 2, dragonking: 2, demonking: 1, dragon: 1, golem: 1, guardian: 1, demon: 1, orc: .5 };
export type Act = { step: number; place: string; heroes: string[]; allies: string[]; npc: string; guest: string; speaker: string; mood: string; talking: boolean; travel: string; walk: boolean; fx: string[]; feel: string[] };
/** The side view: the party walks in from the left, the storyteller of the scene stands on the right. */
export function Stage({ act, floor, onArrive }: { act: Act; floor: number; onArrive: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef(act), low = useRef(floor), done = useRef(onArrive);
  useEffect(() => { now.current = act; low.current = floor; done.current = onArrive; });
  useEffect(() => {
    const cv = ref.current!; let id = 0, last = 0, step = -1, t0 = 0, arrived = false, line = "", lineAt = 0; const bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
    const paint = (t: number) => {
      const a = now.current, px = cv.clientWidth < 700 ? 3 : 4, W = Math.ceil(cv.clientWidth / px), H = Math.ceil(cv.clientHeight / px); if (!W || !H) return;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const c = cv.getContext("2d") as Ctx, R = (f: string, x: number, y: number, w: number, h: number) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
      if (a.step !== step) {
        step = a.step; t0 = t; arrived = !a.walk; if (arrived) done.current();
        const coins = a.fx.some(f => f.startsWith("gold+")), hurt = a.fx.some(f => f.startsWith("hp-")), heal = a.fx.some(f => f.startsWith("hp+"));
        if (!calm()) for (let i = 0; i < 22; i++) if (coins || hurt || heal) bits.push({ x: W * .2, y: H * .5, vx: (i * 37 % 23 - 11) * 2.4, vy: -34 - i * 13 % 30, t, c: hurt && i % 2 ? "#d42a3a" : heal && i % 2 ? "#ff8aa0" : coins ? "#ffd166" : hurt ? "#d42a3a" : "#ff8aa0" });
      }
      const sp = W < 150 ? 1.5 : 2, ground = Math.min(H * .7, low.current / px + 26), gy = Math.round(H - ground), walkFor = calm() ? .01 : a.travel ? 2.6 : 1.3, k = a.walk ? Math.min(1, (t - t0) / walkFor) : 1, ease = k < 1 ? 1 - (1 - k) ** 2 : 1, moving = k < .96;
      if (k >= 1 && !arrived) { arrived = true; done.current(); }
      paintPlace(c, R, W, H, Math.round(ground), a.place, t, a.walk && !a.travel ? .4 + .6 * ease : ease);
      const who = (art: string, x: number, foot: number, s: number, lift = 0, flash = false, step = 0) => { if (!moving) { R("rgba(20,8,6,.45)", x + s, foot - 1, 14 * s, 2); drawIdle(c, ART[art] ? art : "narrator", x + 8 * s, foot - lift, s, t, { seed: art.length + x / 40 | 0, still: calm(), flash }); return; } const rows = ART[art] ?? ART.narrator, y = foot - 16 * s; R("rgba(20,8,6,.45)", x + s, foot - 1, 14 * s, 2); const X = Math.round(x), Y = Math.round(y - lift); rows.map(wide).forEach((row, j) => { const top = Math.round(j * s), h = Math.round((j + 1) * s) - top; for (let i = 0; i < 16; i++) { const ch = row[i]; if (ch === ".") continue; const l = Math.round(i * s); c.fillStyle = flash ? "#fff" : PAL[ch]; c.fillRect(X + l, Y + top, Math.round((i + 1) * s) - l, h); } }); if (step) R(PALE, x + (step > 1 ? 3 : 9) * s, foot - s, 4 * s, s); };
      const PALE = "rgba(20,8,6,.5)", bob = calm() || !moving ? 0 : 1, hurt = a.fx.some(f => f.startsWith("hp-")) && t - t0 < .7, shake = hurt && !calm() ? Math.sin(t * 60) * 2 : 0;
      // The person who speaks. New friends walk over and join the row in front.
      const joined = a.fx.find(f => f.startsWith("ally+"))?.slice(5), cast = [a.npc, a.guest].filter((x, i, l) => x && x !== "narrator" && l.indexOf(x) === i);
      if (`${a.speaker}${a.mood}` !== line) { line = `${a.speaker}${a.mood}`; lineAt = t; }
      const mood = moodOf(a.mood), since = t - lineAt, spots: Record<string, [number, number]> = {};
      cast.forEach((n, i) => {
        if (n === joined) return;
        const s = sp + (BIG[n] ?? 0) * (W < 150 ? .6 : 1), me = n === a.speaker, x = W * (i ? .7 : .52) - 8 * s + (1 - ease) * W * (a.walk && !a.travel ? .6 : 1);
        let lift = bob * ((t * 2.4 + i | 0) % 2), dx = 0;
        if (me && !calm()) { if (mood === "shock" && since < .35) lift += 7 * Math.sin(since / .35 * Math.PI); else if (mood === "happy") lift += Math.abs(Math.sin(t * 7)) * 3; else if (mood === "angry") dx = Math.sin(t * 38) * (since < .8 ? 1.6 : .5); else if (mood === "sad") lift = 0; else if (a.talking) lift += (t * 9 | 0) % 2; }
        who(spriteOf(n), x + dx, gy + 5, s, lift); spots[n] = [x + 8 * s + dx, gy + 5 - 16 * s - lift];
      });
      const row = a.allies.filter(x => x === joined ? t - t0 > 1.1 || calm() : !cast.includes(x)), slot = (i: number) => W * .05 + i * 11 * sp * .8;
      const lead = a.travel && moving ? .3 : .09, back = a.walk && !a.travel && k < .4 ? (1 - k / .4) * -W * .4 : 0, cart = a.travel === "cart" && moving, boat = a.travel === "boat" && moving;
      if (boat) { R("#2a5a7a", 0, gy + 1, W, H - gy); for (let i = 0; i < W; i += 14) R("#6fb0c4", (i - t * 40 % 14 + 14), gy + 5 + i % 3 * 5, 7, 1); }
      const ride = cart || boat ? 7 : 0, sway = boat ? Math.sin(t * 3) * 1.6 : cart ? (t * 12 | 0) % 2 : 0;
      a.heroes.forEach((h, i) => { const x = W * lead + back + i * 18 * sp + shake, stepn = moving && !ride ? 1 + ((t * 9 + i | 0) % 2) : 0; who(h, x, gy + 5 - ride - sway, sp, moving && !ride ? (t * 9 + i | 0) % 2 * 2 : bob * ((t * 2 + i * .7 | 0) % 2), hurt && (t * 14 | 0) % 2 === 0, stepn); });
      if (cart || boat) {
        const x0 = W * lead - 6, w = a.heroes.length * 18 * sp + 14, y0 = gy + 5 - ride - sway - 5;
        R("#2a120c", x0 - 1, y0 - 1, w + 2, 11); R("#8a5a36", x0, y0, w, 9); R("#ad7a50", x0, y0, w, 2); for (let i = 5; i < w; i += 9) R("#5f3b22", x0 + i, y0 + 2, 1, 7);
        if (cart) for (const x of [x0 + 4, x0 + w - 14]) { R("#2a120c", x, gy, 11, 11); R("#ad7a50", x + 2, gy + 2, 7, 7); R("#2a120c", x + ((t * 12 | 0) % 2 ? 5 : 2), gy + ((t * 12 | 0) % 2 ? 2 : 5), (t * 12 | 0) % 2 ? 1 : 7, (t * 12 | 0) % 2 ? 7 : 1); } else { R("#2a120c", x0 + 5, y0 + 10, w - 10, 2); R("#dff0f0", x0 - 5, y0 + 9, 9, 2); }
      }
      row.forEach((n, i) => { const s = Math.max(1, sp * .62), hop = moving ? (t * 9 + i | 0) % 2 : bob * ((t * 2 + i * .5 | 0) % 2); if (!ride) who(spriteOf(n), slot(i) + back, gy + 13 + (i % 2) * 3, s, hop); });
      if (joined && t - t0 <= 1.1 && !calm()) { const q = Math.min(1, (t - t0) / 1.1), s = sp + (BIG[joined] ?? 0) * (1 - q); who(spriteOf(joined), W * .52 + (slot(Math.max(0, a.allies.indexOf(joined))) - W * .52) * q - 8 * s * (1 - q), gy + 5 + 8 * q, s * (1 - q) + sp * .62 * q, (t * 9 | 0) % 2 * 2); }
      // Speech bubbles: the speaker's mood, and what each player is doing.
      const at = spots[a.speaker], float = calm() ? 0 : Math.sin(t * 3);
      if (at && a.mood && !moving) drawEmote(R, emoteOf(a.mood), at[0], at[1] - 2 + float, calm() ? 1 : since / .14);
      if (!moving) a.feel.forEach((f, i) => { if (f) drawEmote(R, f, W * lead + i * 18 * sp + 8 * sp, gy + 2 - 16 * sp + Math.round(calm() ? 0 : Math.sin(t * 3 + i + 1))); });
      for (let i = bits.length; i--;) { const b = bits[i], u = t - b.t; if (u > 1.1) { bits.splice(i, 1); continue; } R(b.c, b.x + b.vx * u, gy - 14 + b.vy * u + 70 * u * u, 3, 3); }
      if (a.walk && !calm() && t - t0 < .5) { const q = (t - t0) / .5; for (let y = 0; y < H; y += 12) for (let x = 0; x < W; x += 12) if ((x / 12 * 7 + y / 12 * 5) % 11 / 11 > q) R("#120608", x, y, 12, 12); }
    };
    const loop = (ms: number) => { if (ms - last > 32) { last = ms; paint(ms / 1000); } id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} className="stage" aria-hidden="true" />;
}
/** The large talking face. */
export function Portrait({ id, mood = "", talking = false, className = "" }: { id: string; mood?: string; talking?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef({ mood, talking });
  useEffect(() => { now.current = { mood, talking }; });
  useEffect(() => {
    const c = ref.current!.getContext("2d")!; let last = "";
    const paint = () => {
      const t = performance.now() / 1000, { mood, talking } = now.current, f = { mood: moodOf(mood), talk: talking && !calm() && (t * 8 | 0) % 2 === 0, blink: !calm() && t % 3.7 < .13 }, key = JSON.stringify(f);
      if (key === last) return; last = key; c.clearRect(0, 0, SIZE, SIZE); portrait(id, f).forEach((p, i) => { if (p) { c.fillStyle = p; c.fillRect(i % SIZE, i / SIZE | 0, 1, 1); } });
    };
    paint(); const t = setInterval(paint, 60); return () => clearInterval(t);
  }, [id]);
  return <canvas ref={ref} width={SIZE} height={SIZE} className={"portrait " + className} aria-hidden="true" />;
}
