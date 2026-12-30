"use client";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { G, U, store, useApp, useGo } from "@/store";
import { send } from "@/lib/socket";
import { THEMES, placeOf } from "@/lib/themes";
import type { Quest } from "@/lib/types";
import { Desk } from "./Desk";
import { Scene } from "./Scene";
const FROM: Record<string, string> = { all: "Everything", book: "Quest book", boss: "Bosses", story: "Story" };
const PER = 20;
const NAMES: Record<string, string> = { easy: "Easy", medium: "Medium" };
export function Practice() {
  const go = useGo(), slug = useApp(s => s.ui.slug), book = useApp(s => s.game.book), online = useApp(s => s.game.online), quest = book.find(q => q.slug === slug), [level, setLevel] = useState("all"), [from, setFrom] = useState("all"), [page, setPage] = useState(0), last = useRef(""), empty = !book.length;
  useEffect(() => { if (online && empty) send("book"); }, [online, empty]);
  useEffect(() => { try { go(G.solved(JSON.parse(localStorage.getItem("solved") ?? "[]"))); } catch { /* private mode */ } }, [go]);
  useEffect(() => { if (slug) last.current = slug; }, [slug]);
  return quest ? <Solve quest={quest} /> : <Book {...{ level, setLevel, from, setFrom, page, setPage, last }} />;
}
function Book({ level, setLevel, from, setFrom, page, setPage, last }: { level: string; setLevel: (l: string) => void; from: string; setFrom: (l: string) => void; page: number; setPage: (n: number) => void; last: RefObject<string> }) {
  const go = useGo(), { book, solved } = useApp(s => s.game), list = book.map((q, i) => ({ q, n: i + 1 })).filter(x => (level === "all" || x.q.level === level) && (from === "all" || x.q.from === from)), part = book.filter(q => from === "all" || q.from === from), pages = Math.max(1, Math.ceil(list.length / PER)), now = Math.min(page, pages - 1), top = useRef<HTMLOListElement>(null);
  const turn = (n: number) => { setPage(n); last.current = ""; if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView(); };
  // Coming back from a quest opens the page that it is on.
  useEffect(() => { const i = list.findIndex(x => x.q.slug === last.current); if (i >= 0) setPage(Math.floor(i / PER)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { (document.querySelector<HTMLElement>(`.book [data-slug="${last.current}"]`) ?? document.querySelector<HTMLElement>(".book button"))?.focus(); }, [last, book.length, now]);
  return <main className="page" style={{ "--field": THEMES.tavern.field } as CSSProperties}><div className="wrap">
    <div className="row between"><div><h2>Quest book</h2><p className="lead">{book.length ? `${book.filter(q => solved.includes(q.slug)).length} of ${book.length} solved. No clock, no rivals.` : "Opening the book"}</p></div><button className="btn alt" onClick={() => go(U.set({ screen: "title" }))}>Back</button></div>
    <div className="row gap" role="group" aria-label="Difficulty">{["all", "easy", "medium"].map(l => <button key={l} className="tab" aria-pressed={level === l} onClick={() => { setLevel(l); turn(0); }}>{NAMES[l] ?? "All"} ({part.filter(q => l === "all" || q.level === l).length})</button>)}</div>
    {book.some(q => q.from) && <div className="row gap" role="group" aria-label="Where the quests come from">{Object.keys(FROM).map(k => <button key={k} className="tab" aria-pressed={from === k} onClick={() => { setFrom(k); turn(0); }}>{FROM[k]} ({book.filter(q => k === "all" || q.from === k).length})</button>)}</div>}
    <ol className="book box" ref={top}>{list.slice(now * PER, now * PER + PER).map(({ q, n }) => <li key={q.slug}><button data-slug={q.slug} onClick={() => go(U.set({ slug: q.slug }))}><span className="done">{solved.includes(q.slug) ? "Solved" : ""}</span><b>{n}. {q.title}</b><span className="skill">{q.skill}</span><span className={"lv " + q.level}>{NAMES[q.level]}</span></button></li>)}</ol>
    {pages > 1 && <nav className="pages" aria-label="Pages"><button className="step" aria-label="Previous page" disabled={!now} onClick={() => turn(now - 1)}>&lt;</button>{Array.from({ length: pages }, (_, i) => <button key={i} className="tab" aria-label={`Page ${i + 1}`} aria-current={i === now ? "page" : undefined} aria-pressed={i === now} onClick={() => turn(i)}>{i + 1}</button>)}<button className="step" aria-label="Next page" disabled={now === pages - 1} onClick={() => turn(now + 1)}>&gt;</button></nav>}</div><Scene className="foot" theme="tavern" /></main>;
}
function Solve({ quest }: { quest: Quest }) {
  const go = useGo(), { book, solved, tries, help } = useApp(s => s.game), i = book.indexOf(quest), tip = help[quest.slug] ?? {}, slot = `practice:${quest.slug}`;
  const open = (n: number) => { go(U.set({ slug: book[(n + book.length) % book.length].slug })); };
  const left = book.map((_, k) => (i + 1 + k) % book.length).find(k => !solved.includes(book[k].slug));
  return <main className="battle" style={{ "--field": THEMES[quest.place ?? placeOf(quest.npc)].field } as CSSProperties}>
    <Desk quest={quest} slot={slot} number={`${i + 1}. `} note={solved.includes(quest.slug) ? "Solved" : ""} res={tries[quest.slug]} run={() => send("try", { slug: quest.slug, sql: store.getState().ui.text[slot] ?? "" })}
      bar={<div className="tabs"><button className="tab" onClick={() => go(U.set({ slug: "" }))}>All quests</button><button className="step" aria-label="Previous quest" onClick={() => open(i - 1)}>&lt;</button><button className="step" aria-label="Next quest" onClick={() => open(i + 1)}>&gt;</button></div>}
      next={left === undefined ? undefined : <button className="btn" onClick={() => open(left)}>Next quest</button>}
      help={<><div className="row helps">{!tip.hint && <button className="btn alt" onClick={() => send("hint", { slug: quest.slug })}>Show hint</button>}{!tip.solution && <button className="btn alt" onClick={() => send("solution", { slug: quest.slug })}>Show answer</button>}</div>
        {tip.hint && <p className="hint"><b>Hint:</b> {tip.hint}</p>}{tip.solution && <pre className="hint">{tip.solution}</pre>}</>} /></main>;
}
