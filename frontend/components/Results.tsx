"use client";
import { useEffect, type CSSProperties } from "react";
import { THEMES } from "@/lib/themes";
import { U, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { Idle, Sprite } from "./Bits";
import { best } from "@/lib/best";
import { Cards } from "./Cards";
import { Scene } from "./Scene";
function Again({ label }: { label: string }) {
  const m = useApp(s => s.game.match)!, host = m.host === m.seat;
  return <button className="btn" id="again" data-first disabled={!host} onClick={() => send("again")}>{host ? label : `Waiting for ${m.players[m.host]?.name ?? "the host"}`}</button>;
}
export function EndlessResults() {
  const go = useGo(), m = useApp(s => s.game.match)!, bosses = useApp(s => s.game.bosses), b = m.raid.boss, past = m.raid.past ?? [], n = past.length, record = best(m.level), place = useApp(s => (s.game.board[m.level] ?? []).findIndex(r => r.id === s.game.mine) + 1);
  useEffect(() => { document.querySelector<HTMLElement>("[data-first]")?.focus(); }, []);
  const theme = b?.place ?? "cave";
  return <main className="page" style={{ "--field": THEMES[theme].field } as CSSProperties}><div className="wrap"><h2>{n ? `${n} ${n === 1 ? "boss" : "bosses"} beaten` : b ? "The party has fallen" : "The run is over"}</h2>
    <p className="lead">{b ? `${b.name} ended the run with ${m.raid.bossHp} HP left. ` : "You left before the first boss. "}{n && n >= record ? "That is your best run on this level." : record ? `Your best on this level is ${record}.` : "The next one will go better."}{place > 0 && ` It is number ${place} on the score board.`}</p>
    <ol className="rooms large">{past.map((x, i) => <li key={i} className="won" title={bosses.find(y => y.id === x)?.name}><Sprite id={x} /></li>)}{b && <li className="now" title={b.name}><Sprite id={b.id} /></li>}</ol>
    <div className="row gap"><Again label="Try again" /><button className="btn alt" onClick={() => go(U.set({ modal: "leave" }))}>Main menu</button></div>
    <div className="box scroll gap"><table><thead><tr><th>Hero</th><th>Cards</th><th className="num">Damage</th><th className="num">Clears</th><th className="num">Healed</th><th className="num">Misses</th></tr></thead><tbody>{m.players.map((p, i) => <tr key={i}><td>{p.name}, {p.class}</td><td><Cards hand={p} /></td><td className="num">{p.damage}</td><td className="num">{p.clears}</td><td className="num">{p.healed}</td><td className="num">{p.misses}</td></tr>)}</tbody></table></div></div><Scene className="foot" theme={theme} /></main>;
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
