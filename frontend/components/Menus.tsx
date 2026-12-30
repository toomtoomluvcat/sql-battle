"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { U, useApp, useGo } from "@/store";
import { LEVELS } from "@/lib/types";
import { RULES, bossTip } from "@/lib/tips";
import { THEMES } from "@/lib/themes";
import { say, send } from "@/lib/socket";
import { SFX, shots } from "@/lib/fx";
import { Idle, Tip, useNow, Hero } from "./Bits";
import { HEROES, baseOf } from "@/lib/sprites";
import { best } from "@/lib/best";
import { Board } from "./Board";
import { Classes, Heroes, Looks, Tiers } from "./Pickers";
import { Scene } from "./Scene";
export function Title() {
  const go = useGo(), { sound, music, avatar, level } = useApp(s => s.ui), online = useApp(s => s.game.online);
  useEffect(() => { shots.length = 0; document.querySelector<HTMLElement>("[data-first]")?.focus(); }, []);
  return <main className="title"><Scene className="sky" ground={14} spread={.42} fighters={[avatar, "goblin"]} />
    <h1>SQL <br />BATTLE</h1><p>King Mogul's goblins march at dawn. Answer the call, one query at a time.</p>
    <div className="front"><div className="box menu"><button data-first onClick={() => go(U.set({ screen: "setup", flow: "create", step: "name" }))}>Start a battle</button><button onClick={() => go(U.set({ modal: "join" }))}>Join with a code</button><button onClick={() => go(U.set({ screen: "practice", slug: "" }))}>Practice</button><button onClick={() => go(U.set({ modal: "rules" }))}>How scoring works</button><button onClick={() => go(U.set({ music: !music }))}>Music: {music ? "on" : "off"}</button><button onClick={() => go(U.set({ sound: !sound }))}>Sounds: {sound ? "on" : "off"}</button></div>
      <section className="box scores" aria-label="Endless top 10"><h2>Endless top 10</h2><Board start={level} full /></section></div>
    {!online && <p className="net" role="status">Connecting to the server</p>}</main>;
}
export function Lobby() {
  const go = useGo(), m = useApp(s => s.game.match)!, avatar = useApp(s => s.ui.avatar), now = useNow(), { classes } = useApp(s => s.game), endless = m.mode === "endless", tale = m.mode === "story", team = endless || tale, stats = useApp(s => s.game.tale?.stats), me = m.players[m.seat], n = Math.ceil((m.startAt - 500 - now) / 1000), [copied, setCopied] = useState(false);
  const record = endless ? best(m.level) : 0, look = (a: string) => { if (endless) send("pick", { class: baseOf(a), avatar: a }); else { go(U.set({ avatar: a })); send("pick", { avatar: a }); } }, link = typeof location === "undefined" ? "" : `${location.origin}${location.pathname}?room=${m.code}`, host = m.host === m.seat, others = m.players.filter((_, i) => i !== m.seat), alone = !others.length, waiting = others.filter(p => !p.ready || !p.online), theme = endless ? "cave" : tale ? "camp" : "castle";
  useEffect(() => { if (m.phase === "count") { if (n > 3) return; if (n > 0) SFX.tick(); else SFX.go(); } }, [m.phase, n]);
  useEffect(() => { document.querySelector<HTMLElement>("main [aria-checked=true]")?.focus(); }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); } catch { const t = document.createElement("textarea"); t.value = link; document.body.append(t); t.select(); const ok = document.execCommand("copy"); t.remove(); if (!ok) return say(avatar, "Copy was blocked", `Send the code ${m.code} instead`, "me"); }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  return <main className="page lobby" style={{ "--field": THEMES[theme].field } as CSSProperties}><div className="wrap"><div className="row between"><div><h2>{endless ? "Endless camp" : tale ? "By the campfire" : "Waiting room"}</h2><p className="lead">{LEVELS.find(l => l[0] === m.level)?.[1]} level, {endless ? `random bosses, up to three heroes${record ? `. Your best is ${record}` : ""}` : tale ? "a new tale every time, up to three travelers" : "five quests, ten minutes"}</p></div><div className="row"><span className="code">{m.code}</span><button className="btn alt" onClick={copy}>{copied ? "Copied" : "Copy link"}</button></div></div>
    <div className={team ? "duel trio" : "duel"}>{(team ? [0, 1, 2] : [m.seat, 1 - m.seat]).map((s, i) => { const p = m.players[s]; return <div className="box" key={i}>{p ? <Hero id={p.avatar} seed={s} /> : <Idle id="hero" seed={s} className="ghost" />}<div><h3>{p?.name ?? "???"}</h3>{p && endless && <p><b>{classes.find(c => c.id === p.class)?.name}</b></p>}<p>{!p ? "Open spot" : !p.online ? "Reconnecting" : p.ready ? "Locked in" : m.host === s ? "Host, choosing" : "Choosing"}</p></div></div>; })}{!team && <div className="vs">VS</div>}</div>
    <div className="row between choose"><h3>{me.ready ? "Your character is locked in" : endless ? "Choose your class" : "Choose your character"}</h3><Looks value={me.avatar} locked={me.ready} pick={look} /></div>
    {tale ? <Tiers label="Character" value={baseOf(me.avatar)} locked={me.ready} pick={look} list={HEROES.map(([id, name]) => ({ id, art: id, name, text: `${classes.find(c => c.id === id)?.hp ?? 200} HP, good at ${Object.keys(stats ?? {}).find(k => stats![k].includes(id)) ?? "luck"}. ${classes.find(c => c.id === id)?.desc ?? ""}` }))} /> : endless ? <Classes value={me.class} locked={me.ready} pick={c => send("pick", { class: c })} /> : <div className="box gapless"><Heroes value={baseOf(me.avatar)} locked={me.ready} pick={look} /></div>}
    <div className="row gap">{host ? <button className="btn" id="ready" data-first disabled={waiting.length > 0} onClick={() => send("start")}>{waiting.length ? `Waiting for ${waiting.map(p => p.name).join(" and ")}` : tale ? "Begin the story" : alone ? "Start alone" : "Start battle"}</button> : <button className="btn" id="ready" data-first disabled={me.ready} onClick={() => send("ready")}>{me.ready ? "Waiting for the host" : "Ready"}</button>}
      <button className="btn alt" onClick={() => go(U.set({ modal: "rules" }))}>{RULES[m.mode].title}</button><button className="btn alt" onClick={() => go(U.set({ modal: "leave" }))}>Leave room</button><p className="lead">{host ? (alone ? "Share the code to invite friends, or start on your own." : "You are the host. Starting locks your character too.") : "Ready locks your character. The host starts the game."}</p></div></div><Scene className="foot" theme={theme} />
    {m.phase === "count" && <div className="count" role="status"><div>{n > 3 ? <b>Get ready</b> : n > 0 ? n : "FIGHT"}<Tip mode={m.mode} extra={m.raid.boss ? [bossTip(m.raid.boss.name, m.raid.pace, m.raid.boss.hit)] : []} /></div></div>}</main>;
}
