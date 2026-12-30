import type { Mode } from "./types";
/* All help text lives here. Add a line to any list and it shows up in the game. */

/** Shown on the loading screen before a match, and between raid rooms. One random tip shows at a time. */
export const TIPS: Record<"all" | Mode, string[]> = {
  all: [
    "Ctrl + Enter runs your query without leaving the keyboard.",
    "Esc steps out of the editor, closes a window or goes back a screen.",
    "The Data tab shows every row you can query.",
    "The Expected tab shows what your query should return.",
    "Drag the bars between the panels to resize them.",
    "Row order only matters when the quest asks you to sort.",
    "Your query is also checked on hidden rows, so typing in the expected values won't work.",
  ],
  duel: [
    "Quests lose value every second. Clear the ones you know first.",
    "The first player to clear a quest gets 50 extra points.",
    "A wrong result costs 50 points. An error only costs 10.",
    "Holy Water washes away every curse on you.",
    "Point at an item to read what it does.",
  ],
  raid: [
    "A failed query costs no HP, so test your ideas. Only the clock is against you.",
    "Medium quests hit harder: 150 damage instead of 100.",
    "A bishop raises a fallen ally by clearing a quest.",
  ],
  story: [
    "No two runs are the same. The start, the roads and the people you meet are all random.",
    "Friends you make on the road can open new choices at the end.",
    "Pick who you help by the buff you need. A wizard loves a better skill, and a warrior loves harder hits.",
  ],
};

/** Raid tips that are only true for one kind of raid. */
const FIVE = ["The party heals fully between rooms, and fallen heroes wake up."];
const ENDLESS = [
  "Every boss asks two quests of its own first. After that it takes them from the whole quest book.",
  "You heal only half between bosses, so a bishop or a shield goes a long way.",
  "A boss does not come back until you have met all the others.",
  "Watch the speech bubbles. A boss that sweats or cries is almost beaten.",
];
/** The boss attack timer is not shown in battle, so this line tells players what to expect. */
export const bossTip = (name: string, seconds: number, hit: number) => `${name} attacks everyone every ${Math.round(seconds)} seconds for ${hit} HP.`;

/** The full rules, opened from the waiting room and the battle menu. */
export const RULES: Record<Mode, { title: string; lines: string[] }> = {
  duel: { title: "How scoring works", lines: [
    "Each quest is one SQL query. They are worth 200, 300, 400, 500 and 600 points.",
    "A quest loses value every second, down to 40% at the end.",
    "The first player to clear a quest gets +50.",
    "A wrong result costs 50. An error costs 10. Empty runs are free.",
    "You earn gold over time and for each clear. Spend it on items to help yourself or curse your rival.",
    "Your query is also checked on hidden rows, so copying the expected values won't work.",
  ] },
  raid: { title: "How the raid works", lines: [
    "Five rooms, five bosses. Each quest you clear is one strike: 100 damage for easy, 150 for medium.",
    "The boss attacks everyone on a timer. Beat it before the whole party falls.",
    "A wrong result or an error costs no HP, only time.",
    "The party heals fully between rooms, and fallen heroes wake up.",
    "Fight alone or with up to two friends. Bosses get more HP for each friend.",
  ] },
  story: { title: "How the story works", lines: [
    "Your main quest is to reach the Demon King and beat him. It takes four days to get there.",
    "Every day you choose a road, and someone on it who needs you. Each choice shows who it is and what they can do for you.",
    "Everyone has a problem that only SQL can solve. The party solves it together. Any correct answer counts, and wrong answers cost nothing.",
    "If you help someone, they give the party a buff: more HP, harder hits, better skills or a weaker Demon King.",
    "Some choices go to a vote. More than half wins, and the dice settle a tie. Others belong to one player, and the turn moves around.",
    "A choice with a percentage is a roll of a 20-sided die. Characters who are good at it add 4.",
    "At 0 HP a character has fallen. If everyone falls, the story ends early. You all heal a little every morning.",
    "The last battle works like a boss raid. Your friends decide how the story can end.",
  ] },
};

/** The rules of an endless raid. */
export const ENDLESS_RULES = { title: "How endless works", lines: [
  "A random boss waits in every room. There is no last one: see how many you can beat before the party falls.",
  "Each quest you clear is one strike: 100 damage for easy, 150 for medium.",
  "Every boss is stronger than the one before. It has more HP, hits harder and attacks more often.",
  "The party heals half between bosses, and fallen heroes wake up with less HP.",
  "A wrong result or an error costs no HP, only time.",
  "Fight alone or with up to two friends. Bosses get more HP for each friend.",
] };

/** One random tip that is not the one shown last. `extra` joins the draw, such as a line about the next boss. */
let shown = "";
export function randomTip(mode: Mode, extra: string[] = [], endless = false): string {
  const l = [...extra, ...TIPS[mode], ...(mode === "raid" ? (endless ? ENDLESS : FIVE) : []), ...TIPS.all].filter(t => t !== shown);
  return shown = l[Math.floor(Math.random() * l.length)];
}
