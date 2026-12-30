"use client";
import { useEffect, useLayoutEffect, type CSSProperties } from "react";
import { U, stepBack, stepsOf, useApp, useGo, type Step } from "@/store";
import { cancelPending, send } from "@/lib/socket";
import { THEMES } from "@/lib/themes";
import { LEVELS, RAID_LEVELS, STORY_LEVELS, WILD_LEVELS, type Mode } from "@/lib/types";
import { Tiers } from "./Pickers";
import { Scene } from "./Scene";
const HEAD: Record<Step, [string, string, string]> = { name: ["What is your name?", "Your friends will see it above your hero.", "castle"], game: ["Choose your game", "Every one of them can be played alone or with friends.", "hall"], raid: ["Choose your raid", "The rules are the same in both: every quest you clear is a strike.", "cave"], level: ["Choose the difficulty", "Next you pick a character in the waiting room.", "market"] };
export function Setup() {
  const go = useGo(), u = useApp(s => s.ui), online = useApp(s => s.game.online), tale = useApp(s => s.game.tale), endless = useApp(s => s.game.wild.length > 0), steps = stepsOf(u, endless), i = steps.indexOf(u.step), last = i === steps.length - 1, [title, lead, place] = HEAD[u.step], theme = u.step === "level" && u.mode === "raid" ? "cave" : u.step === "level" && u.mode === "story" ? "road" : place;
  useLayoutEffect(() => { document.querySelector<HTMLElement>("#name, main [aria-checked=true]")?.focus(); }, [u.step]);
  useEffect(() => cancelPending, []);
  const next = () => {
    if (u.pending) return;
    if (!last) return void go(U.set({ step: steps[i + 1] }));
    const who = { name: u.name, avatar: u.avatar };
    if (u.flow === "join") send("join", { ...who, code: u.code }); else send("create", { ...who, mode: u.mode, level: u.level, endless: endless && u.endless });
  };
  return <main className="page setup" style={{ "--field": THEMES[theme].field } as CSSProperties}><div className="wrap slimwrap">
    <ol className="dots" aria-label={`Step ${i + 1} of ${steps.length}`}>{steps.map((s, k) => <li key={s} className={k <= i ? "on" : ""} />)}</ol>
    <h2>{title}</h2><p className="lead">{lead}</p>
    <div className="gap">{u.step === "name" ? <form className="box" onSubmit={e => { e.preventDefault(); next(); }}><label htmlFor="name">Name</label><input id="name" maxLength={14} autoComplete="off" placeholder="Adventurer" value={u.name} onChange={e => go(U.set({ name: e.target.value }))} /></form>
      : u.step === "game" ? <Tiers label="Game" value={u.mode} next={next} pick={m => go(U.set({ mode: m as Mode }))} list={[{ id: "duel", art: "goblin", name: "Duel", text: "Race a friend through five quests, with gold, items and curses. Or run it alone against the clock." }, { id: "raid", art: "ember", name: "Boss raid", text: `One to three players against ${endless ? "five bosses, or against random ones that never stop coming" : "five bosses"}. Every quest you clear is a strike.` }, ...(tale ? [{ id: "story", art: "narrator", name: "Story", text: "One to three players walk to the Demon King. Meet strangers, help them for a buff, vote, roll the dice, and find one of many endings." }] : [])]} />
      : u.step === "raid" ? <Tiers label="Raid" value={u.endless ? "endless" : "five"} next={next} pick={k => go(U.set({ endless: k === "endless" }))} list={[{ id: "five", art: "mogul", name: "Five bosses", text: "Five rooms in a row, with the goblin king in the last one. You heal fully between rooms." }, { id: "endless", art: "peeper", name: "Endless", text: "A random boss in every room, each stronger than the last. You heal only half between rooms. How far can you get?" }]} />
      : <Tiers label="Difficulty" value={u.level} next={next} pick={level => go(U.set({ level }))} list={(u.mode === "raid" ? (endless && u.endless ? WILD_LEVELS : RAID_LEVELS) : u.mode === "story" ? STORY_LEVELS : LEVELS).map(([id, name, text], k) => ({ id, name, text, art: ["thief", "hero", "warrior"][k] }))} />}</div>
    <div className="row gap"><button className="btn" id="next" disabled={u.pending} onClick={next}>{u.pending ? (online ? "Opening room" : "Connecting to the server") : !last ? "Next" : u.flow === "join" ? `Join room ${u.code}` : "Create room"}</button><button className="btn alt" onClick={stepBack}>Back</button></div></div><Scene className="foot" theme={theme} /></main>;
}
