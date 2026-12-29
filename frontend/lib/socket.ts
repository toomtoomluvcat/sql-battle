import { G, U, store } from "@/store";
import { SFX, burst, shoot, signal } from "./fx";
import type { Ev, Msg } from "./types";
let ws: WebSocket | null = null, tries = 0, started = false, waiting: string | null = null;
const seat = { get: () => { try { return JSON.parse(sessionStorage.getItem("seat") ?? "null") as { token: string; code: string } | null; } catch { return null; } }, set: (v: unknown) => { try { if (v) sessionStorage.setItem("seat", JSON.stringify(v)); else sessionStorage.removeItem("seat"); } catch { /* private mode */ } } };
export function send(t: string, data: object = {}) {
  if (ws?.readyState === 1) { ws.send(JSON.stringify({ t, ...data })); return true; }
  if (t === "create" || t === "join") waiting = JSON.stringify({ t, ...data }); // sent as soon as the connection opens
  say("hero", "Not connected", "Trying to reach the server again", "foe"); return false;
}
export const say = (art: string, title: string, text: string, tone: "me" | "foe") => {
  const a = store.dispatch(U.toast({ art, title, text, tone })); setTimeout(() => store.dispatch(U.untoast(a.payload.id)), 4500);
};
export function connect() {
  if (started) return; started = true;
  const open = () => {
    const url = process.env.NEXT_PUBLIC_WS ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    ws = new WebSocket(url);
    ws.onopen = () => { tries = 0; store.dispatch(G.online(true)); const s = seat.get(); if (s) send("resume", s); else if (waiting) ws!.send(waiting); waiting = null; };
    ws.onmessage = e => handle(JSON.parse(e.data as string) as Msg);
    ws.onclose = () => { store.dispatch(G.online(false)); setTimeout(open, Math.min(5000, 400 * 2 ** tries++)); };
  };
  open();
}
function handle(m: Msg) {
  const d = store.dispatch;
  switch (m.t) {
    case "hello": d(G.hello(m)); break;
    case "joined": seat.set({ token: m.token, code: m.code }); d(U.set({ modal: null })); break;
    case "gone": seat.set(null); d(G.gone()); d(U.wipe()); d(U.set({ screen: "title", modal: null })); break;
    case "state": {
      const old = store.getState().game.match?.phase; d(G.match(m));
      if (old && old !== m.phase) { if (m.phase === "rest") signal("flush"); d(U.set({ modal: null })); if (m.phase === "done") { signal("flush"); (m.winner === m.seat || m.raid.won ? SFX.good : SFX.foe)(); } }
      break;
    }
    case "quests": if (store.getState().game.questRound !== m.round) d(U.wipe()); d(G.quests(m)); break;
    case "runs": d(G.runs({ runs: m.runs, last: m.last })); break;
    case "answers": d(G.answers(m.answers)); break;
    case "book": d(G.book(m.quests)); break;
    case "help": d(G.help(m)); break;
    case "tried":
      d(G.tried(m)); if (m.result.kind !== "correct") { SFX.bad(); break; }
      SFX.good(); burst(innerWidth * .7, innerHeight * .45, 30); d(G.solved([m.slug]));
      try { localStorage.setItem("solved", JSON.stringify(store.getState().game.solved)); } catch { /* private mode */ } break;
    case "error": say(store.getState().ui.avatar, m.message, "", "foe"); SFX.bad(); break;
    case "log": d(G.log(m.events)); break;
    case "event": d(G.event(m)); event(m);
  }
}
const n = (v?: number) => (v && v > 0 ? "+" : "") + (v ?? 0) + " points";
function event(e: Ev) {
  const s = store.getState().game, me = e.seat === s.match?.seat, tone = me ? "me" : "foe", who = me ? "You" : e.name;
  const item = s.items.find(i => i.id === e.item), foe = s.match?.players.find((_, i) => i !== e.seat)?.name ?? "";
  switch (e.kind) {
    case "strike": shoot(e.seat, 9); SFX.good(); if (me) burst(innerWidth * .7, innerHeight * .45, 30); say(e.avatar, `${who} hit the boss for ${e.delta}`, e.first ? "Quick hands: two strikes at once" : me ? "" : `Solved ${e.quest}`, tone); break;
    case "bosshit": e.targets?.forEach(x => shoot(9, x)); SFX.bad(); break;
    case "failed": if (me) SFX.bad(); break;
    case "dodge": say(e.avatar, me ? "You dodge the boss" : `${e.name} dodged the boss`, "Quick hands", tone); break;
    case "down": SFX.foe(); say(e.avatar, me ? "You have fallen" : `${e.name} has fallen`, "A bishop can raise them. Everyone wakes in the next room.", "foe"); break;
    case "raise": SFX.open(); say(e.avatar, `${who} raised ${e.who}`, "Healing hymn", tone); break;
    case "bossdown": SFX.good(); break;
    case "cleared":
      shoot(e.seat); (me ? SFX.good : SFX.foe)();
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
