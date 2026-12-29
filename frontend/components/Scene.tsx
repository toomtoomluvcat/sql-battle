"use client";
import { useEffect, useRef } from "react";
import { ART, draw, type Ctx } from "@/lib/sprites";
import { calm, hitAt, shots } from "@/lib/fx";
import { THEMES } from "@/lib/themes";
type Rect = (f: string, x: number, y: number, w: number, h: number) => void;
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
export function Scene({ px = 4, sprite = 2, ground = 22, fighters = [], boss, theme = "castle", className = "" }: { theme?: string; boss?: string; px?: number; sprite?: number; ground?: number; fighters?: string[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), who = fighters.join();
  useEffect(() => {
    const cv = ref.current!; let id = 0, last = 0;
    const paint = (t: number) => {
      const W = Math.ceil(cv.clientWidth / px), H = Math.ceil(cv.clientHeight / px); if (!W || !H) return;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const c = cv.getContext("2d") as Ctx, R = (f: string, x: number, y: number, w: number, h: number) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
      const sp = W < 170 ? 1 : sprite, gy = H - ground;
      paintPlace(c, R, W, H, ground, theme, t); const cx = W / 2;
      const f = who ? who.split(",") : []; if (!f.length) return;
      const off = Math.min(W * .3, 120), bob = calm() ? 0 : (t * 3 | 0) % 2, y = gy - 16 * sp + 3, bs = sp + 1;
      const xs: Record<number, number> = {}; f.forEach((_, i) => { xs[i] = Math.round(boss ? W * .32 + i * 17 * sp * (W < 170 ? .95 : 1.05) - 8 * sp : cx + (i ? off : -off) - 8 * sp); }); if (boss) xs[9] = Math.round(W * .8 - 8 * bs);
      f.forEach((id, i) => { R("#2a120c", xs[i] + sp, gy + 1, 14 * sp, 2); draw(c, ART[id] ?? ART.hero, xs[i], y - (i % 2 ? 1 - bob : bob), sp, (hitAt[i] ?? 0) > t); });
      if (boss) { R("#2a120c", xs[9] + bs, gy + 1, 14 * bs, 2); draw(c, ART[boss], xs[9], gy - 16 * bs + 3 - bob, bs, (hitAt[9] ?? 0) > t); }
      for (let i = shots.length; i--;) {
        const s = shots[i], k = (t - s.t) / .5; if (k > 1) { hitAt[s.to] = t + .25; shots.splice(i, 1); continue; }
        const a = (xs[s.from] ?? 0) + (s.from ? 0 : 14 * sp), b = xs[s.to] ?? W, x = a + (b - a) * k, yy = y + 8 * sp;
        R("#2a120c", x - 5, yy - 3, 10, 6); R(s.from === 9 ? "#ff6a4a" : s.from ? "#7fa2ff" : "#ffd166", x - 3, yy - 2, 6, 4); R("#fff", x - 1, yy - 1, 2, 2);
      }
    };
    const loop = (ms: number) => { if (ms - last > 45) { last = ms; paint(ms / 1000); } id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id);
  }, [px, sprite, ground, who, boss, theme]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
