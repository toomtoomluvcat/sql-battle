"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { U, store, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { SFX, entrance, feel, signal } from "@/lib/fx";
import { busy, idleTaunt, taunt } from "@/lib/taunts";
import { MOODS, bossArt } from "@/lib/bosses";
import type { Boss, Quest, Table } from "@/lib/types";
import { THEMES, placeOf } from "@/lib/themes";
import { logLine } from "@/lib/battleLog";
import { bossTip } from "@/lib/tips";
import { boonText } from "@/lib/boons";
import { spriteOf } from "@/lib/looks";
import { Idle, Sprite, Tip, clock, left, useNow } from "./Bits";
import { Editor } from "./Editor";
import { useSplits } from "./splits";
import { Scene } from "./Scene";
export function Grid({ t, max }: { t: Table; max?: number }) {
  const rows = max ? t.rows.slice(0, max) : t.rows;
  return <div className="scroll"><table><thead><tr>{t.cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={v === null ? "null" : ""}>{v === null ? "NULL" : String(v)}</td>)}</tr>)}</tbody></table>{t.more && <p>Only the first 200 rows are shown.</p>}</div>;
}
/** Names in `backticks` are table or column names. */
const marked = (s: string) => s.split("`").map((t, i) => i % 2 ? <code key={i}>{t}</code> : t);
/** The quest text, in reading order: the story, what the data means, then the question. */
export const Brief = ({ quest }: { quest: Quest }) => <div className="brief"><p>{quest.story}</p>{quest.about && <p>{marked(quest.about)}</p>}<p className="ask">{quest.task}</p></div>;
export const Why = ({ quest }: { quest: Quest }) => quest.example ? <p className="why"><b>Explanation:</b> {marked(quest.example)}</p> : null;
export function Tables({ quest }: { quest: Quest }) {
  return <><h4>Tables</h4>{quest.order.map(t => <div className="tbl" key={t}><b>{t}</b><p>{quest.tables[t].cols.map(([c, ty], i) => <span key={c}>{i > 0 && ", "}{c} <i>{ty}</i></span>)}</p></div>)}</>;
}
export function Rows({ quest }: { quest: Quest }) {
  return <>{quest.order.map(t => <div className="tbl" key={t}><b>{t}</b><Grid t={{ cols: quest.tables[t].cols.map(c => c[0]), rows: quest.tables[t].rows }} /></div>)}</>;
}
/** An HP bar with a frame, and a pale trail that shows what the last hit took. */
function HpBar({ label, v, max, children }: { label: string; v: number; max: number; children: ReactNode }) {
  const w = `${max ? Math.min(100, v / max * 100) : 0}%`;
  return <span className={"hp" + (v > 0 && v < max * .3 ? " low" : "")} role="meter" aria-label={label} aria-valuenow={v} aria-valuemax={max || 1}><i className="lag" style={{ width: w }} /><i className="fill" style={{ width: w }} /><em>{children}</em></span>;
}
/** The boss makes its entrance: its name on a slanted banner that crops the boss, over the whole screen, for two seconds. */
function Intro({ boss }: { boss: Boss }) {
  const words = boss.name.split(" "); // the longest word decides how big the name can be
  return <div className="intro" role="status" style={{ "--card": THEMES[boss.place].field, "--n": Math.max(...words.map(w => w.length)), "--tall": words.length > 2 ? "10.5vh" : "14vh", "--g": bossArt(boss.id) ? 24 : 20 } as CSSProperties}><div className="slash"><strong>{boss.name}</strong><Idle id={boss.id} /></div></div>;
}
/** The boss in front of the party: a random one, or the Demon King. */
function useBoss() { return useApp(s => s.game.match!.mode === "story" ? s.game.tale?.boss : s.game.match!.raid.boss); }
function BossHud() {
  const m = useApp(s => s.game.match)!, b = useBoss(), id = b?.id ?? "", me = m.players[m.seat], weak = me.hp > 0 && me.hp < me.maxHp * .3, losing = m.raid.bossHp > 0 && m.raid.bossHp < m.raid.bossMax * .3, floor = m.raid.room, live = m.phase === "battle";
  const key = `${id}${floor}`, [card, setCard] = useState("");
  useEffect(() => { // the card with the name, which any key or click closes. The boss drops in after it.
    if (!live || !id) return; let shut = false; const open = performance.now(), close = () => { if (shut || performance.now() - open < 350) return; shut = true; entrance.t = performance.now() / 1000; setCard(""); };
    entrance.t = performance.now() / 1000 + 9; setCard(key); SFX.boss(); const t = setTimeout(close, 1900); addEventListener("keydown", close); addEventListener("pointerdown", close);
    return () => { clearTimeout(t); removeEventListener("keydown", close); removeEventListener("pointerdown", close); entrance.t = -9; };
  }, [key, id, live]);
  useEffect(() => { // a greeting, and after that only when something happens or everyone is slow
    if (!live) return; const own = MOODS[id] ?? ["dots"]; busy(); feel(own[0], 2.6);
    const t = setInterval(() => idleTaunt(own), 1000); return () => clearInterval(t);
  }, [id, floor, live]);
  useEffect(() => { if (weak) taunt("lowhero", .9); }, [weak]);
  useEffect(() => { if (losing) taunt("lowboss", .9); }, [losing]);
  if (!b) return null;
  return <div className="hud raid"><Scene px={2} ground={8} theme={b.place} boss={b.id} fighters={m.players.map(p => p.avatar)} hp={m.players.map(p => p.maxHp ? p.hp / p.maxHp : 0)} seat={m.seat} className="arena" />
    <div className="in"><ul className="party">{m.players.map((p, i) => <li key={i} className={p.hp > 0 ? "" : "out"}><HpBar label={`${p.name} HP`} v={p.hp} max={p.maxHp}><b>{p.name}</b> {p.gone ? "Left" : p.hp > 0 ? `${p.hp}/${p.maxHp}${p.armor ? ` +${p.armor}` : ""}` : "Fallen"}</HpBar></li>)}</ul>
      <div className="bossbar"><span className="face"><Sprite id={b.id} /></span><b>{b.name}</b><HpBar label="Boss HP" v={m.raid.bossHp} max={m.raid.bossMax}>{m.raid.bossHp}/{m.raid.bossMax}</HpBar></div></div>
    {card === key && live && <Intro boss={b} />}</div>;
}
function Logs() {
  const g = useApp(s => s.game), start = g.match!.startAt, l = g.log.map(e => ({ at: e.at, line: logLine(e, g) })).filter(x => x.line).reverse();
  if (!l.length) return <div className="empty">Nothing has happened yet</div>;
  return <ol className="logs" aria-label="Battle log, newest first">{l.map((x, i) => <li key={l.length - i} className={x.line!.tone}><time>{clock(Math.max(0, Math.floor((x.at - start) / 1000)))}</time><span>{x.line!.text}</span></li>)}</ol>;
}
function Skill() {
  const m = useApp(s => s.game.match)!, classes = useApp(s => s.game.classes), me = m.players[m.seat], c = classes.find(x => x.id === me.class);
  return <div className="belt"><Sprite id={me.avatar || me.class} className="big" /><p className="tip"><b>{c?.name}: {c?.skill}</b> {c?.desc}{m.story?.buff.skill ? ` Your friends make this skill ${m.story.buff.skill}% stronger.` : ""}</p></div>;
}
function Buffs() {
  const tale = useApp(s => s.game.tale), helped = useApp(s => s.game.match!.story!.helped);
  return <ul className="buffs" aria-label="Buffs from your friends">{helped.filter(n => tale?.boons[n]?.fx.some(f => /^(power|skill|guard|slow|weaken)/.test(f))).map(n => <li key={n} title={`${tale?.boons[n]?.name}: ${boonText(tale, n)}`}><Sprite id={spriteOf(n)} /><span>{boonText(tale, n)}</span></li>)}</ul>;
}
function Rest({ now }: { now: number }) {
  const m = useApp(s => s.game.match)!, { boss: done, next } = m.raid; if (!done || !next) return null;
  return <div className="veil"><div className="box modal" role="status"><header><h3>{done.name} is defeated</h3></header><div className="body rest"><Idle id={next.id} /><div><p>The party rests and heals half.</p><h3>Boss {m.raid.room + 2}: {next.name}</h3><p>{next.intro}</p><Tip mode="endless" extra={[bossTip(next.name, m.raid.pace * next.every / done.every, next.hit)]} /><p><b>The door opens in {left(m.raid.restUntil, now)}</b></p></div></div></div></div>;
}
export function Hud({ now, theme }: { now: number; theme: string }) {
  const m = useApp(s => s.game.match)!, items = useApp(s => s.game.items);
  const order = [m.seat, 1 - m.seat].filter(s => m.players[s]);
  return <div className="hud"><Scene px={2} ground={8} fighters={m.players.map(p => p.avatar)} seat={m.seat} theme={theme} className="arena" />
    <div className={"in" + (m.seat ? " swap" : "")}>{order.map((s, i) => { const p = m.players[s], c = now < p.curseUntil && p.curse, fog = now < p.fogUntil; return <div key={i} className={"side p" + s}>
      <b>{i ? p.name : `${p.name} (you)`}</b><span className="score" key={p.score}>{p.score}</span><span className="pips" aria-label={`${p.got.filter(Boolean).length} of 5 cleared`}>{p.got.map((g, k) => <i key={k} className={g ? "on" : ""} />)}</span>
      <span className="state">{!p.online ? "Offline" : c ? `${items.find(x => x.id === c)?.name} ${left(p.curseUntil, now)}s` : fog ? `Fog of War ${left(p.fogUntil, now)}s` : p.shield ? "Shield up" : i ? `Quest ${p.q + 1}, ${p.lines} ${p.lines === 1 ? "line" : "lines"}` : "Fighting"}</span></div>; })}
      <div className="clock" role="timer">{clock(left(m.endAt, now))}</div></div></div>;
}
function Belt({ now }: { now: number }) {
  const items = useApp(s => s.game.items), m = useApp(s => s.game.match)!, foe = m.players[1 - m.seat] as (typeof m.players)[number] | undefined, [tip, setTip] = useState(""), go = useGo();
  const it = items.find(i => i.id === tip);
  return <div className="belt"><b className="gold">{m.me.gold}<small> gold</small></b><div className="slots">{items.filter(i => foe || i.kind === "boon").map(i => {
    const wait = Math.max(left(m.me.cool[i.id] ?? 0, now), left(m.me.nextUse, now)), curse = i.kind === "curse", safe = curse ? Math.max(left(foe?.graceUntil ?? 0, now), left(m.peaceUntil, now)) : 0, off = wait > 0 || safe > 0 || m.me.gold < i.cost;
    return <button key={i.id} className={"slot " + i.kind} aria-disabled={off} aria-label={`${i.name}, ${i.cost} gold. ${i.desc}`} onFocus={() => setTip(i.id)} onMouseEnter={() => setTip(i.id)} onClick={() => { send("use", { item: i.id }); }}><Sprite id={i.id} /><small>{wait || safe ? `${Math.max(wait, safe)}s` : i.cost}</small></button>; })}</div>
    <p className="tip">{it ? <><b>{it.name}</b> {it.desc}</> : <button className="link" onClick={() => go(U.set({ modal: "merchant" }))}>What do these do?</button>}</p></div>;
}
export function Battle() {
  const go = useGo(), now = useNow(), m = useApp(s => s.game.match)!, quests = useApp(s => s.game.quests), { runs, last } = useApp(s => s.game), bossy = m.mode !== "duel", tale = m.mode === "story", boss = useBoss(), tab = useApp(s => s.ui.q), q = bossy ? 0 : tab, questRound = useApp(s => s.game.questRound), [view, setView] = useState<"desc" | "data" | "runs" | "logs">("desc"), [out, setOut] = useState<"exp" | "res">("exp"), { cols, rows, lc, rt, split } = useSplits();
  useEffect(() => { if (bossy) { setView("desc"); setOut("exp"); } }, [bossy, questRound]);
  const me = m.players[m.seat], quest = quests[q]; if (!quest) return null;
  const curse = now < me.curseUntil ? me.curse : "", fog = now < me.fogUntil, frozen = curse === "frost", got = bossy ? 0 : me.got[q], fallen = bossy && me.hp <= 0, res = last[q], slot = `${questRound}:${q}`, place = bossy ? boss?.place ?? "cave" : placeOf(quest.npc), log = runs[q] ?? [];
  const elapsed = Math.max(0, Math.min(600, (now - m.startAt) / 1000)), worth = Math.round(quest.worth * (1 - .6 * elapsed / 600));
  const pick = (i: number) => { go(U.set({ q: (i + 5) % 5 })); setView("desc"); setOut(last[(i + 5) % 5] ? "res" : "exp"); };
  const run = () => { signal("flush"); signal("tidy"); setOut("res"); send("run", { q, sql: store.getState().ui.text[slot] ?? "" }); };
  const fogBox = <div className="empty fogged"><p>Fog covers this page.<br />It lifts in {left(me.fogUntil, now)} seconds.</p></div>;
  return <main className="battle" style={{ "--field": THEMES[place].field } as CSSProperties}>{bossy ? <BossHud /> : <Hud now={now} theme={place} />}
    <div className="bar">{tale ? <Buffs /> : bossy ? <div className="floor"><b>Boss {m.raid.room + 1}</b><ol className="rooms" aria-label="The last bosses you beat">{(m.raid.past ?? []).slice(-4).map(x => <li key={x} className="won"><Sprite id={x} /></li>)}{boss && m.phase !== "rest" && <li className="now" aria-current="step" aria-label={boss.name}><Sprite id={boss.id} /></li>}</ol></div> : <div className="tabs"><button className="step" aria-label="Previous quest" onClick={() => pick(q - 1)}>&lt;</button><div className="qtabs" role="tablist" aria-label="Quests">{quests.map((x, i) => <button key={x.slug} role="tab" aria-selected={i === q} aria-label={`Quest ${i + 1}, ${x.title}`} className={"tab" + (me.got[i] ? " done" : "")} onClick={() => pick(i)}>Q{i + 1}</button>)}</div><button className="step" aria-label="Next quest" onClick={() => pick(q + 1)}>&gt;</button></div>}
      <button className={"btn" + (frozen ? " ice" : "")} id="run" title="Ctrl + Enter" disabled={!!got || frozen || fallen || m.me.busy} onClick={run}>{fallen ? "Fallen" : got ? "Cleared" : frozen ? `Frozen ${left(me.curseUntil, now)}s` : m.me.busy ? "Running" : "Run query"}</button>
      <button className="btn alt" onClick={() => go(U.set({ modal: "pause" }))}>Menu</button></div>
    <div className="lc" ref={lc} style={{ "--c": cols + "%" } as CSSProperties}>
      <section className="pane"><div className="ph" role="tablist" aria-label="Quest details">{([["desc", "Description"], ["data", "Data"], ["runs", "Runs"], ["logs", "Logs"]] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}>{t}</button>)}</div>
        <div className="pb">{view === "desc" ? <><div className="row between"><h3>{bossy ? "" : `${q + 1}. `}{quest.title}</h3><b>{got ? "Cleared" : ""}</b></div><div className="row tags"><span>{quest.level === "easy" ? "Easy" : "Medium"}</span><span>{quest.skill}</span><p>{bossy ? <><b>{Math.round((quest.level === "medium" ? 150 : 100) * (me.class === "warrior" ? 1 + .4 * (1 + (m.story?.buff.skill ?? 0) / 100) : 1) * (1 + (m.story?.buff.power ?? 0) / 100))}</b> damage</> : got ? <b>+{got} points</b> : <><b>{worth}</b> points now{m.me.courage && ", +10% for courage"}{m.me.blessed && ", next miss is free"}</>}</p></div>
          <Brief quest={quest} />
          {m.me.hints[q] && <p className="hint"><b>The oracle whispers:</b> {m.me.hints[q]}</p>}
          <Tables quest={quest} />
          <h4>Example output</h4>{fog ? fogBox : <><Grid t={quest.expected} max={3} /><Why quest={quest} /></>}</> :
          view === "data" ? <Rows quest={quest} /> :
          view === "logs" ? <Logs /> :
          log.length ? <table><thead><tr><th>Time</th><th>Result</th>{!bossy && <th className="num">Points</th>}</tr></thead><tbody>{log.map((r, i) => <tr key={i}><td>{clock(r.at)}</td><td>{({ correct: "Correct", wrong: "Wrong result", error: "Error" } as Record<string, string>)[r.kind]}</td>{!bossy && <td className="num">{r.delta > 0 ? "+" : ""}{r.delta}</td>}</tr>)}</tbody></table> : <div className="empty">No runs yet for this quest</div>}</div></section>
      <div {...split("c")} />
      <div className="right" ref={rt} style={{ "--r": rows + "%" } as CSSProperties}>
        <section className="pane dark"><div className="ph"><span>Code</span><small>PostgreSQL</small></div>{fallen && <p className="fell" role="status">{tale ? "You have fallen. A bishop can raise you, and your friends can still win." : "You have fallen. A bishop can raise you, or you wake when the boss is beaten."}</p>}<Editor slot={slot} curse={curse} run={run} tables={quest.tables} locked={m.phase !== "battle"} /></section>
        <div {...split("r")} />
        <section className="pane"><div className="ph" role="tablist" aria-label="Output"><button role="tab" aria-selected={out === "exp"} onClick={() => setOut("exp")}>Expected</button><button role="tab" aria-selected={out === "res"} onClick={() => setOut("res")}>Result</button></div>
          <div className={"pb out" + (out === "res" && res && res.kind !== "correct" ? " bad" : "")} aria-live="polite">{out === "exp" ? (fog ? fogBox : <Grid t={quest.expected} />) :
            !res ? <div className="empty">Run your query to see the result</div> : <><h3>{({ correct: "Correct", wrong: "Wrong result", error: "Error", fault: "Not counted" } as Record<string, string>)[res.kind]}{res.delta !== 0 && `, ${res.delta > 0 ? "+" : ""}${res.delta}${bossy ? " damage" : ""}`}</h3>{res.message && <p className="msg">{res.message}</p>}
              {got > 0 && me.got.includes(0) && <button className="btn" onClick={() => pick(me.got.indexOf(0))}>Next quest</button>}{res.table && (fog ? fogBox : <Grid t={res.table} />)}</>}</div></section></div></div>
    {bossy ? <Skill /> : <Belt now={now} />}{m.phase === "rest" && <Rest now={now} />}</main>;
}
