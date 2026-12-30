"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { U, store, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { SFX, beep, calm } from "@/lib/fx";
import { moodOf } from "@/lib/portraits";
import { boonText, effect } from "@/lib/boons";
import { spriteOf } from "@/lib/looks";
import { THEMES } from "@/lib/themes";
import type { Match, Option, Story as Tale } from "@/lib/types";
import { Sprite, left, useNow } from "./Bits";
import { Desk } from "./Desk";
import { Scene } from "./Scene";
import { Portrait, Stage } from "./Stage";
const STAT: Record<string, string> = { might: "Might", wits: "Wits", charm: "Charm", tricks: "Tricks" };
const CURSE: Record<string, string> = { slime: "Slimy fingers", mirror: "Mirrored typing", topsy: "Upside down", ink: "Spilled ink", shrink: "Tiny letters" };
const noRepeat = (e: KeyboardEvent) => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); }; // a held key must not skip the story
/** What an outcome changed, in words. */
function useFx() {
  const tale = useApp(s => s.game.tale);
  return (f: string): [string, string] => {
    const [, k, v] = f.match(/^(\w+?)([+\-=].*)?$/) ?? ["", f, ""], up = v?.startsWith("+"), n = Math.abs(Number(v)), who = v?.slice(1) ?? "", tone = up ? "good" : "bad";
    return k === "gold" ? [`${up ? "+" : "-"}${n} gold`, tone] : k === "luck" ? [up ? "Good luck for the next roll" : "Bad luck for the next roll", tone]
      : k === "ally" ? [`${tale?.cast[who]?.name} joins you`, "good"] : k === "boon" ? [`${tale?.boons[who]?.name}: ${boonText(tale, who)}`, "good"] : k === "curse" ? [`${CURSE[who]} on the next problem`, "bad"] : k === "hint" ? ["A hint for the next problem", "good"] : [effect(f), tone];
  };
}
function Status({ m, s }: { m: Match; s: Tale }) {
  const go = useGo(), tale = useApp(x => x.game.tale), days = s.legs - s.leg + 1;
  return <header className="purse"><ul className="party">{m.players.map((p, i) => p.gone ? null : <li key={i} className={p.hp > 0 ? "" : "out"}><span className="hp" role="meter" aria-label={`${p.name} HP`} aria-valuenow={p.hp} aria-valuemax={p.maxHp || 1}><i style={{ width: `${p.maxHp ? p.hp / p.maxHp * 100 : 0}%` }} /><em><b>{p.name}</b> {p.hp > 0 ? `${p.hp}/${p.maxHp}` : "Fallen"}</em></span></li>)}</ul>
    <div className="luggage"><b className="coin">{s.coins} gold</b>{s.luck !== 0 && <b className="lucky">{s.luck > 0 ? "Lucky" : "Unlucky"}</b>}{s.curse && <b className="lucky bad">{CURSE[s.curse]}</b>}</div>
    <span className="where">{!s.leg ? "The beginning" : days > 0 ? `${days} ${days === 1 ? "day" : "days"} to the Demon King` : "At the Demon King's gate"}<small>{THEMES[s.place]?.name}</small></span>
    <button className="btn alt" onClick={() => go(U.set({ modal: "pause" }))}>Menu</button>
    {s.allies.length > 0 && <ul className="pals" aria-label="Friends and what they give you">{s.allies.map(a => { const b = s.helped.includes(a) ? boonText(tale, a) : ""; return <li key={a} title={`${tale?.cast[a]?.name}${b ? `: ${b}` : ""}`}><Sprite id={spriteOf(a)} />{b ? <span>{b}</span> : <span className="sr">{tale?.cast[a]?.name}</span>}</li>; })}</ul>}</header>;
}
/** The 20-sided die. It rolls, lands, and only then does the story go on. */
function Dice({ roll, onDone }: { roll: NonNullable<Tale["roll"]>; onDone: () => void }) {
  const [n, setN] = useState(calm() ? roll.die : 20), [set, land] = useState(calm()), end = useRef(onDone);
  useEffect(() => { end.current = onDone; });
  useEffect(() => {
    if (calm()) { const t = setTimeout(() => end.current(), 1500); return () => clearTimeout(t); }
    let i = 0; const t = setInterval(() => { if (++i < 14) { setN(1 + (i * 7 + roll.die * 3) % 20); beep([[240 + i * 22, .02]]); } else if (i === 14) { setN(roll.die); land(true); (roll.ok ? SFX.good : SFX.bad)(); } else if (i > 34) { clearInterval(t); end.current(); } }, 70);
    return () => clearInterval(t);
  }, [roll]);
  return <button className="dice" data-first autoFocus onKeyDown={noRepeat} onClick={() => end.current()} aria-label={`Rolled ${roll.die}. ${roll.ok ? "Success" : "Failure"}`}><span className={"die" + (set ? " set" : "") + (set ? roll.ok ? " ok" : " no" : "")}>{n}</span>
    <span className="sum">{set ? <><b>{roll.ok ? "Success" : "Failure"}</b>{roll.die === 20 ? "A perfect 20 always works" : roll.die === 1 ? "A 1 always fails" : `${roll.die}${roll.bonus ? ` ${roll.bonus > 0 ? "+" : "-"} ${Math.abs(roll.bonus)}` : ""} against ${roll.need}`}</> : `${STAT[roll.stat]} roll`}</span></button>;
}
function Choices({ m, s }: { m: Match; s: Tale }) {
  const now = useNow(), mine = s.votes[m.seat], here = m.players.filter(p => p.online && !p.gone).length, lead = m.players[s.lead], alone = here < 2, boss = s.how === "one" && !alone, me = s.lead === m.seat, ref = useRef<HTMLDivElement>(null), born = useRef(0), tale = useApp(x => x.game.tale), cast = tale?.cast;
  useEffect(() => { born.current = performance.now(); ref.current?.querySelector<HTMLElement>("button")?.focus(); }, []);
  const pick = (o: Option) => { if (performance.now() - born.current < 350) return; send("vote", { step: s.step, q: o.i }); };
  const chance = (o: Option) => Math.min(95, Math.max(5, (21 - o.roll!.need) * 5));
  return <div className="ask" ref={ref} onKeyDown={noRepeat}><div className="row between"><h3>{s.ask}</h3><small role="status">{alone ? "" : boss ? me ? "Your decision" : `${lead?.name} decides. You can suggest.` : s.until ? `Vote closes in ${left(s.until, now)}` : "Everyone votes"}</small></div>
    <div className={"menu picks" + (s.choices.length > 3 ? " two" : "")}>{s.choices.map(o => <button key={o.i} data-kind={o.quest ? "quest" : o.talk ? "talk" : ""} aria-disabled={!o.ok} aria-pressed={mine === o.i} className={o.ok ? "" : "off"} onClick={() => pick(o)}><span>{o.text}</span>
      <em>{o.cost ? <i className={o.ok ? "" : "bad"}>{o.cost} gold</i> : null}{o.roll && <i className={o.roll.skill ? "good" : ""}>{STAT[o.roll.stat]} {chance(o)}%</i>}{o.npc && <><Sprite id={spriteOf(o.npc)} /><i className="good">{boonText(tale, o.npc)}</i></>}{o.ally && <i className="good">{cast?.[o.ally]?.name}</i>}{!alone && m.players.map((p, i) => s.votes[i] === o.i && <Sprite key={i} id={p.avatar} />)}</em></button>)}</div></div>;
}
/** One scene or its result: the stage, the talking portrait and the text box. */
function Page({ m, s }: { m: Match; s: Tale }) {
  const cast = useApp(x => x.game.tale?.cast), fx = useFx(), voted = s.votes[m.seat] >= 0, walk = s.kind === "scene" && !s.again, [here, setHere] = useState(false), [rolled, setRolled] = useState(!s.roll), [at, setAt] = useState(0), [n, setN] = useState(0), [floor] = useState(() => innerWidth < 760 ? 250 : 190);
  const lines = s.lines, l = lines[Math.min(at, lines.length - 1)], over = at >= lines.length, full = over || n >= l.text.length, live = here && rolled, talking = live && !full && !!l.who;
  const lastNpc = [...lines.slice(0, Math.min(at + 1, lines.length))].reverse().find(x => x.who), speaker = over ? lastNpc?.who ?? "" : l.who, mood = (over ? lastNpc : l)?.mood ?? "", guest = lines.find(x => x.who && x.who !== s.npc)?.who ?? "";
  useEffect(() => { // letters appear one by one, with a small voice for whoever speaks
    if (!live || full) return; if (calm()) { setN(9999); return; }
    const t = setTimeout(() => { setN(n + 1); if (l.who && n % 3 === 0) { let h = 0; for (const ch of l.who) h = (h * 31 + ch.charCodeAt(0)) % 97; beep([[(moodOf(l.mood) === "angry" ? 130 : 200) + h * 3 + n % 5 * 9, .022]]); } }, /[.,!?]/.test(l.text[n - 1] ?? "") ? 110 : 19); return () => clearTimeout(t);
  }, [live, full, n, l]);
  const next = () => { if (!live) return; if (!full) return setN(9999); setN(0); setAt(at + 1); };
  const btn = useRef<HTMLButtonElement>(null); useEffect(() => { if (live && !document.querySelector("[data-modal]")) btn.current?.focus(); }, [live, over]);
  const arrive = useCallback(() => setHere(true), []), waiting = m.players.filter((p, i) => p.online && !p.gone && s.votes[i] < 0 && i !== m.seat), name = cast?.[l?.who]?.name, main = /^road|^gate|^verdict/.test(s.id);
  const feel = m.players.filter(p => !p.gone).map(p => { const i = m.players.indexOf(p); if (!live) return ""; if (s.kind === "scene") return !over ? "" : s.votes[i] >= 0 ? "check" : s.how === "one" && s.lead !== i ? "" : "dots"; const has = (k: string) => s.fx.some(f => f.startsWith(k)); return !over && at > 0 ? "" : has("ally+") || has("boon") ? "heart" : has("hp-") ? "sweat" : has("curse") ? "alert" : has("hp+") || has("gold+") ? "smile" : ""; });
  const face = speaker;
  return <main className="story" style={{ "--field": THEMES[s.place]?.field } as CSSProperties}>
    <Stage floor={floor} onArrive={arrive} act={{ step: s.step, place: s.place, heroes: m.players.filter(p => !p.gone).map(p => p.avatar), allies: s.allies, npc: s.npc, guest, speaker, mood, talking, travel: walk ? s.travel : "", walk, fx: s.fx, feel }} />
    <Status m={m} s={s} />
    {s.kind === "scene" ? walk && <h2 className={"chapter" + (here ? " gone" : "")}><small>{main ? "Main quest: reach the Demon King" : s.sub ? "Sub quest" : "On the road"}</small>{s.title}</h2> : <p className="chose">{s.tie ? "The vote was tied, so the dice chose: " : `${!s.by ? "The party" : s.by === m.players[m.seat].name ? "You" : s.by} chose: `}<b>{s.picked}</b></p>}
    {!rolled && s.roll && here && <Dice roll={s.roll} onDone={() => setRolled(true)} />}
    <div className={"talk" + (live ? "" : " quiet")}>{live && face && <Portrait key={face} id={face} mood={mood} talking={talking} />}
      {live && !over && <button className="say" ref={btn} data-first onKeyDown={noRepeat} onClick={next} aria-label={`${name ? name + ": " : ""}${l.text}`}><span className={l.who ? "" : "told"}>{l.text.slice(0, n)}<span className="rest">{l.text.slice(n)}</span></span>{full && <i className="more" />}</button>}
      {live && over && (s.kind === "scene" ? <Choices m={m} s={s} /> : <div className="ask result"><ul className="fx">{s.fx.length ? s.fx.map(f => { const [t, c] = fx(f); return <li key={f} className={c}>{t}</li>; }) : <li>Nothing changes, except you</li>}</ul>
        <button className="btn" ref={btn} data-first id="on" disabled={voted} onKeyDown={noRepeat} onClick={() => send("vote", { step: s.step, q: 0 })}>{voted ? `Waiting for ${waiting.map(p => p.name).join(" and ") || "the story"}` : s.last ? "Close the book" : "Continue"}</button></div>)}</div></main>;
}
function Trial({ m, s }: { m: Match; s: Tale }) {
  const now = useNow(), { quests, questRound, last } = useApp(x => x.game), quest = quests[0], slot = `${questRound}:0`; if (!quest) return null;
  const curse = now < s.curseUntil ? s.curse : "", quit = s.votes.filter(v => v >= 0).length, here = m.players.filter(p => p.online && !p.gone).length, asked = s.votes[m.seat] >= 0;
  return <main className="battle quest" style={{ "--field": THEMES[s.place]?.field } as CSSProperties}><div className="hud tale"><Scene px={2} ground={8} theme={s.place} fighters={m.players.map(p => p.avatar)} boss={s.npc === "narrator" ? undefined : spriteOf(s.npc)} className="arena" /><div className="in"><b>{s.title}</b><span>{s.picked}</span></div></div>
    <Desk quest={quest} slot={slot} res={last[0]} busy={m.me.busy} curse={curse} run={() => send("run", { q: 0, sql: store.getState().ui.text[slot] ?? "" })}
      bar={<div className="tabs"><button className="tab" id="quit" disabled={asked} onClick={() => send("vote", { step: s.step, q: 0 })}>{asked ? "Waiting for a second vote" : here > 1 && quit ? `Give up (${quit} already want to)` : "Give up"}</button></div>} end={<GoMenu />}
      help={<>{curse && <p className="hint"><b>Curse:</b> {CURSE[curse]} for {left(s.curseUntil, now)} more seconds.</p>}{s.hint && <p className="hint"><b>The leaf from the well says:</b> {s.hint}</p>}</>} /></main>;
}
function GoMenu() { const go = useGo(); return <button className="btn alt" onClick={() => go(U.set({ modal: "pause" }))}>Menu</button>; }
export function Story() {
  const m = useApp(s => s.game.match)!, s = m.story; if (!s) return null;
  return s.kind === "quest" ? <Trial m={m} s={s} /> : <Page key={s.step} m={m} s={s} />;
}
const KIND = { good: "A good ending", bitter: "A bittersweet ending", bad: "A dark ending" };
export function StoryEnd() {
  const go = useGo(), m = useApp(s => s.game.match)!, tale = useApp(s => s.game.tale), s = m.story, host = m.host === m.seat, [found, setFound] = useState(0), e = s?.ending, id = e?.id;
  useEffect(() => { document.querySelector<HTMLElement>("[data-first]")?.focus(); }, []);
  useEffect(() => { let l: string[] = []; try { l = JSON.parse(localStorage.getItem("endings") ?? "[]") as string[]; if (id && !l.includes(id)) l.push(id); localStorage.setItem("endings", JSON.stringify(l)); } catch { /* private mode */ } setFound(l.length); }, [id]);
  if (!s) return null; const place = s.place, friends = s.allies.filter(a => tale?.cast[a]?.after), solved = (s.path ?? []).filter(p => p.sql);
  return <main className={"page ending " + (e?.kind ?? "bitter")} style={{ "--field": THEMES[place]?.field } as CSSProperties}><div className="wrap">
    <p className="lead">{e ? KIND[e.kind] : "The story was left unfinished"}</p><h2>{e?.title ?? "An empty page"}</h2><div className="box final-text"><p>{e?.text ?? "Everyone went home. Old Fenwick keeps the page open, just in case."}</p></div>
    <div className="row gap"><button className="btn" id="again" data-first disabled={!host} onClick={() => send("again")}>{host ? "Tell another story" : `Waiting for ${m.players[m.host]?.name ?? "the host"}`}</button><button className="btn alt" onClick={() => go(U.set({ modal: "leave" }))}>Main menu</button><b className="lead">You have found {found} of {tale?.endings} endings</b></div>
    {friends.length > 0 && <><h3 className="gap">What became of your friends</h3><ul className="after">{friends.map(a => <li className="box" key={a}><Portrait id={a} mood="😊" /><p>{tale!.cast[a].after}</p></li>)}</ul></>}
    <h3 className="gap">The road you took</h3><ol className="box path">{s.path?.map((p, i) => <li key={i}><Sprite id={spriteOf(p.npc)} /><span><b>{p.title}</b>{p.choice}{p.quest && <small>Solved with SQL: {p.quest}</small>}</span></li>)}</ol>
    {solved.length > 0 && <><h3 className="gap">Sample answers</h3>{solved.map(p => <div className="box answer" key={p.quest}><b>{p.quest}</b><pre>{p.sql}</pre></div>)}</>}</div><Scene className="foot" theme={place} /></main>;
}
