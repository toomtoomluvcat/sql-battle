"use client";
import { useEffect, useState } from "react";
import { send } from "@/lib/socket";
import { useApp } from "@/store";
import { LEVELS } from "@/lib/types";
import { Sprite, clock } from "./Bits";
/** The ten best endless runs of each difficulty. The run that just ended is marked. full always shows ten places. */
export function Board({ start, full = false }: { start: string; full?: boolean }) {
  const [level, setLevel] = useState(start), rows = useApp(s => s.game.board[level]), mine = useApp(s => s.game.mine), online = useApp(s => s.game.online && s.game.endless);
  const latest = useApp(s => Object.keys(s.game.board).find(l => s.game.board[l].some(r => r.id === s.game.mine))); // your last run opens its own difficulty
  useEffect(() => { if (latest) setLevel(latest); }, [latest]);
  useEffect(() => { if (online) send("board", { level }); }, [level, online]);
  return <div className="board"><div className="row" role="group" aria-label="Difficulty">{LEVELS.map(([id, name]) => <button key={id} type="button" className="tab" aria-pressed={level === id} onClick={() => setLevel(id)}>{name}</button>)}</div>
    {!rows && !full ? <p>Opening the board</p> : !rows?.length && !full ? <p>Nobody has beaten a boss on this level yet. You could be the first.</p> :
      <div className="scroll"><table><thead><tr><th className="num">Place</th><th>Heroes</th><th className="num">Bosses</th><th className="num">Time</th></tr></thead><tbody>{(rows ?? []).map((r, i) => <tr key={r.id} className={r.id === mine ? "mine" : ""}><td className="num">{i + 1}</td><td><span className="who">{r.looks.map((l, k) => <Sprite key={k} id={l} />)}<span>{r.names.join(", ")}{r.id === mine ? " (this run)" : ""}</span></span></td><td className="num"><b>{r.beaten}</b></td><td className="num">{clock(r.secs)}</td></tr>)}{full && Array.from({ length: Math.max(0, 10 - (rows?.length ?? 0)) }, (_, i) => <tr key={"free" + i} className="free"><td className="num">{(rows?.length ?? 0) + i + 1}</td><td><span className="who">Nobody yet</span></td><td className="num">0</td><td className="num">0:00</td></tr>)}</tbody></table></div>}</div>;
}
