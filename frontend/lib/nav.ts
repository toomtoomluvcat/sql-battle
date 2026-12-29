/** Arrow keys move to the nearest control. Inside the code editor they move the caret as usual. */
import { stepBack, store, U } from "@/store";
import { SFX, burst } from "./fx";
const DIR: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const list = (r: Element) => [...r.querySelectorAll<HTMLElement>("button:not(:disabled),input")].filter(x => x.offsetParent);
const focusFirst = (s: Element) => (s.querySelector<HTMLElement>("[data-first]:not(:disabled)") ?? list(s)[0])?.focus();
export function bindNav() {
  const key = (e: KeyboardEvent) => {
    const modal = document.querySelector("[data-modal]"), a = document.activeElement as HTMLElement, inCode = !!a.closest?.(".cm-editor"), s = store.getState();
    if (e.key === "Escape") {
      if (e.defaultPrevented) return;
      if (modal) store.dispatch(U.set({ modal: null }));
      else if (inCode) document.getElementById("run")?.focus();
      else if (s.game.match && s.game.match.phase !== "lobby" && s.game.match.phase !== "done") store.dispatch(U.set({ modal: "pause" }));
      else if (s.game.match) store.dispatch(U.set({ modal: "leave" }));
      else if (s.ui.screen === "setup") stepBack();
      else if (s.ui.screen === "practice") store.dispatch(U.set(s.ui.slug ? { slug: "" } : { screen: "title" }));
      return;
    }
    if (modal && e.key === "Tab") { const f = list(modal), i = f.indexOf(a); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); return; }
    const d = DIR[e.key]; if (!d || e.ctrlKey || e.altKey || e.metaKey || inCode || (a.tagName === "INPUT" && d[0]) || a.getAttribute?.("role") === "separator") return;
    const scope = modal ?? document.querySelector("main"); if (!scope) return;
    e.preventDefault(); if (!scope.contains(a)) return focusFirst(scope);
    const all = list(scope), menu = a.closest(".menu"); let to: HTMLElement | undefined;
    if ((menu || modal) && d[1]) { const l = modal ? all : list(menu!); to = l[(l.indexOf(a) + d[1] + l.length) % l.length]; }
    else {
      const p = a.getBoundingClientRect(); let best = 1e9;
      for (const x of all) {
        if (x === a) continue; const q = x.getBoundingClientRect();
        const f = d[0] ? (d[0] > 0 ? q.left - p.right : p.left - q.right) : (d[1] > 0 ? q.top - p.bottom : p.top - q.bottom); if (f < -6) continue;
        const off = d[0] ? Math.max(0, q.top - p.bottom, p.top - q.bottom) : Math.max(0, q.left - p.right, p.left - q.right);
        const v = Math.max(f, 0) + off * 4 + Math.abs(d[0] ? q.top - p.top : q.left - p.left) * .2; if (v < best) { best = v; to = x; }
      }
    }
    if (to) { to.focus(); to.scrollIntoView({ block: "nearest", inline: "nearest" }); if (to.getAttribute("role") === "radio") to.click(); SFX.move(); }
  };
  const down = (e: PointerEvent) => { burst(e.clientX, e.clientY); SFX.click(); };
  const click = (e: MouseEvent) => { const b = (e.target as Element).closest?.("button"); if (b && e.detail === 0 && b.getAttribute("role") !== "radio") { const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2); SFX.click(); } };
  const over = (e: MouseEvent) => { const b = (e.target as Element).closest?.<HTMLElement>(".menu button"); if (b && document.activeElement?.tagName !== "INPUT") b.focus(); };
  addEventListener("keydown", key); addEventListener("pointerdown", down, true); addEventListener("click", click, true); addEventListener("mouseover", over);
  return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", down, true); removeEventListener("click", click, true); removeEventListener("mouseover", over); };
}
