import type { Ev, Game } from "./types";
/** What each class adds to a strike, for the log line. */
const EXTRA: Record<string, string> = { bishop: " and healed the party", shieldbearer: " and shielded the party", wizard: " and slowed its next attack" };
/** One plain line for the Logs tab, or null for events that don't belong in it. */
export function logLine(e: Ev, g: Game): { text: string; tone: "me" | "foe" | "boss" } | null {
  const m = g.match; if (!m) return null;
  const me = e.seat === m.seat, tone = me ? "me" : "foe", who = me ? "You" : e.name, item = g.items.find(i => i.id === e.item)?.name, foe = m.players.find((_, i) => i !== e.seat), rival = foe ? (me ? foe.name : "you") : "", d = Math.abs(e.delta ?? 0), q = (e.q ?? 0) + 1;
  const curse = g.items.find(i => i.id === e.item)?.kind === "curse";
  const card = (id?: string) => g.deck.cards.find(c => c.id === id)?.name ?? "a card", helped = [...new Set(e.fx ?? [])].filter(x => x !== "twice").map(card), double = m.mode === "endless" ? e.fx?.includes("twice") : e.first;
  switch (e.kind) {
    case "took": return { tone, text: `${who} took ${card(e.card)}${e.why === "time" ? " by chance, because time ran out" : ""}` };
    case "spark": return { tone, text: `${me ? "Your" : `${e.name}'s`} ${card(e.card)} hit the boss for ${d}` };
    case "rise": return { tone, text: `${who} rose again with ${card(e.card)}` };
    case "spared": return { tone, text: `The boss spared ${me ? "you" : e.name} because of ${card(e.card)}` };
    case "storysolve": return { tone, text: `${who} solved ${e.quest}` };
    case "strike": return { tone, text: `${who} solved ${e.quest}, hit the boss for ${d}${double ? " with a double strike" : ""}${helped.length ? ` with ${helped.join(" and ")}` : ""}${EXTRA[m.players[e.seat]?.class] ?? ""}` };
    case "bosshit": return { tone: "boss", text: `The boss attacked ${m.players.length > 1 ? (e.targets ?? []).map(i => i === m.seat ? "you" : m.players[i]?.name).join(", ") : "you"} for ${d}` };
    case "dodge": return { tone, text: `${who} dodged the boss attack` };
    case "failed": return { tone, text: `${who} ran a query with ${e.why === "error" ? "an error" : "the wrong result"}` };
    case "down": return { tone: "boss", text: `${who} fell` };
    case "raise": return { tone, text: `${who} raised ${e.who}` };
    case "bossdown": return { tone, text: `${e.who} was defeated` };
    case "cleared": return { tone, text: `${who} cleared quest ${q} for ${d} points${e.first ? ", first to clear it" : ""}` };
    case "missed": return { tone, text: d ? `${who} missed on quest ${q} and lost ${d} points` : `${who} missed on quest ${q}, no points lost` };
    case "item": return { tone, text: `${who} used ${item}${curse ? ` on ${rival}` : ""}` };
    case "blocked": return { tone, text: `${who} used ${item}, but ${me ? `${rival}'s` : "your"} shield blocked it` };
    case "away": return { tone, text: `${who} lost connection` };
    case "back": return { tone, text: `${who} came back` };
    case "left": return { tone, text: `${who} left` };
    default: return null;
  }
}
