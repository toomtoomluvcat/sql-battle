"use client";
import { useEffect, useRef, useState } from "react";
import { ART, ICON, draw, wide } from "@/lib/sprites";
import { useApp } from "@/store";
import type { Mode } from "@/lib/types";
import { randomTip } from "@/lib/tips";
export function Sprite({ id, className = "" }: { id: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), art = ART[id] ?? ICON[id] ?? ART.hero, w = wide(art[0]).length;
  useEffect(() => { const c = ref.current!.getContext("2d")!; c.clearRect(0, 0, w, art.length); draw(c, art, 0, 0, 1); }, [art, w]);
  return <canvas ref={ref} width={w} height={art.length} className={"sprite " + className} aria-hidden="true" />;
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
