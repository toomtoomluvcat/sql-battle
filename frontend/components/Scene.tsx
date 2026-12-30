"use client";
import { useEffect, useRef } from "react";
import type { Ctx } from "@/lib/sprites";
import { bossArt } from "@/lib/bosses";
import { drawIdle } from "@/lib/idle";
import { drawHero } from "@/lib/moves";
import { drawEmote } from "@/lib/emotes";
import { SFX, acts, pops, calm, entrance, feels, hitAt, shots } from "@/lib/fx";
import { THEMES } from "@/lib/themes";
type Rect = (f: string, x: number, y: number, w: number, h: number) => void;
const ROWS: Record<string, string[]> = { "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"], "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"], "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"], "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"], "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"] };
/** Sky, sun, hills, props and ground. pan (0 to 1) scrolls a double-width world past the camera, for walking. */
export function paintPlace(c: Ctx, R: Rect, W: number, H: number, ground: number, theme: string, t: number, pan = -1) {
  const gy = H - ground, th = THEMES[theme] ?? THEMES.castle, still = calm() ? 0 : t, [base, edge, tile] = th.ground, wide = pan < 0 ? W : W * 2, off = pan < 0 ? 0 : Math.round(W * pan);
  th.sky.forEach((b, i) => { const y = i * gy / 6; R(b, 0, y, W, gy / 6 + 1); if (i) for (let x = 0; x < W; x += 4) R(b, x, y - 2, 2, 2); });
  const cx = W / 2;
  if (th.sun) { const r = Math.min(gy * .5, W * .2, 58); for (let y = -r; y <= 0; y += 2) { if (y > -r * .45 && Math.round(-y / 2) % 5 < 1) continue; const w = Math.sqrt(r * r - y * y); R(th.sun[y < -r * .55 ? 0 : 1], cx - w, gy + y - 3, w * 2, 2); } }
  if (th.hill) for (let x = 0; x < W; x += 2) { const u = x + off * .4, h = ground * .7 + ground * .3 * (Math.sin(u * .035) + .6 * Math.sin(u * .08 + 1)); R(th.hill, x, gy - Math.round(h / 2) * 2, 2, h + 2); }
  c.save(); c.translate(-off, 0); th.deco(R, wide, gy, ground, still, c);
  R(base, 0, gy, wide, ground); R("#2a120c", 0, gy, wide, 2); R(edge, 0, gy + 2, wide, 3);
  for (let y = gy + 8; y < H; y += 8) for (let x = ((y - gy) / 8 % 2) * 8; x < wide; x += 16) R(tile, x, y, 8, 4);
  c.restore();
}
/** The pixel landscape. With fighters it is the arena, without them it is a backdrop. */
export function Scene({ px = 4, sprite = 2, ground = 22, fighters = [], boss, theme = "castle", className = "", spread = .3, hp, seat = -1 }: { hp?: number[]; seat?: number; spread?: number; theme?: string; boss?: string; px?: number; sprite?: number; ground?: number; fighters?: string[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), who = fighters.join(), life = useRef(hp);
  useEffect(() => { life.current = hp; });
  useEffect(() => {
    const cv = ref.current!; let id = 0, last = 0, landed = true;
    const paint = (t: number) => {
      const W = Math.ceil(cv.clientWidth / px), H = Math.ceil(cv.clientHeight / px); if (!W || !H) return;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const c = cv.getContext("2d") as Ctx, R = (f: string, x: number, y: number, w: number, h: number) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
      const sp = W < 170 ? 1 : sprite, gy = H - ground;
      paintPlace(c, R, W, H, ground, theme, t); const cx = W / 2;
      const f = who ? who.split(",") : []; if (!f.length) return;
      const off = Math.min(W * spread, spread * 400), still = calm(), y = gy - 16 * sp + 3, bs = sp + 1;
      const xs: Record<number, number> = {}; f.forEach((_, i) => { xs[i] = Math.round(boss ? W * (W < 450 ? .32 : .27) + i * 17 * sp * (W < 170 ? .95 : 1.05) - 8 * sp : cx + (i ? off : -off) - 8 * sp); }); if (boss) xs[9] = Math.round(W * .8 - 8 * bs);
      if (boss) {
        const big = !!bossArt(boss), s = big ? Math.max(1, Math.round(16 * bs / 24)) : bs, wide = (big ? 24 : 16) * s, hurt = (hitAt[9] ?? 0) > t, mid = xs[9] + 8 * bs;
        const lunge = still ? 0 : hurt ? 3 : shots.some(q => q.from === 9 && t - q.t < .22) ? -5 : 0; // it leans into an attack and flinches from a hit
        const since = t - entrance.t, up = still || since > .32 ? 0 : since < 0 ? H + 40 : Math.round(H * (1 - (since / .32) ** 2)); // it drops in from above
        if (since > .32 && since < .8) { if (!landed) { landed = true; SFX.land(); } const k = (since - .32) / .48; if (!still) for (let i = 0; i < 8; i++) { const d = i - 3.5; R(i % 2 ? "#ffeed9" : "#d9c3a8", mid + d * (4 + 9 * k), gy - 1 - Math.round(7 * Math.sin(k * 3.14) * (1 - Math.abs(d) / 6)), 3, 3); } } else if (since < 0) landed = false;
        R("#2a120c", mid - wide / 2 + s + lunge, gy + 1, wide - 2 * s, 2); drawIdle(c, boss, mid + lunge, gy + 3 - up, s, t, { still, flash: hurt });
        const age = t - feels.t;
        if (feels.icon && since > .4 && age > 0 && age < 2.6) { const right = mid + wide / 2 + 20 < W; drawEmote(R, feels.icon, right ? mid + wide / 2 + 9 : mid - wide / 2 - 9, Math.max(22, gy - 22 + (still ? 0 : Math.round(Math.sin(t * 3)))), still ? 1 : age / .14); }
      }
      f.forEach((id, i) => { // heroes stand in front, so their swings cover the foe
        const mid = xs[i] + 8 * sp, other = xs[1 - i], d = boss ? (xs[9] + 8 * bs - mid) / sp - 20 : other === undefined ? 40 : Math.abs(other - xs[i]) / sp - 16; R("#2a120c", xs[i] + sp, gy + 1, 14 * sp, 2);
        if (drawHero(c, id, mid, gy + 3, sp, t, { act: acts[i], hp: life.current?.[i] ?? 1, d, flip: !boss && i === 1, seed: i + 1, mine: i === seat }) && boss) hitAt[9] = t + .06; });
      if (boss) for (let i = pops.length; i--;) {
        const p = pops[i], k = (t - p.t) / 1.1; if (k > 1) { pops.splice(i, 1); continue; } if (k < 0) continue;
        const str = String(p.n), z = p.big ? 3 : 2, x0 = xs[9] + 8 * bs - 18 * bs - str.length * 4 * z / 2, y0 = Math.max(33, gy - 18 - (still ? 0 : Math.round(12 * Math.min(1, k * 3)))), cells: number[][] = [];
        [...str].forEach((ch, n) => ROWS[ch].forEach((r, j) => [...r].forEach((b, m) => { if (b === "1") cells.push([x0 + (n * 4 + m) * z, y0 + j * z]); })));
        cells.forEach(([x, y]) => R("#2a120c", x - 2, y - 2, z + 4, z + 4)); cells.forEach(([x, y]) => R(p.big ? "#ffd166" : "#fff", x, y, z, z));
      }
      for (let i = shots.length; i--;) {
        const s = shots[i], k = (t - s.t) / (s.from === 9 ? .34 : .5); if (k > 1) { hitAt[s.to] = t + .25; shots.splice(i, 1); continue; }
        const a = (xs[s.from] ?? 0) + (s.from ? 0 : 14 * sp), b = xs[s.to] ?? W, x = a + (b - a) * k, yy = y + 8 * sp;
        R("#2a120c", x - 5, yy - 3, 10, 6); R(s.from === 9 ? "#ff6a4a" : s.from ? "#7fa2ff" : "#ffd166", x - 3, yy - 2, 6, 4); R("#fff", x - 1, yy - 1, 2, 2);
      }
    };
    const loop = (ms: number) => { if (ms - last > 45) { last = ms; paint(ms / 1000); } id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id);
  }, [px, sprite, ground, who, boss, theme, spread, seat]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
