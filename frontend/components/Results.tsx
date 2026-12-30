"use client";
import { useEffect, type CSSProperties } from "react";
import { THEMES } from "@/lib/themes";
import { U, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { Idle, Sprite } from "./Bits";
import { best } from "@/lib/best";
import { Scene } from "./Scene";
function Again({ label }: { label: string }) {
  const m = useApp(s => s.game.match)!, host = m.host === m.seat;
  return <button className="btn" id="again" data-first disabled={!host} onClick={() => send("again")}>{host ? label : `Waiting for ${m.players[m.host]?.name ?? "the host"}`}</button>;
}
export function RaidResults() {
  const go = useGo(), m = useApp(s => s.game.match)!, bosses = useApp(s => s.game.bosses), wild = useApp(s => s.game.wild), b = m.raid.boss ?? bosses[m.raid.room], past = m.raid.past ?? [], n = past.length, record = best(m.level), all = [...wild, ...bosses];
  useEffect(() => { document.querySelector<HTMLElement>("[data-first]")?.focus(); }, []);
  return <main className="page" style={{ "--field": THEMES[m.raid.won ? "castle" : b.place].field } as CSSProperties}><div className="wrap"><h2>{m.raid.endless ? (n ? `${n} ${n === 1 ? "boss" : "bosses"} beaten` : "The party has fallen") : m.raid.won ? "The goblin king has fallen" : "The party has fallen"}</h2>
    <p className="lead">{m.raid.endless ? `${b.name} ended the run with ${m.raid.bossHp} HP left. ${n && n >= record ? "That is your best run on this level." : record ? `Your best on this level is ${record}.` : "The next one will go better."}` : m.raid.won ? "Five bosses are down and Oakvale can sleep tonight." : `${b.name} held room ${m.raid.room + 1} with ${m.raid.bossHp} HP left.`}</p>
    {m.raid.endless ? <ol className="rooms large">{past.map((x, i) => <li key={i} className="won" title={all.find(y => y.id === x)?.name}><Sprite id={x} /></li>)}<li className="now" title={b.name}><Sprite id={b.id} /></li></ol> : <ol className="rooms large">{bosses.map((x, i) => <li key={x.id} className={i < m.raid.room || m.raid.won ? "won" : i === m.raid.room ? "now" : ""}><Sprite id={x.id} /></li>)}</ol>}
    <div className="box scroll gap"><table><thead><tr><th>Hero</th><th className="num">Damage</th><th className="num">Clears</th><th className="num">Healed</th><th className="num">Misses</th></tr></thead><tbody>{m.players.map((p, i) => <tr key={i}><td>{p.name}, {p.class}</td><td className="num">{p.damage}</td><td className="num">{p.clears}</td><td className="num">{p.healed}</td><td className="num">{p.misses}</td></tr>)}</tbody></table></div>
    <div className="row gap"><Again label={m.raid.won ? "Raid again" : "Try again"} /><button className="btn alt" onClick={() => go(U.set({ modal: "leave" }))}>Main menu</button></div></div><Scene className="foot" theme={m.raid.won ? "castle" : b.place} /></main>;
}
export function Results() {
  const go = useGo(), m = useApp(s => s.game.match)!, { quests, answers } = useApp(s => s.game), order = [m.seat, 1 - m.seat].filter(s => m.players[s]), foe = m.players[1 - m.seat] as (typeof m.players)[number] | undefined, won = m.winner === m.seat;
  useEffect(() => { document.querySelector<HTMLElement>("[data-first]")?.focus(); }, []);
  return <main className="page"><div className="wrap"><h2>{!foe ? (won ? "All five quests cleared" : "The run is over") : m.winner < 0 ? "Dead heat" : won ? "You win the battle" : `${foe.name} wins the battle`}</h2>
    <p className="lead">{m.reason === "forfeit" ? `${won && foe ? foe.name : "You"} left the field.` : m.reason === "time" ? "Time ran out." : "Every quest is cleared."}</p>
    <div className="final">{order.map(s => { const p = m.players[s]; return <div key={s} className={"box" + (m.winner === s ? " win" : "")}><Idle id={p.avatar} seed={s} /><div>{p.name}<strong>{p.score}</strong>{p.got.filter(Boolean).length} of 5 cleared, {p.misses} {p.misses === 1 ? "miss" : "misses"}</div></div>; })}</div>
    <div className="row"><Again label={foe ? "Rematch" : "Run it again"} /><button className="btn alt" onClick={() => go(U.set({ modal: "leave" }))}>Main menu</button></div>
    <div className="box scroll gap"><table><thead><tr><th>Quest</th>{order.map(s => <th key={s} className="num">{m.players[s].name}</th>)}</tr></thead><tbody>{quests.map((q, i) => <tr key={q.slug}><td>{q.title}</td>{order.map(s => <td key={s} className="num">{m.players[s].got[i] ? "+" + m.players[s].got[i] : 0}{m.first[i] === s && " first"}</td>)}</tr>)}<tr><td>Misses</td>{order.map(s => <td key={s} className="num">{-m.players[s].lost || 0}</td>)}</tr></tbody></table></div>
    {answers.length > 0 && <><h3 className="gap">Sample answers</h3>{quests.map((q, i) => <div className="box answer" key={q.slug}><b>{q.title}</b><pre>{answers[i]}</pre></div>)}</>}</div><Scene className="foot" /></main>;
}
