"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { picture, AH, AW } from "@/lib/cardart";
import { SFX } from "@/lib/fx";
import { send } from "@/lib/socket";
import type { Card, Hand } from "@/lib/types";
import { U, useApp, useGo } from "@/store";
import { Hero, Sprite, left, useNow } from "./Bits";
const TONE: Record<string, [string, string]> = { "[": ["]", "hit"], "(": [")", "heal"], "<": [">", "def"], "~": ["~", "fate"] };
/** The text of a card. Brackets colour a part of it, {name} is a number of the card, and a * after it means that magic makes it bigger. */
export function CardText({ card, magic = 100 }: { card: Card; magic?: number }) {
  const out: ReactNode[] = []; let open = "", part: ReactNode[] = [], word = "";
  const flush = () => { if (word) part.push(word); word = ""; }, close = (tone = "") => { flush(); if (part.length) out.push(tone ? <em key={out.length} className={tone}>{part}</em> : <span key={out.length}>{part}</span>); part = []; };
  for (let i = 0; i < card.text.length; i++) {
    const ch = card.text[i];
    if (open && ch === TONE[open][0]) { close(TONE[open][1]); open = ""; } else if (!open && TONE[ch]) { close(); open = ch; }
    else if (ch === "{") { const j = card.text.indexOf("}", i), v = card.e[card.text.slice(i + 1, j)]; i = j; if (card.text[i + 1] === "*") { i++; flush(); part.push(<span key={i} className="mag">{Math.max(1, Math.round(v * magic / 100))}</span>); } else word += v; }
    else word += ch;
  }
  close(); return <>{out}</>;
}
function Art({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { ref.current!.getContext("2d")!.drawImage(picture(id), 0, 0); }, [id]);
  return <canvas ref={ref} className="pic" width={AW} height={AH} aria-hidden="true" />;
}
/** The cards of a hero as small pictures. */
export function Cards({ hand, tip }: { hand: Hand; tip?: (id: string) => void }) {
  const deck = useApp(s => s.game.deck), mine = deck.cards.filter(c => hand.cards?.[c.id]); if (!mine.length) return null;
  return <ul className="hand" aria-label="Cards">{mine.map(c => { const n = hand.cards![c.id], used = hand.spent?.includes(c.id), name = `${c.name}${n > 1 ? `, ${n} copies` : ""}${used ? ", used up" : ""}`, body = <><Art id={c.art} />{n > 1 && <i>{n}</i>}</>;
    return <li key={c.id} className={`${c.r}${used ? " used" : ""}`} title={name}>{tip ? <button aria-label={name} onMouseEnter={() => tip(c.id)} onMouseLeave={() => tip("")} onFocus={() => tip(c.id)} onBlur={() => tip("")} onClick={() => tip(c.id)}>{body}</button> : <span role="img" aria-label={name}>{body}</span>}</li>; })}</ul>;
}
/** One card out of three, before every boss room. */
export function Draft() {
  const go = useGo(), now = useNow(), m = useApp(s => s.game.match)!, { deck, classes, bosses } = useApp(s => s.game), me = m.players[m.seat], offer = m.me.offer ?? [], taken = me.picked ?? "", friends = m.players.map((p, i) => ({ ...p, i })).filter(p => p.maxHp > 0 && p.i !== m.seat), [tip, setTip] = useState("");
  const key = offer.join(), opened = useRef(0); useEffect(() => { opened.current = performance.now(); }, [key]); useEffect(() => { if (!taken) document.querySelector<HTMLElement>(".draft .card")?.focus({ preventScroll: true }); }, [key, taken]);
  const base = classes.find(c => c.id === me.class), past = m.raid.past ?? [], beaten = bosses.find(b => b.id === past.at(-1))?.name, card = (id: string) => deck.cards.find(c => c.id === id), ahead = m.me.ahead ?? [], choose = me.cards?.compass && taken !== "compass" ? 2 : 0, dice = me.cards?.dice ?? 0, shown = card(tip);
  // The cards can appear while you are still typing a query, so the first moment does not count.
  const pick = (i: number) => { if (!taken && performance.now() - opened.current > 800 && send("card", { q: i })) SFX.good(); };
  const stats: [string, number, number | undefined, string][] = [["HP", me.hp, undefined, `/${me.maxHp}`], ["Attack", me.attack ?? 0, base?.attack, "%"], ["Dodge", me.dodge ?? 0, base?.dodge, "%"], ["Luck", me.luck ?? 0, base?.luck, ""], ["Magic", me.magic ?? 0, base?.magic, "%"]];
  return <main className="draft"><header><div><h2>{beaten ? `${beaten} is beaten` : "Choose your first card"}</h2><p>{taken ? friends.some(p => !p.picked && p.online) ? "Waiting for your friends" : "The door opens" : `${beaten ? `Everyone rests. Choose a card for boss ${m.raid.room + 1}. ` : "You keep it for the whole run. "}${left(m.raid.draftUntil, now)} seconds left`}</p></div>
      <div className="row">{dice > 0 && <button className="btn" id="redraw" disabled={!!taken} onClick={() => { send("redraw"); SFX.open(); }}>Use Dice of the Fae{dice > 1 ? ` (${dice})` : ""}</button>}<button className="btn alt" onClick={() => go(U.set({ modal: "pause" }))}>Menu</button></div></header>
    <div className={"deal" + (taken ? " took" : "")} key={key} style={{ "--n": Math.max(3, offer.length) } as CSSProperties}>{offer.map((id, i) => { const c = card(id); if (!c) return null; const have = me.cards?.[id] ?? 0, mine = taken === id;
      return <button key={id} className={`card ${c.r}${mine ? " mine" : ""}`} disabled={!!taken} onClick={() => pick(i)}><Art id={c.art} /><span className="gem">{deck.rarity.find(r => r.id === c.r)?.name}</span><span className="sheet"><strong>{c.name}</strong><span className="does"><span><CardText card={c} magic={me.magic} /></span></span><small><span>{c.of ? `${base?.name} only` : c.party ? "With friends" : "Everyone"}</span><span>{c.once ? "Used once" : c.max === 1 ? "One copy" : `Up to ${c.max}`}</span></small></span><span className="own">{mine ? "Yours" : have ? `You have ${have}` : "New"}</span></button>; })}</div>
    <footer><div className="myself"><Hero id={me.avatar} seed={m.seat} /><div><ul className="nums">{stats.map(([k, v, b, u]) => <li key={k} className={b === undefined || v === b ? "" : v > b ? "up" : "down"}>{k} <b>{v}{u}</b></li>)}</ul><Cards hand={me} tip={setTip} />{shown && <p className="tip"><b>{shown.name}:</b> <CardText card={shown} magic={me.magic} /></p>}</div></div>
      {ahead.length > 0 && <div className="ahead" role={choose ? "group" : undefined} aria-label={choose ? "Choose the next boss" : "The next bosses"}>{ahead.map((b, i) => { const body = <><Sprite id={b.id} /><b>{b.name}</b><small>{b.about ? b.about.join(", ") || "All kinds of quests" : (m.me.choice ?? 0) === i ? "Comes next" : "Fight this instead"}</small></>; return i < choose ? <button key={b.id} aria-pressed={(m.me.choice ?? 0) === i} disabled={!!taken} onClick={() => send("choose", { q: i })}>{body}</button> : <div key={b.id}>{body}</div>; })}</div>}
      {friends.length > 0 && <ul className="others" aria-label="Your friends">{friends.map(p => <li key={p.i}><Sprite id={p.avatar} /><span><b>{p.name}</b><small>{p.picked ? card(p.picked)?.name : p.online ? "is choosing" : "is offline"}</small></span></li>)}</ul>}</footer></main>;
}
