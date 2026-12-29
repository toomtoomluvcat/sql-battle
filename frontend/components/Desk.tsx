"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { signal } from "@/lib/fx";
import type { Quest, Result } from "@/lib/types";
import { Brief, Grid, Rows, Tables, Why } from "./Battle";
import { Editor } from "./Editor";
import { useSplits } from "./splits";
const VERDICT: Record<string, string> = { correct: "Correct", wrong: "Wrong result", error: "Error", fault: "Not counted" };
/** One quest and its editor, without scores or a clock. Practice and story mode both use it. */
export function Desk({ quest, slot, res, run, bar, end, next, help, number = "", note = "", curse = "", busy = false }: { quest: Quest; slot: string; res?: Result | null; run: () => void; bar: ReactNode; end?: ReactNode; next?: ReactNode; help?: ReactNode; number?: string; note?: string; curse?: string; busy?: boolean }) {
  const [view, setView] = useState<"desc" | "data">("desc"), [out, setOut] = useState<"exp" | "res">("exp"), { cols, rows, lc, rt, split } = useSplits();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setView("desc"); setOut(res ? "res" : "exp"); }, [slot]);
  const go = () => { if (busy) return; signal("flush"); setOut("res"); run(); };
  return <><div className="bar">{bar}<button className="btn" id="run" disabled={busy} onClick={go}>{busy ? "Running" : "Run query"}</button><div className="row end"><span className="keys"><kbd>Ctrl</kbd> <kbd>Enter</kbd></span>{end}</div></div>
    <div className="lc" ref={lc} style={{ "--c": cols + "%" } as CSSProperties}>
      <section className="pane"><div className="ph" role="tablist" aria-label="Quest details">{([["desc", "Description"], ["data", "Data"]] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}>{t}</button>)}</div>
        <div className="pb">{view === "data" ? <Rows quest={quest} /> : <><div className="row between"><h3>{number}{quest.title}</h3><b>{note}</b></div><div className="row tags"><span>{quest.level === "easy" ? "Easy" : "Medium"}</span><span>{quest.skill}</span></div><Brief quest={quest} /><Tables quest={quest} /><h4>Example output</h4><Grid t={quest.expected} max={3} /><Why quest={quest} />{help}</>}</div></section>
      <div {...split("c")} />
      <div className="right" ref={rt} style={{ "--r": rows + "%" } as CSSProperties}>
        <section className="pane dark"><div className="ph"><span>Code</span><small>PostgreSQL</small></div><Editor slot={slot} curse={curse} run={go} locked /></section>
        <div {...split("r")} />
        <section className="pane"><div className="ph" role="tablist" aria-label="Output"><button role="tab" aria-selected={out === "exp"} onClick={() => setOut("exp")}>Expected</button><button role="tab" aria-selected={out === "res"} onClick={() => setOut("res")}>Result</button></div>
          <div className={"pb out" + (out === "res" && res && res.kind !== "correct" ? " bad" : "")} aria-live="polite">{out === "exp" ? <Grid t={quest.expected} /> : !res ? <div className="empty">Run your query to see the result</div> : <><h3>{VERDICT[res.kind]}</h3>{res.message && <p className="msg">{res.message}</p>}{res.kind === "correct" && next}{res.table && <Grid t={res.table} />}</>}</div></section></div></div></>;
}
