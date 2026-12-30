"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { U, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { SFX } from "@/lib/fx";
import { RULES } from "@/lib/tips";
import { Sprite } from "./Bits";
import { Board } from "./Board";
type Opt = [string, (() => void | boolean)?];
function Modal({ title, children, opts }: { title: string; children?: ReactNode; opts: Opt[] }) {
  const go = useGo(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    (ref.current!.querySelector<HTMLElement>("input") ?? ref.current!.querySelector<HTMLElement>(".menu button"))?.focus(); SFX.open();
    return () => { if (back?.isConnected) back.focus(); };
  }, []);
  return <div className="veil" data-modal ref={ref}><div className="box modal" role="dialog" aria-modal="true" aria-label={title}>
    <header><h3>{title}</h3></header>
    <div className="body">{children}<div className="menu">{opts.map(([t, f]) => <button key={t} onClick={() => { if (f?.() !== false) go(U.set({ modal: null })); }}>{t}</button>)}</div></div>
  </div></div>;
}
function Rules({ of }: { of: { lines: string[] } }) { return <ul>{of.lines.map(l => <li key={l}>{l}</li>)}</ul>; }
function Join() {
  const go = useGo(), code = useApp(s => s.ui.code), [err, setErr] = useState("");
  const next = () => { if (code.trim().length !== 4) { setErr("Enter all 4 characters of the code."); return false; } go(U.set({ modal: null, screen: "setup", flow: "join", step: "name" })); };
  return <Modal title="Join a friend" opts={[["Next", next], ["Cancel"]]}>
    <form onSubmit={e => { e.preventDefault(); next(); }}><label htmlFor="code">Room code</label><input id="code" className="codein" maxLength={4} autoComplete="off" value={code} onChange={e => go(U.set({ code: e.target.value.toUpperCase() }))} /><button hidden type="submit" /></form><p role="alert">{err}</p></Modal>;
}
function Merchant() {
  const items = useApp(s => s.game.items), gold = useApp(s => s.game.match?.me.gold ?? 0);
  return <Modal title="The merchant's wares" opts={[["Back to the fight"]]}><p>You have {gold} gold. Buy from the belt under the editor. An item works the moment you buy it.</p>
    <div className="wares">{items.map(i => <div key={i.id}><Sprite id={i.id} /><p><b>{i.name}</b>, {i.cost} gold<br />{i.desc}</p></div>)}</div></Modal>;
}
export function Modals() {
  const kind = useApp(s => s.ui.modal), level = useApp(s => s.game.match?.level ?? s.ui.level), sound = useApp(s => s.ui.sound), go = useGo(), mode = useApp(s => s.game.match?.mode ?? s.ui.mode), bossy = mode !== "duel", tale = mode === "story", rules = RULES[mode], swap = (modal: "rules" | "merchant" | "forfeit") => () => { go(U.set({ modal })); return false; };
  switch (kind) {
    case "rules": return <Modal key="r" title={rules.title} opts={[["Got it"]]}><Rules of={rules} /></Modal>;
    case "board": return <Modal key="b" title="Endless top 10" opts={[["Close"]]}><Board start={level} /></Modal>;
    case "join": return <Join key="j" />;
    case "merchant": return <Merchant key="m" />;
    case "pause": return <Modal key="p" title={tale ? "Story menu" : "Battle menu"} opts={[[tale ? "Back to the story" : "Keep fighting"], [rules.title, swap("rules")], ...(bossy ? [] : [["What the items do", swap("merchant")] as Opt]), [`Sound: ${sound ? "on" : "off"}`, () => { go(U.set({ sound: !sound })); return false; }], [tale ? "Leave the story" : bossy ? "Leave the fight" : "Forfeit match", swap("forfeit")]]}><p>{tale ? "Nothing happens without you, except for votes that your friends finish." : "The clock keeps running while this is open."}</p></Modal>;
    case "forfeit": return <Modal key="f" title={tale ? "Leave the story?" : bossy ? "Leave the fight?" : "Forfeit this match?"} opts={[[tale ? "Stay" : "Keep fighting"], [bossy ? "Leave" : "Forfeit", () => { send(bossy ? "leave" : "forfeit"); }]]}><p>{bossy ? (tale ? "Your friends go on without you. Alone, the run ends here." : "Your friends fight on without you.") : "Your rival wins right away."}</p></Modal>;
    case "leave": return <Modal key="l" title="Leave this room?" opts={[["Stay"], ["Leave room", () => { send("leave"); }]]} />;
    default: return null;
  }
}
