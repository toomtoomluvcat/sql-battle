"use client";
import type { KeyboardEvent, ReactNode } from "react";
import { useApp } from "@/store";
import { LOOKS } from "@/lib/skins";
import { HEROES, baseOf } from "@/lib/sprites";
import { Idle, Sprite } from "./Bits";
/** Enter on the current choice moves on, so a player can go through setup with the keyboard alone. */
const enter = (next?: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" && next) { e.preventDefault(); next(); } };
export function Heroes({ value, pick, locked }: { value: string; pick: (id: string) => void; locked: boolean }) {
  return <div className={"heroes" + (locked ? " locked" : "")} role="radiogroup" aria-label="Character">{HEROES.map(([id, n]) => <button key={id} role="radio" aria-checked={value === id} aria-label={n} disabled={locked} onClick={() => pick(id)}><Sprite id={id} /><span>{n}</span></button>)}</div>;
}
/** The other look of a character. It changes the drawing and nothing else. */
export function Looks({ value, pick, locked }: { value: string; pick: (id: string) => void; locked: boolean }) {
  const skins = useApp(s => s.game.skins), base = baseOf(value), mine = [base, ...skins.filter(x => x !== base && baseOf(x) === base && LOOKS[x])]; if (mine.length < 2) return null;
  return <div className={"heroes looks" + (locked ? " locked" : "")} role="radiogroup" aria-label="Skin">{mine.map(id => <button key={id} role="radio" aria-checked={value === id} disabled={locked} onClick={() => pick(id)}><Idle id={id} /><span>{LOOKS[id].label}</span></button>)}</div>;
}
export function Tiers({ label, value, pick, next, locked = false, list }: { locked?: boolean; label: string; value: string; pick: (id: string) => void; next?: () => void; list: { id: string; art: string; name: string; text: ReactNode }[] }) {
  return <div className={"tiers" + (locked ? " locked" : "")} role="radiogroup" aria-label={label} onKeyDown={enter(next)}>{list.map(x => <button key={x.id} className="tier" role="radio" aria-checked={value === x.id} disabled={locked} onClick={() => pick(x.id)}><Sprite id={x.art} /><span><b>{x.name}</b>{x.text}</span></button>)}</div>;
}
export function Classes({ value, pick, locked }: { value: string; pick: (id: string) => void; locked: boolean }) {
  const classes = useApp(s => s.game.classes);
  return <Tiers label="Class" value={value} pick={pick} locked={locked} list={classes.map(c => ({ id: c.id, art: c.id, name: c.name, text: c.attack ? <><span className="stats">{([["HP", c.hp], ["Attack", `${c.attack}%`], ["Dodge", `${c.dodge}%`], ["Luck", c.luck], ["Magic", `${c.magic}%`]] as const).map(([k, v]) => <i key={k}>{k} <b>{v}</b></i>)}</span>{c.text}</> : `${c.hp} HP. ${c.desc}` }))} />;
}
