import { ART, PAL, wide, type Ctx } from "./sprites";
import { bossArt } from "./bosses";
/** Idle animation for everyone. The four poses are rest, stretch, lean and squash, and feet stay on the ground.
 *  Endless bosses draw their own poses in bosses.ts. The older 16 by 16 drawings are bent here, row by row. */
const W = 20, H = 19, OX = 2, OY = 3; // room around a 16 by 16 drawing
/** Rows that make up the head, for drawings where it does not end at row 8. */
const HEAD: Record<string, number> = { snaggle: 9, mossback: 8, ember: 9, dragon: 9, dragonking: 9, kraken: 9, orc: 9, golem: 7, bandit: 9, cook: 9, trickster: 9, scholar: 9, shieldbearer2: 7, bishop2: 8, king: 8 };
/** Wings, horns and claws on the outside flap: columns counted from the edge, first and last row. */
const FLAP: Record<string, [number, number, number]> = { ember: [4, 0, 9], dragon: [4, 1, 8], dragonking: [4, 0, 8], demon: [3, 0, 3], demonking: [3, 0, 4], guardian: [3, 0, 4], goblin: [2, 4, 6], cook: [2, 4, 6], elf: [2, 5, 7], darkelf: [2, 5, 7], orc: [2, 4, 6], trickster: [3, 0, 2], druid: [5, 0, 1], princess: [2, 9, 12], mogul: [2, 5, 7], snaggle: [2, 4, 7] };
/** Loose cloth or limbs below this row wave from side to side. */
const WAVE: Record<string, number> = { kraken: 10, courtesan: 14, princess: 14, necromancer: 14, druid: 14, king: 14, demonking: 13, hollow: 14, wizard: 14, scholar: 14, wizard2: 14, narrator: 14, bishop2: 14 };
/** Things held upright, from this column on. They rise and fall as one piece. */
const HELD: Record<string, number> = { wizard2: 12, shieldbearer2: 13 };
type Grid = string[][];
const blank = (): Grid => Array.from({ length: H }, () => Array(W).fill("."));
/** Eyes are dark dots with the same skin on both sides, or a glowing dot in a dark visor. */
function blink(a: string[][]) {
  for (let y = 4; y < 10; y++) for (let x = 2; x < 14; x++) {
    const c = a[y][x], l = a[y][x - 1], r = a[y][x + 1];
    if ("gyrw".includes(c) && l === "k" && r === "k") a[y][x] = "k";
    else if (c === "k" && l === r && l !== "k" && l !== "." && a[y + 1][x] === "k" && a[y + 1][x - 1] === l && a[y + 1][x + 1] === l) a[y][x] = l; // the lower half stays, as a closed lid
  }
}
function bend(id: string, f: number, shut: boolean): string[] {
  const a = ART[id].map(r => [...wide(r)]), o = blank(), n = a.length, head = HEAD[id] ?? 8, held = HELD[id] ?? 99, flap = FLAP[id], wave = WAVE[id] ?? 99, neck = Math.min(n - 3, head + 3);
  if (shut) blink(a);
  const up = f === 1 ? -1 : f === 3 ? 1 : 0, put = (x: number, y: number, c: string) => { if (c !== "." && o[y + OY]?.[x + OX] !== undefined) o[y + OY][x + OX] = c; };
  for (let y = n - 1; y >= 0; y--) {
    if (f === 3 && y === neck) continue; // squash: one row of the body folds away
    const top = y < neck || (f === 3 && y < neck), dy = top ? up : 0;
    for (let x = 0; x < 16; x++) {
      const c = a[y][x]; if (c === ".") continue;
      if (x >= held) { put(x, y + (f === 1 ? -1 : 0), c); if (f === 1 && y === n - 1) put(x, y, c); continue; }
      let dx = 0, ey = 0; const edge = Math.min(x, 15 - x), side = x < 8 ? -1 : 1;
      if (f === 2 && y < head) dx = 1; // lean: the head tips to one side
      if (y < 3 && !flap && f === 3) dx -= 1; // the tip of a hat comes after the head
      if (flap && edge < flap[0] && y >= flap[1] && y <= flap[2]) ey = [0, -1, 1, 0][f];
      if (y >= wave) dx += [0, 1, 0, -1][(f + (id === "kraken" ? (x >> 1) + y : 0)) % 4] * (y === n - 1 && id !== "kraken" ? 0 : 1);
      if (f === 3 && y > neck && y < n - 1 && edge < 5) dx += side; // squash: the body gets wider
      put(x + dx, y + dy + ey, c);
      if (f === 3 && y > neck && y < n - 1 && edge === 4) put(x, y, c);
      if (f === 1 && y === neck) put(x, y - 1, c); // stretch: one row of the body shows twice
    }
  }
  if (f === 3) for (let y = OY + neck; y < OY + n - 1; y++) for (let x = 1; x < W - 1; x++) if (o[y][x] === "." && o[y][x - 1] !== "." && o[y][x + 1] !== "." && o[y - 1][x] !== ".") o[y][x] = "k"; // close the seams
  return o.map(r => r.join(""));
}
const cache = new Map<string, string[]>();
/** One pose of any character. ox and oy say where the still drawing starts inside it. */
export function pose(id: string, f: number, shut = false): { art: string[]; ox: number; oy: number; size: number } {
  const b = bossArt(id, f, shut); if (b) return { art: b, ox: 0, oy: 0, size: 24 };
  const k = `${id}${f}${shut}`; let a = cache.get(k); if (!a) { a = bend(ART[id] ? id : "hero", f, shut); cache.set(k, a); }
  return { art: a, ox: OX, oy: OY, size: 16 };
}
const BEAT = .22;
/** The pose for a moment in time. seed keeps a group from moving like one person. */
export function idleAt(id: string, t: number, seed = 0, still = false) {
  if (still || id === "grave") return pose(id, 0);
  const u = t + seed * .37, slow = pose(id, 0).size === 24 ? BEAT * 1.15 : BEAT;
  return pose(id, Math.floor(u / slow) % 4, (u + seed) % 3.9 < .16);
}
/** Draws a character with its feet on y and its middle on x. s is the size of one pixel. */
export function drawIdle(c: Ctx, id: string, x: number, y: number, s: number, t: number, { seed = 0, still = false, flash = false } = {}) {
  const { art, ox, oy, size } = idleAt(id, t, seed, still), l = Math.round(x - size * s / 2 - ox * s), top = Math.round(y - size * s - oy * s);
  art.forEach((r, j) => { const b = Math.round(j * s), h = Math.round((j + 1) * s) - b; [...r].forEach((ch, i) => { if (ch === ".") return; const a = Math.round(i * s); c.fillStyle = flash ? "#fff" : PAL[ch]; c.fillRect(l + a, top + b, Math.round((i + 1) * s) - a, h); }); });
}
