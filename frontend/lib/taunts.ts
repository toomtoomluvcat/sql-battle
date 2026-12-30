/** When the boss makes fun of the party, and with which bubbles (icons of emotes.ts). Nothing shows between these moments. */
import { any, feel, feels } from "./fx";
export const TAUNTS = {
  wrong: ["clown", "trash", "thumb", "lol", "roll", "laugh"], // a query failed
  strike: ["meh", "roll", "tongue", "anger", "alert"], // the boss was hit
  bosshit: ["lol", "bottle", "tongue", "laugh", "cool"], // the boss hit somebody
  dodge: ["meh", "roll", "ask"],
  slow: ["snail", "popcorn", "sleep", "bottle"], // nobody has run anything for a while
  lowhero: ["bottle", "popcorn", "skull", "tongue"], // your HP is low
  lowboss: ["sweat", "tear", "alert"], // the boss is close to losing, and stops laughing
  down: ["thumb", "lol", "trash", "skull"],
  raise: ["roll", "anger", "meh"],
  random: ["tongue", "snail", "clown", "popcorn", "meh", "lol"],
} satisfies Record<string, string[]>;
export type Taunt = keyof typeof TAUNTS;
/** The share of the times that a bubble shows. The others always do. */
const CHANCE: Partial<Record<Taunt, number>> = { wrong: .85, strike: .7, bosshit: .75 };
const LOUD: Taunt[] = ["down", "lowhero", "lowboss"], GAP = 3.2, SLOW = 40;
const now = () => performance.now() / 1000;
let acted = 0, quiet = 0;
/** Shows a bubble, unless one is still up. It never shows the same icon twice in a row. */
export function taunt(k: Taunt, wait = 0) {
  if (!LOUD.includes(k) && (now() - feels.t < GAP || Math.random() > (CHANCE[k] ?? 1))) return;
  feel(any(TAUNTS[k].filter(x => x !== feels.icon)), wait); quiet = 0;
}
/** Somebody ran a query, so nobody is slow right now. */
export const busy = () => { acted = now(); };
/** Call it every second in a fight. It mocks slow players, and now and then it mocks for no reason. */
export function idleTaunt(own: string[]) {
  quiet ||= 22 + Math.random() * 20;
  if (now() - feels.t < quiet) return;
  if (now() - acted > SLOW) taunt("slow"); else if (Math.random() < .3) { feel(any(own)); quiet = 0; } else taunt("random");
}
