import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import type { BoardRow, Boss, Class, Deck, Ev, Game, Item, Match, Mode, Quest, Result, Run, StoryIntro } from "@/lib/types";

const g0: Game = { deck: { rarity: [], cards: [] }, board: {}, mine: 0, tale: null, skins: [], endless: false, online: false, items: [], bosses: [], classes: [], offset: 0, match: null, quests: [], questRound: 0, runs: [], last: [], answers: [], log: [], book: [], tries: {}, help: {}, solved: [] };
const game = createSlice({ name: "game", initialState: g0, reducers: {
  online: (s, a: PayloadAction<boolean>) => { s.online = a.payload; },
  hello: (s, a: PayloadAction<{ items: Item[]; bosses: Boss[]; classes: Class[]; now: number; story?: StoryIntro; skins?: string[]; endless?: boolean; deck?: Deck }>) => { s.deck = a.payload.deck ?? g0.deck; s.skins = a.payload.skins ?? []; s.endless = !!a.payload.endless; s.tale = a.payload.story ?? null; s.items = a.payload.items; s.bosses = a.payload.bosses; s.classes = a.payload.classes; s.offset = a.payload.now - Date.now(); },
  match: (s, a: PayloadAction<Match>) => { s.match = a.payload; s.offset = a.payload.now - Date.now(); },
  quests: (s, a: PayloadAction<{ round: number; quests: Quest[] }>) => { s.quests = a.payload.quests; s.questRound = a.payload.round; s.answers = []; },
  runs: (s, a: PayloadAction<{ runs: Game["runs"]; last: Game["last"] }>) => { s.runs = a.payload.runs; s.last = a.payload.last; },
  answers: (s, a: PayloadAction<string[]>) => { s.answers = a.payload; },
  log: (s, a: PayloadAction<Ev[]>) => { s.log = a.payload; },
  event: (s, a: PayloadAction<Ev>) => { s.log = [...s.log, a.payload].slice(-200); },
  board: (s, a: PayloadAction<{ level: string; rows: BoardRow[]; mine: number }>) => { s.board[a.payload.level] = a.payload.rows; if (a.payload.mine) s.mine = a.payload.mine; },
  book: (s, a: PayloadAction<Quest[]>) => { s.book = a.payload; },
  solved: (s, a: PayloadAction<string[]>) => { s.solved = [...new Set([...s.solved, ...a.payload])]; },
  tried: (s, a: PayloadAction<{ slug: string; result: Result }>) => { s.tries[a.payload.slug] = a.payload.result; },
  help: (s, a: PayloadAction<{ slug: string; kind: "hint" | "solution"; text: string }>) => { s.help[a.payload.slug] = { ...s.help[a.payload.slug], [a.payload.kind]: a.payload.text }; },
  gone: s => ({ ...g0, deck: s.deck, board: s.board, mine: s.mine, tale: s.tale, skins: s.skins, endless: s.endless, book: s.book, tries: s.tries, help: s.help, solved: s.solved, online: s.online, items: s.items, bosses: s.bosses, classes: s.classes, offset: s.offset }),
} });

export type ModalKind = "rules" | "join" | "pause" | "forfeit" | "leave" | "merchant" | null;
export type Toast = { id: number; art: string; title: string; text: string; tone: "me" | "foe" };
export type Step = "name" | "game" | "level";
type Ui = { pending: boolean; screen: "title" | "setup" | "practice"; slug: string; step: Step; flow: "create" | "join"; mode: Mode; modal: ModalKind; toasts: Toast[]; sound: boolean; music: boolean; q: number; name: string; avatar: string; level: string; code: string; text: Record<string, string> };
const u0: Ui = { pending: false, screen: "title", slug: "", step: "name", flow: "create", mode: "duel", modal: null, toasts: [], sound: true, music: true, q: 0, name: "", avatar: "warrior", level: "mixed", code: "", text: {} };
let tid = 0;
const ui = createSlice({ name: "ui", initialState: u0, reducers: {
  set: (s, a: PayloadAction<Partial<Omit<Ui, "toasts" | "text">>>) => { Object.assign(s, a.payload); },
  toast: { prepare: (t: Omit<Toast, "id">) => ({ payload: { ...t, id: ++tid } }), reducer: (s, a: PayloadAction<Toast>) => { s.toasts = [...s.toasts, a.payload].slice(-3); } },
  untoast: (s, a: PayloadAction<number>) => { s.toasts = s.toasts.filter(t => t.id !== a.payload); },
  type: (s, a: PayloadAction<{ key: string; text: string }>) => { s.text[a.payload.key] = a.payload.text; },
  wipe: s => { s.text = {}; s.q = 0; },
} });
export const G = game.actions, U = ui.actions;
export const store = configureStore({ reducer: { game: game.reducer, ui: ui.reducer }, middleware: d => d({ serializableCheck: false, immutableCheck: false }) });
export type Root = ReturnType<typeof store.getState>;
export const useApp = useSelector.withTypes<Root>();
export const useGo = useDispatch.withTypes<typeof store.dispatch>();

/** One choice per screen. Characters are picked in the waiting room. */
export const stepsOf = (u: { flow: string }): Step[] => u.flow === "join" ? ["name"] : ["name", "game", "level"];
export function stepBack() {
  const u = store.getState().ui, l = stepsOf(u), i = l.indexOf(u.step);
  store.dispatch(U.set(i > 0 ? { step: l[i - 1] } : { screen: "title" }));
}
