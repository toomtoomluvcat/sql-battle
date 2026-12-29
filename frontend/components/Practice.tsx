"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { G, U, store, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { THEMES, placeOf } from "@/lib/themes";
import type { Quest } from "@/lib/types";
import { Brief, Grid, Rows, Tables, Why } from "./Battle";
import { Editor } from "./Editor";
import { Scene } from "./Scene";
import { useSplits } from "./splits";
const NAMES: Record<string, string> = { easy: "Easy", medium: "Medium" };
export function Practice() {
  const go = useGo(), slug = useApp(s => s.ui.slug), book = useApp(s => s.game.book), online = useApp(s => s.game.online), quest = book.find(q => q.slug === slug), [level, setLevel] = useState("all"), empty = !book.length;
  useEffect(() => { if (online && empty) send("book"); }, [online, empty]);
  useEffect(() => { try { go(G.solved(JSON.parse(localStorage.getItem("solved") ?? "[]"))); } catch { /* private mode */ } }, [go]);
  return quest ? <Solve quest={quest} /> : <Book level={level} setLevel={setLevel} />;
}
function Book({ level, setLevel }: { level: string; setLevel: (l: string) => void }) {
  const go = useGo(), { book, solved } = useApp(s => s.game), last = useApp(s => s.ui.slug), list = book.map((q, i) => ({ q, n: i + 1 })).filter(x => level === "all" || x.q.level === level);
  useEffect(() => { document.querySelector<HTMLElement>(".book button")?.focus(); }, [last, book.length]);
  return <main className="page" style={{ "--field": THEMES.tavern.field } as CSSProperties}><div className="wrap">
    <div className="row between"><div><h2>Quest book</h2><p className="lead">{book.length ? `${book.filter(q => solved.includes(q.slug)).length} of ${book.length} solved. No clock, no rivals.` : "Opening the book"}</p></div><button className="btn alt" onClick={() => go(U.set({ screen: "title" }))}>Back</button></div>
    <div className="row gap" role="group" aria-label="Difficulty">{["all", "easy", "medium"].map(l => <button key={l} className="tab" aria-pressed={level === l} onClick={() => setLevel(l)}>{NAMES[l] ?? "All"} ({book.filter(q => l === "all" || q.level === l).length})</button>)}</div>
    <ol className="book box">{list.map(({ q, n }) => <li key={q.slug}><button onClick={() => go(U.set({ slug: q.slug }))}><span className="done">{solved.includes(q.slug) ? "Solved" : ""}</span><b>{n}. {q.title}</b><span className="skill">{q.skill}</span><span className={"lv " + q.level}>{NAMES[q.level]}</span></button></li>)}</ol></div><Scene className="foot" theme="tavern" /></main>;
}
function Solve({ quest }: { quest: Quest }) {
  const go = useGo(), { book, solved, tries, help } = useApp(s => s.game), i = book.indexOf(quest), res = tries[quest.slug], tip = help[quest.slug] ?? {}, slot = `practice:${quest.slug}`, [view, setView] = useState<"desc" | "data">("desc"), [out, setOut] = useState<"exp" | "res">("exp"), { cols, rows, lc, rt, split } = useSplits();
  const open = (n: number) => { const q = book[(n + book.length) % book.length]; setView("desc"); setOut(tries[q.slug] ? "res" : "exp"); go(U.set({ slug: q.slug })); };
  const run = () => { setOut("res"); send("try", { slug: quest.slug, sql: store.getState().ui.text[slot] ?? "" }); };
  const left = book.map((_, k) => (i + 1 + k) % book.length).find(k => !solved.includes(book[k].slug));
  return <main className="battle" style={{ "--field": THEMES[placeOf(quest.npc)].field } as CSSProperties}>
    <div className="bar"><div className="tabs"><button className="tab" onClick={() => go(U.set({ slug: "" }))}>All quests</button><button className="step" aria-label="Previous quest" onClick={() => open(i - 1)}>&lt;</button><button className="step" aria-label="Next quest" onClick={() => open(i + 1)}>&gt;</button></div>
      <button className="btn" id="run" onClick={run}>Run query</button><div className="row end"><span className="keys"><kbd>Ctrl</kbd> <kbd>Enter</kbd></span></div></div>
    <div className="lc" ref={lc} style={{ "--c": cols + "%" } as CSSProperties}>
      <section className="pane"><div className="ph" role="tablist" aria-label="Quest details">{([["desc", "Description"], ["data", "Data"]] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}>{t}</button>)}</div>
        <div className="pb">{view === "data" ? <Rows quest={quest} /> : <><div className="row between"><h3>{i + 1}. {quest.title}</h3><b>{solved.includes(quest.slug) ? "Solved" : ""}</b></div>          <div className="row tags"><span>{NAMES[quest.level]}</span><span>{quest.skill}</span></div><Brief quest={quest} /><Tables quest={quest} /><h4>Example output</h4><Grid t={quest.expected} max={3} /><Why quest={quest} />
          <div className="row helps">{!tip.hint && <button className="btn alt" onClick={() => send("hint", { slug: quest.slug })}>Show hint</button>}{!tip.solution && <button className="btn alt" onClick={() => send("solution", { slug: quest.slug })}>Show answer</button>}</div>
          {tip.hint && <p className="hint"><b>Hint:</b> {tip.hint}</p>}{tip.solution && <pre className="hint">{tip.solution}</pre>}</>}</div></section>
      <div {...split("c")} />
      <div className="right" ref={rt} style={{ "--r": rows + "%" } as CSSProperties}>
        <section className="pane dark"><div className="ph"><span>Code</span><small>PostgreSQL</small></div><Editor slot={slot} curse="" run={run} locked /></section>
        <div {...split("r")} />
        <section className="pane"><div className="ph" role="tablist" aria-label="Output"><button role="tab" aria-selected={out === "exp"} onClick={() => setOut("exp")}>Expected</button><button role="tab" aria-selected={out === "res"} onClick={() => setOut("res")}>Result</button></div>
          <div className={"pb out" + (out === "res" && res && res.kind !== "correct" ? " bad" : "")} aria-live="polite">{out === "exp" ? <Grid t={quest.expected} /> : !res ? <div className="empty">Run your query to see the result</div> : <><h3>{({ correct: "Correct", wrong: "Wrong result", error: "Error", fault: "Not counted" } as Record<string, string>)[res.kind]}</h3>{res.message && <p className="msg">{res.message}</p>}{res.kind === "correct" && left !== undefined && <button className="btn" onClick={() => open(left)}>Next quest</button>}{res.table && <Grid t={res.table} />}</>}</div></section></div></div></main>;
}
