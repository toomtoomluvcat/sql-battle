import { useRef, useState, type KeyboardEvent, type PointerEvent as PE } from "react";
/** Two draggable bars: "c" between the columns, "r" between the rows. Arrow keys move them too. */
export function useSplits() {
  const [cols, setCols] = useState(44), [rows, setRows] = useState(56), lc = useRef<HTMLDivElement>(null), rt = useRef<HTMLDivElement>(null);
  const split = (k: "c" | "r") => {
    const set = (v: number) => (k === "c" ? setCols : setRows)(Math.max(25, Math.min(72, v)));
    return { role: "separator", tabIndex: 0, className: "split " + (k === "c" ? "v" : "h"), "aria-orientation": (k === "c" ? "vertical" : "horizontal") as "vertical" | "horizontal", "aria-valuenow": Math.round(k === "c" ? cols : rows), "aria-label": k === "c" ? "Resize quest panel" : "Resize code panel",
      onPointerDown: (e: PE) => e.currentTarget.setPointerCapture(e.pointerId),
      onPointerMove: (e: PE) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const b = (k === "c" ? lc : rt).current!.getBoundingClientRect(); set(k === "c" ? (e.clientX - b.left) / b.width * 100 : (e.clientY - b.top) / b.height * 100); },
      onKeyDown: (e: KeyboardEvent) => { const d = ({ ArrowLeft: -3, ArrowUp: -3, ArrowRight: 3, ArrowDown: 3 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); set((k === "c" ? cols : rows) + d); } } };
  };
  return { cols, rows, lc, rt, split };
}
