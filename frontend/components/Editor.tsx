"use client";
import { useEffect, useRef, useState } from "react";
import { Compartment, EditorSelection, EditorState, Prec, Transaction } from "@codemirror/state";
import { acceptCompletion, autocompletion, closeCompletion, completionStatus, moveCompletionSelection, selectedCompletionIndex, type CompletionContext } from "@codemirror/autocomplete";
import { EditorView, keymap, lineNumbers, placeholder, drawSelection, highlightActiveLine, tooltips } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, insertNewlineAndIndent, deleteCharBackward, deleteCharForward } from "@codemirror/commands";
import { HighlightStyle, bracketMatching, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { schemaCompletionSource, sql } from "@codemirror/lang-sql";
import { tags as T } from "@lezer/highlight";
import { U, store, useGo } from "@/store";
import { onSig, typedAt } from "@/lib/fx";
import { send } from "@/lib/socket";
import { dialect, loadTidy, shout, tidy, words, type Tables } from "@/lib/sql";
const where = (s: EditorState) => { const h = s.selection.main.head, l = s.doc.lineAt(h); return `Ln ${l.number}, Col ${h - l.from + 1}`; };
const look = HighlightStyle.define([{ tag: T.keyword, color: "#ffd166" }, { tag: [T.string, T.special(T.string)], color: "#ffb08a" }, { tag: [T.number, T.bool, T.null], color: "#a9c1ff" }, { tag: T.comment, color: "#b98d74", fontStyle: "italic" }, { tag: T.typeName, color: "#f2a7cf" }, { tag: T.standard(T.name), color: "#7fdbe0" }, { tag: T.operator, color: "#ff8a6a" }, { tag: [T.paren, T.punctuation, T.separator], color: "#d9b48c" }, { tag: T.name, color: "#ffeed9" }]);
/** Capitals for the SQL word that ends at the cursor, unless it is in a string, a comment or after a dot. */
function capital(v: EditorView, next: string) {
  const at = v.state.selection.main; if (!at.empty) return null;
  const line = v.state.doc.lineAt(at.head), m = /(^|[^\w."])([a-z_]+)$/i.exec(line.text.slice(0, at.head - line.from)), up = m && shout(m[2], next); if (!m || !up) return null;
  return /String|Comment|Quoted/.test(syntaxTree(v.state).resolveInner(at.head, -1).name) ? null : { from: at.head - m[2].length, to: at.head, insert: up };
}
/** Tables and columns of this quest, then SQL words. After "alias." only the columns of that table. */
function suggest(tables: Tables) {
  const all = words(tables), dotted = schemaCompletionSource({ dialect, schema: Object.fromEntries(Object.entries(tables).map(([t, x]) => [t, x.cols.map(([label, ty]) => ({ label, type: "column", detail: ty }))])) });
  return (c: CompletionContext) => {
    if (/String|Comment/.test(syntaxTree(c.state).resolveInner(c.pos, -1).name)) return null;
    if (c.matchBefore(/\w+\.\w*/)) return dotted(c);
    const w = c.matchBefore(/\w+/); return !w && !c.explicit || w && /^\d/.test(w.text) ? null : { from: w ? w.from : c.pos, options: all, validFor: /^\w*$/ };
  };
}
const LAG = 380;
/** Curses act here, inside the editor, so typing order, paste and undo keep working. */
export function Editor({ slot, curse, run, locked, tables }: { tables: Tables; slot: string; curse: string; run: () => void; locked: boolean }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | null>(null), cur = useRef(curse), runRef = useRef(run), slotRef = useRef(slot), states = useRef(new Map<string, EditorState>()), queue = useRef<(() => void)[]>([]), go = useGo(), [pos, setPos] = useState("Ln 1, Col 1");
  useEffect(() => { cur.current = curse; runRef.current = run; });
  const flush = useRef(() => { const q = queue.current.splice(0); q.forEach(f => f()); }).current;
  const lang = useRef(new Compartment()).current, tablesRef = useRef(tables), complete = () => autocompletion({ override: [suggest(tablesRef.current)], selectOnOpen: false, icons: false, interactionDelay: 0, maxRenderedOptions: 30, optionClass: c => "is-" + c.type });
  const make = (doc: string) => EditorState.create({ doc, extensions: [
    lineNumbers(), history(), drawSelection(), highlightActiveLine(), bracketMatching(), EditorView.lineWrapping, sql({ dialect }), lang.of(complete()), tooltips({ parent: document.body }), syntaxHighlighting(look), placeholder("Write your query here"),
    EditorState.changeFilter.of(tr => tr.newDoc.length <= 2000),
    EditorView.contentAttributes.of({ "aria-label": "Your SQL query", spellcheck: "false", autocapitalize: "off", autocorrect: "off" }),
    EditorView.inputHandler.of((v, from, to, text) => {
      const late = (f: () => void) => { queue.current.push(f); setTimeout(() => { const i = queue.current.indexOf(f); if (i >= 0) { queue.current.splice(i, 1); f(); } }, LAG); };
      if (cur.current === "slime" || queue.current.length) { late(() => v.dispatch(v.state.replaceSelection(text), { userEvent: "input.type", scrollIntoView: true })); return true; }
      if (cur.current === "mirror") { v.dispatch({ changes: { from, to, insert: text }, selection: EditorSelection.cursor(from), userEvent: "input.type" }); return true; }
      if (text === " " || text === "(") { const up = from === to ? capital(v, text) : null; if (up) { v.dispatch({ changes: [up, { from, insert: text }], selection: EditorSelection.cursor(from + 1), userEvent: "input.type", scrollIntoView: true }); return true; } }
      return false;
    }),
    Prec.highest(keymap.of([
      { key: "Tab", run: v => { if (completionStatus(v.state) !== "active") return false; if (selectedCompletionIndex(v.state) === null) moveCompletionSelection(true)(v); return acceptCompletion(v); } }, // Enter stays a new line until you pick with the arrows
      { key: "Escape", run: closeCompletion, stopPropagation: true },
      { key: "Enter", run: v => { if (cur.current === "slime" || cur.current === "mirror" || queue.current.length || selectedCompletionIndex(v.state) !== null) return false; const up = capital(v, " "); if (up) v.dispatch({ changes: up, userEvent: "input.type" }); return false; } },
      { key: "Mod-Enter", run: () => { runRef.current(); return true; } },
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
    const v = new EditorView({ parent: host.current!, state: make(store.getState().ui.text[slot] ?? "") }); view.current = v; v.focus(); void loadTidy();
    const off = onSig("steal", () => {
      flush(); const full: number[] = []; for (let i = 1; i <= v.state.doc.lines; i++) if (v.state.doc.line(i).text.trim()) full.push(i);
      if (full.length < 2) return; const l = v.state.doc.line(full[Math.floor(Math.random() * full.length)]);
      const from = l.to < v.state.doc.length ? l.from : Math.max(0, l.from - 1), to = l.to < v.state.doc.length ? l.to + 1 : l.to;
      v.dispatch({ changes: { from, to }, annotations: Transaction.addToHistory.of(false) }); // undo can't bring it back
    });
    const off2 = onSig("flush", flush), off3 = onSig("tidy", () => {
      const old = v.state.doc.toString(), text = tidy(old); closeCompletion(v); if (text === old || text.length > 2000) return;
      const left = old.slice(0, v.state.selection.main.head).replace(/\s/g, "").length; let n = 0, i = 0; while (i < text.length && n < left) if (/\S/.test(text[i++])) n++; // the cursor stays behind the same letter
      v.dispatch({ changes: { from: 0, to: old.length, insert: text }, selection: EditorSelection.cursor(i), userEvent: "input.format" });
    });
    return () => { off(); off2(); off3(); v.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { // each quest keeps its own text and undo history
    const v = view.current!; if (slotRef.current === slot) return; flush();
    states.current.set(slotRef.current, v.state); slotRef.current = slot; v.setState(states.current.get(slot) ?? make(store.getState().ui.text[slot] ?? "")); setPos(where(v.state)); v.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot]);
  useEffect(() => { tablesRef.current = tables; view.current!.dispatch({ effects: lang.reconfigure(complete()) }); }, [slot, tables]); // eslint-disable-line react-hooks/exhaustive-deps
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
