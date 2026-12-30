import { G, U, store } from "@/store";
import { SFX, burst, feel, pops, shoot, signal } from "./fx";
import { act } from "./moves";
import { busy, taunt } from "./taunts";
import { keepBest } from "./best";
import type { Ev, Msg } from "./types";
let ws: WebSocket | null = null, tries = 0, started = false, waiting: string | null = null, answer: ReturnType<typeof setTimeout> | undefined;
const seat = { get: () => { try { return JSON.parse(sessionStorage.getItem("seat") ?? "null") as { token: string; code: string } | null; } catch { return null; } }, set: (v: unknown) => { try { if (v) sessionStorage.setItem("seat", JSON.stringify(v)); else sessionStorage.removeItem("seat"); } catch { /* private mode */ } } };
/** Creating and joining survive a bad connection: the request is kept and repeated until the server answers. */
function deliver() {
  clearTimeout(answer); if (!waiting || ws?.readyState !== 1) return;
  ws.send(waiting); answer = setTimeout(() => ws?.onclose?.(new CloseEvent("close")), 7000); // no answer: the link is dead, so open a new one
}
function settled() { waiting = null; clearTimeout(answer); store.dispatch(U.set({ pending: false })); }
export function cancelPending() { if (waiting) settled(); }
export function send(t: string, data: object = {}) {
  if (t === "create" || t === "join") { waiting = JSON.stringify({ t, ...data }); store.dispatch(U.set({ pending: true })); deliver(); return true; }
  if (ws?.readyState === 1) { ws.send(JSON.stringify({ t, ...data })); return true; }
  say("hero", "Not connected", "Trying to reach the server again", "foe"); return false;
}
export const say = (art: string, title: string, text: string, tone: "me" | "foe") => {
  const a = store.dispatch(U.toast({ art, title, text, tone })); setTimeout(() => store.dispatch(U.untoast(a.payload.id)), 4500);
};
export function connect() {
  if (started) return; started = true;
  const open = () => {
    const url = process.env.NEXT_PUBLIC_WS ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    const w = ws = new WebSocket(url); let beat: ReturnType<typeof setInterval> | undefined, heard = Date.now(), over = false;
    const end = () => { if (over) return; over = true; clearInterval(beat); clearTimeout(slow); clearTimeout(answer); w.onmessage = null; w.close(); store.dispatch(G.online(false)); setTimeout(open, Math.min(4000, 400 * 2 ** tries++)); };
    const slow = setTimeout(end, 8000); // a stuck attempt would otherwise hang for minutes
    w.onopen = () => { if (over) return; clearTimeout(slow); tries = 0; store.dispatch(G.online(true)); const s = seat.get(); if (s) send("resume", s); else deliver(); };
    w.onmessage = e => {
      const m = JSON.parse(e.data as string) as Msg; heard = Date.now();
      if (m.t === "hello" && m.ping) beat = setInterval(() => { if (Date.now() - heard > 14000) end(); else if (w.readyState === 1) w.send('{"t":"ping"}'); }, 5000);
      if (m.t !== "pong") handle(m);
    };
    w.onclose = end;
  };
  open();
}
function handle(m: Msg) {
  const d = store.dispatch;
  switch (m.t) {
    case "hello": d(G.hello(m)); break;
    case "joined": settled(); seat.set({ token: m.token, code: m.code }); d(U.set({ modal: null })); break;
    case "gone": seat.set(null); d(G.gone()); if (waiting) { deliver(); break; } d(U.wipe()); d(U.set({ screen: "title", modal: null })); break;
    case "state": {
      const old = store.getState().game.match?.phase; d(G.match(m));
      if (old && old !== m.phase) { if (m.phase === "rest") signal("flush"); if (m.phase === "draft") SFX.open(); d(U.set({ modal: null })); if (m.phase !== "battle") store.getState().ui.toasts.forEach(t => d(U.untoast(t.id))); if (m.phase === "done") { signal("flush"); if (m.mode === "endless") keepBest(m.level, m.raid.past?.length ?? 0); (m.winner === m.seat || m.raid.won || m.raid.past?.length ? SFX.good : SFX.foe)(); } }
      break;
    }
    case "quests": if (store.getState().game.questRound !== m.round) d(U.wipe()); d(G.quests(m)); break;
    case "runs": d(G.runs({ runs: m.runs, last: m.last })); break;
    case "answers": d(G.answers(m.answers)); break;
    case "board": d(G.board(m)); break;
    case "book": d(G.book(m.tables ? m.quests.map(q => ({ ...q, tables: Object.fromEntries(q.order.map(t => [t, m.tables![t]])) })) : m.quests)); break;
    case "help": d(G.help(m)); break;
    case "tried":
      d(G.tried(m)); if (m.result.kind !== "correct") { SFX.bad(); break; }
      SFX.good(); burst(innerWidth * .7, innerHeight * .45, 30); d(G.solved([m.slug]));
      try { localStorage.setItem("solved", JSON.stringify(store.getState().game.solved)); } catch { /* private mode */ } break;
    case "error": if (waiting) settled(); say(store.getState().ui.avatar, m.message, "", "foe"); SFX.bad(); break;
    case "log": d(G.log(m.events)); break;
    case "event": d(G.event(m)); event(m);
  }
}
const cardName = (id?: string) => store.getState().game.deck.cards.find(c => c.id === id)?.name ?? "";
const n = (v?: number) => (v && v > 0 ? "+" : "") + (v ?? 0) + " points";
function event(e: Ev) {
  const s = store.getState().game, me = e.seat === s.match?.seat, tone = me ? "me" : "foe", who = me ? "You" : e.name;
  const item = s.items.find(i => i.id === e.item), foe = s.match?.players.find((_, i) => i !== e.seat)?.name ?? "";
  switch (e.kind) {
    case "strike": act(e.seat, "attack"); busy(); taunt("strike", 1); SFX.good(); if (me) burst(innerWidth * .7, innerHeight * .45, 30); pops.push({ n: e.delta ?? 0, big: !!e.first, t: performance.now() / 1000 + (/^(wizard|bishop)/.test(e.avatar) ? .95 : .68) }); break;
    case "bosshit": taunt("bosshit", .4); e.targets?.forEach(x => { shoot(9, x); act(x, "hit"); }); SFX.bad(); break;
    case "spark": pops.push({ n: e.delta ?? 0, big: false, t: performance.now() / 1000 + .1 }); break;
    case "rise": act(e.seat, "cheer"); SFX.open(); say(e.avatar, me ? "You rise again" : `${e.name} rises again`, cardName(e.card), tone); break;
    case "spared": shoot(9, e.seat); act(e.seat, "dodge"); say(e.avatar, me ? "The boss spares you" : `The boss spares ${e.name}`, cardName(e.card), tone); break;
    case "failed": busy(); taunt("wrong"); if (me) SFX.bad(); break;
    case "storysolve": SFX.good(); burst(innerWidth * .5, innerHeight * .45, 30); say(e.avatar, `${who} solved ${e.quest}`, "", tone); break;
    case "dodge": shoot(9, e.seat); act(e.seat, "dodge"); taunt("dodge", .2); say(e.avatar, me ? "You dodge the boss" : `${e.name} dodged the boss`, "", tone); break;
    case "down": act(e.seat, "fall"); taunt("down", .4); SFX.foe(); say(e.avatar, me ? "You have fallen" : `${e.name} has fallen`, "A bishop can raise them. Or you wake when the boss is beaten.", "foe"); break;
    case "raise": s.match?.players.forEach((p, i) => { if (p.name === e.who) act(i, "cheer"); }); taunt("raise", .4); SFX.open(); say(e.avatar, `${who} raised ${e.who}`, "Healing hymn", tone); break;
    case "bossdown": s.match?.players.forEach((_, i) => act(i, "cheer", 1.5)); feel("tear"); SFX.good(); break;
    case "cleared":
      act(e.seat, "attack"); if (s.match && s.match.players.length > 1) act(1 - e.seat, "hit", .55); (me ? SFX.good : SFX.foe)();
      if (me) burst(innerWidth * .7, innerHeight * .45, 30);
      say(e.avatar, `${who} cleared quest ${e.q! + 1}`, n(e.delta) + (e.first ? ", first to clear" : ""), tone); break;
    case "missed": if (me) SFX.bad(); else say(e.avatar, `${who} missed on quest ${e.q! + 1}`, n(e.delta), tone); break;
    case "item":
      if (item?.kind === "curse") { shoot(e.seat); SFX.curse(); say(e.item!, me ? `You used ${item.name} on ${foe}` : `${e.name} used ${item.name}`, me ? "" : item.desc.replace(/Rival's/, "Your").replace(/the rival's/, "your").replace("They", "You"), tone); if (!me && e.item === "pickpocket") signal("steal"); }
      else if (item) { SFX.open(); say(e.item!, me ? item.name : `${e.name} used ${item.name}`, me ? item.desc : "", tone); }
      break;
    case "blocked": SFX.curse(); say("aegis", me ? `${foe}'s shield blocked your curse` : `Your shield blocked ${item?.name}`, "", tone); break;
    case "joined": if (store.getState().game.match && !me) { SFX.open(); say(e.avatar, `${e.name} joined the room`, "Everyone picks a character, then the host starts", tone); } break;
    case "away": if (!me) say(e.avatar, `${e.name} lost connection`, "They have 60 seconds to return", tone); break;
    case "back": if (!me) say(e.avatar, `${e.name} is back`, "", tone); break;
    case "left": if (!me) say(e.avatar, `${e.name} left`, "", tone); break;
    case "again": if (!me) say(e.avatar, `${e.name} opened a new round`, "Pick your character", tone);
  }
}
