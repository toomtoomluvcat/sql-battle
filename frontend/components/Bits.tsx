"use client";
import { useEffect, useRef, useState } from "react";
import { ART, ICON, draw, wide } from "@/lib/sprites";
import { bossArt } from "@/lib/bosses";
import { idleAt } from "@/lib/idle";
import { PAL } from "@/lib/sprites";
import { drawHero } from "@/lib/moves";
import { calm } from "@/lib/fx";
import { useApp } from "@/store";
import type { Mode } from "@/lib/types";
import { randomTip } from "@/lib/tips";
export function Sprite({ id, className = "" }: { id: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), art = ART[id] ?? bossArt(id) ?? ICON[id] ?? ART.hero, w = wide(art[0]).length;
  useEffect(() => { const c = ref.current!.getContext("2d")!; c.clearRect(0, 0, w, art.length); draw(c, art, 0, 0, 1); }, [art, w]);
  return <canvas ref={ref} width={w} height={art.length} className={"sprite " + className} aria-hidden="true" />;
}
/** A character that breathes, blinks and shifts its weight. */
export function Idle({ id, seed = 0, className = "" }: { id: string; seed?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), size = bossArt(id) ? 24 : 20;
  useEffect(() => {
    const c = ref.current!.getContext("2d")!; let last: string[] | null = null;
    const paint = () => { const { art } = idleAt(id, performance.now() / 1000, seed, calm()); if (art === last) return; last = art; c.clearRect(0, 0, size, size); art.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") { c.fillStyle = PAL[ch]; c.fillRect(x, y + size - art.length, 1, 1); } })); };
    paint(); const t = setInterval(paint, 60); return () => clearInterval(t);
  }, [id, seed, size]);
  return <canvas ref={ref} width={size} height={size} className={"sprite " + className} aria-hidden="true" />;
}
/** A hero in the waiting room: it waves when it walks in, and gets bored like in a fight. */
export function Hero({ id, seed = 0 }: { id: string; seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!, hi = { m: "wave" as const, t: performance.now() / 1000 };
    const paint = () => { c.clearRect(0, 0, 40, 36); drawHero(c, id, 20, 36, 1, performance.now() / 1000, { seed, act: hi }); };
    paint(); const t = setInterval(paint, 50); return () => clearInterval(t);
  }, [id, seed]);
  return <span className="hero"><canvas ref={ref} width={40} height={36} aria-hidden="true" /></span>;
}
/** Server time, refreshed four times a second. */
export function useNow() {
  const off = useApp(s => s.game.offset), [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 250); return () => clearInterval(t); }, []);
  return Date.now() + off;
}
export const left = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 1000));
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const useMe = () => useApp(s => s.game.match ? s.game.match.players[s.game.match.seat] : undefined);
/** A random tip that changes every few seconds. */
export function Tip({ mode, extra }: { mode: Mode; extra?: string[] }) {
  const [tip, set] = useState(""), more = useRef(extra);
  useEffect(() => { const next = () => set(randomTip(mode, more.current)), t = setInterval(next, 3600); next(); return () => clearInterval(t); }, [mode]);
  return <p className="tip1" key={tip}>{tip}</p>;
}
