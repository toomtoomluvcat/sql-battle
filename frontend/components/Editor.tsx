"use client";
import { useEffect, useRef, useState } from "react";
import { EditorSelection, EditorState, Prec, Transaction } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, placeholder, drawSelection, highlightActiveLine } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, insertNewlineAndIndent, deleteCharBackward, deleteCharForward } from "@codemirror/commands";
import { HighlightStyle, bracketMatching, syntaxHighlighting } from "@codemirror/language";
import { PostgreSQL, sql } from "@codemirror/lang-sql";
import { tags as T } from "@lezer/highlight";
import { U, store, useGo } from "@/store";
import { onSig, typedAt } from "@/lib/fx";
import { send } from "@/lib/socket";
const where = (s: EditorState) => { const h = s.selection.main.head, l = s.doc.lineAt(h); return `Ln ${l.number}, Col ${h - l.from + 1}`; };
const look = HighlightStyle.define([{ tag: T.keyword, color: "#ffd166" }, { tag: [T.string, T.special(T.string)], color: "#ffb08a" }, { tag: [T.number, T.bool, T.null], color: "#a9c1ff" }, { tag: T.comment, color: "#b98d74" }, { tag: T.typeName, color: "#f2a7cf" }]);
const LAG = 380;
/** Curses act here, inside the editor, so typing order, paste and undo keep working. */
export function Editor({ slot, curse, run, locked }: { slot: string; curse: string; run: () => void; locked: boolean }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | null>(null), cur = useRef(curse), runRef = useRef(run), slotRef = useRef(slot), states = useRef(new Map<string, EditorState>()), queue = useRef<(() => void)[]>([]), go = useGo(), [pos, setPos] = useState("Ln 1, Col 1");
  useEffect(() => { cur.current = curse; runRef.current = run; });
  const flush = useRef(() => { const q = queue.current.splice(0); q.forEach(f => f()); }).current;
  const make = (doc: string) => EditorState.create({ doc, extensions: [
    lineNumbers(), history(), drawSelection(), highlightActiveLine(), bracketMatching(), EditorView.lineWrapping, sql({ dialect: PostgreSQL }), syntaxHighlighting(look), placeholder("Write your query here"),
    EditorState.changeFilter.of(tr => tr.newDoc.length <= 2000),
    EditorView.contentAttributes.of({ "aria-label": "Your SQL query", spellcheck: "false", autocapitalize: "off", autocorrect: "off" }),
    EditorView.inputHandler.of((v, from, to, text) => {
      const late = (f: () => void) => { queue.current.push(f); setTimeout(() => { const i = queue.current.indexOf(f); if (i >= 0) { queue.current.splice(i, 1); f(); } }, LAG); };
      if (cur.current === "slime" || queue.current.length) { late(() => v.dispatch(v.state.replaceSelection(text), { userEvent: "input.type", scrollIntoView: true })); return true; }
      if (cur.current === "mirror") { v.dispatch({ changes: { from, to, insert: text }, selection: EditorSelection.cursor(from), userEvent: "input.type" }); return true; }
      return false;
    }),
    Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => { runRef.current(); return true; } },
      ...([["Enter", insertNewlineAndIndent], ["Backspace", deleteCharBackward], ["Delete", deleteCharForward]] as const).map(([key, cmd]) => ({ key, run: (v: EditorView) => {
        if (cur.current !== "slime" && !queue.current.length) return false;
        const f = () => { cmd(v); }; queue.current.push(f); setTimeout(() => { const i = queue.current.indexOf(f); if (i >= 0) { queue.current.splice(i, 1); f(); } }, LAG); return true; } }))])),
    keymap.of([...defaultKeymap.filter(k => k.key !== "Escape"), ...historyKeymap]),
    EditorView.updateListener.of(u => {
      if (u.selectionSet || u.docChanged) setPos(where(u.state));
      if (u.docChanged) typedAt.t = performance.now() / 1000;
      if (u.docChanged) go(U.type({ key: slotRef.current, text: u.state.doc.toString() }));
    }),
  ] });
  useEffect(() => {
    const v = new EditorView({ parent: host.current!, state: make(store.getState().ui.text[slot] ?? "") }); view.current = v; v.focus();
    const off = onSig("steal", () => {
      flush(); const full: number[] = []; for (let i = 1; i <= v.state.doc.lines; i++) if (v.state.doc.line(i).text.trim()) full.push(i);
      if (full.length < 2) return; const l = v.state.doc.line(full[Math.floor(Math.random() * full.length)]);
      const from = l.to < v.state.doc.length ? l.from : Math.max(0, l.from - 1), to = l.to < v.state.doc.length ? l.to + 1 : l.to;
      v.dispatch({ changes: { from, to }, annotations: Transaction.addToHistory.of(false) }); // undo can't bring it back
    });
    const off2 = onSig("flush", flush);
    return () => { off(); off2(); v.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { // each quest keeps its own text and undo history
    const v = view.current!; if (slotRef.current === slot) return; flush();
    states.current.set(slotRef.current, v.state); slotRef.current = slot; v.setState(states.current.get(slot) ?? make(store.getState().ui.text[slot] ?? "")); setPos(where(v.state)); v.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot]);
  useEffect(() => { view.current?.requestMeasure(); }, [curse]);
  useEffect(() => { // tell the rival's screen how far along we are
    let last = ""; const t = setInterval(() => { const q = Number(slot.split(":")[1]), n = (store.getState().ui.text[slot] ?? "").split("\n").filter(l => l.trim()).length, k = q + ":" + n; if (k !== last && !locked) { last = k; send("typing", { q, lines: n }); } }, 700);
    return () => clearInterval(t);
  }, [slot, locked]);
  return <div className={"ed curse-" + (curse || "none")}><div className="cm" ref={host} />{curse === "ink" && <Ink />}<div className="pf"><span>{pos}</span></div></div>;
}
function Ink() {
  const [blots, set] = useState(() => Array.from({ length: 7 }, (_, i) => ({ i, x: 2 + (i % 4) * 23 + Math.random() * 6, y: (i < 4 ? 2 : 42) + Math.random() * 8 })));
  return <>{blots.map(b => <button key={b.i} className="blot" tabIndex={-1} aria-label="Wipe ink" style={{ left: b.x + "%", top: b.y + "%" }} onMouseDown={e => e.preventDefault()} onClick={() => set(l => l.filter(x => x.i !== b.i))} />)}</>;
}
