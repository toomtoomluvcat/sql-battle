/** Attack, hit, hurt and idle animations for the playable characters. The foe is on the right.
   A pose bends the 16 by 16 drawing: shear leans it, crouch folds the legs, the head can hang. Weapons are small maps turned around the hand. */
import { ART, PAL, wide, type Ctx } from "./sprites";
import { LOOKS, type Animation, type Style } from "./skins";
import { drawIdle } from "./idle";
import { acts, calm, typedAt, type Act } from "./fx";
type R = (f: string, x: number, y: number, w: number, h: number) => void;
type Tool = { name?: string; hx: number; hy: number; a: number };
type Pose = { shear?: number; crouch?: number; hdx?: number; hdy?: number; stride?: number; step?: number; shut?: boolean; rot?: number; tint?: string; tool?: Tool | null; shield?: [number, number] | null };
type Frame = { x?: number; y?: number; p?: Pose; fx?: (R: R, x: number, y: number) => void; ghosts?: number[]; flash?: boolean; grave?: boolean };
type Move = { len: number; hit?: number; hit2?: number; f: (u: number, d: number, t: number, id: string, dodge?: boolean) => Frame };
const rows = (s: string) => s.trim().split(/\s+/);
const STICK = [".khk.", ".khk.", ".khk.", ".khk.", ".khk.", ".khk.", ".khk.", ".khk.", "..k.."];
const TOOL: Record<string, { m: string[]; px: number; py: number }> = {
  none: { m: [], px: 0, py: 0 },
  sword: { m: rows("..k.. .kik. .kik. .kik. .kik. .kik. .kik. .kmk. kyyyk .khk. .khk. ..k.."), px: 2, py: 9 },
  staff: { m: [".kkk.", "klwlk", "kluuk", "kluuk", ".kkk.", ...STICK], px: 2, py: 9 },
  cross: { m: ["..kkk..", "..kyk..", "kkkykkk", "kyyyyyk", "kkkykkk", "..kyk..", ...STICK.map(r => "." + r + ".")], px: 3, py: 10 },
  dagger: { m: rows(".k. kik kik kik kmk yyy .h. .k."), px: 1, py: 6 },
};
const SHIELD = rows(".kkkkkk. kmmmmmmk kuuyyuuk kuuyyuuk kyyyyyyk kyyyyyyk kuuyyuuk kuuyyuuk .kuuuuk. ..kkkk..");
const base: Record<string, [string[][], string[][]]> = {};
for (const id in LOOKS) { const a = ART[id].map(r => [...wide(r)]), h = LOOKS[id];
  if (h.held) { const from = h.held, top = a.findIndex(r => r.slice(from).some(c => c !== ".")); TOOL[id] = { m: a.slice(top).map(r => r.slice(from).join("").padEnd(4, ".")), px: 1, py: Math.round((16 - top) * .6) }; a.forEach(r => { for (let x = from; x < 16; x++) r[x] = "."; }); }
  const shut = a.map(r => [...r]); for (let y = 4; y < 10; y++) for (let x = 2; x < 14; x++) { const c = shut[y][x], l = shut[y][x - 1], r = shut[y][x + 1]; if ("gyrw".includes(c) && l === "k" && r === "k") shut[y][x] = "k"; else if (c === "k" && l === r && l !== "k" && l !== "." && shut[y + 1][x] === "k" && shut[y + 1][x - 1] === l && shut[y + 1][x + 1] === l) shut[y][x] = l; }
  base[id] = [a, shut]; }
const P0: Required<Pose> = { shear: 0, crouch: 0, hdx: 0, hdy: 0, stride: 0, step: 0, shut: false, rot: 0, tint: "", tool: null, shield: null };
/** Draws a hero with its feet on y and its middle on x. */
function hero(R: R, id: string, x: number, y: number, pose: Pose = {}) {
  const p = { ...P0, ...pose }, h = LOOKS[id], a = base[id][p.shut ? 1 : 0], cr = Math.round(p.crouch), g = new Map<string, [number, number, string]>(), put = (i: number, j: number, c?: string) => { if (c && c !== ".") g.set(i + "," + j, [i, j, c]); };
  for (let j = 15; j >= 0; j--) { if (j >= 12 && j < 12 + cr) continue; const dx = Math.round(p.shear * (15 - j) / 15), dy = j < 12 ? cr : 0, head = j < 8;
    for (let i = 0; i < 16; i++) { let c = a[j][i]; if (c === ".") continue; if (p.shield && j > 8) c = c === "u" ? "m" : c === "g" ? "L" : c; if (p.tool && i > 11 && j > 9 && c === "f") c = h.arm;
      let lx = 0, ly = 0; if (j > 13 && !h.robe) { lx = i < 8 ? -p.stride : p.stride; if (p.step && (i < 8) === (p.step === 1)) ly = -1; } else if (j > 13 && h.robe) lx = p.step ? (p.step === 1 ? 1 : -1) : 0;
      put(i + dx + (head ? p.hdx : 0) + lx, j + dy + (head ? p.hdy : 0) + ly, c); } }
  if (p.tool) { const { hx, hy, a: ang, name = h.held ? id : h.tool ?? "none" } = p.tool, t = TOOL[name], r = ang * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), X = Math.round(hx), Y = Math.round(hy);
    const sx = 11 + Math.round(p.shear * .35), sy = 10 + cr, n = Math.max(1, Math.abs(X - sx), Math.abs(Y - sy)); // the arm
    for (const o of [1, 0]) for (let k = 0; k <= n; k++) { const i = Math.round(sx + (X - sx) * k / n), j = Math.round(sy + (Y - sy) * k / n); if (o) for (const [q, w] of [[-1, 0], [2, 0], [0, -1], [1, -1], [0, 2], [1, 2], [-1, 1], [2, 1]]) put(i + q, j + w, "k"); else for (const [q, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(i + q, j + w, h.arm); }
    for (let j = -15; j < 16; j++) for (let i = -15; i < 16; i++) { const u = Math.round(i * co + j * si) + t.px, v = Math.round(-i * si + j * co) + t.py; put(X + i, Y + j, t.m[v]?.[u]); }
    put(X, Y, "f"); put(X + 1, Y, "f"); }
  if (p.shield) SHIELD.forEach((r, j) => [...r].forEach((c, i) => put(p.shield![0] + i, p.shield![1] + j, c)));
  for (const [i0, j0, c] of g.values()) { let i = i0, j = j0; for (let k = 0; k < ((p.rot % 4) + 4) % 4; k++) [i, j] = [15 - j, i]; R(p.tint || PAL[c], x - 8 + i, y - 16 + j, 1, 1); }
}
/** The value of a track at time u. A track is a list of [time, value]; values between are blended. */
const at = (u: number, ...k: [number, number][]) => { if (u <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (u < k[i][0]) { const [a, v] = k[i - 1], [b, w] = k[i]; return v + (w - v) * (u - a) / (b - a); } return k[k.length - 1][1]; };
const within = (u: number, a: number, b: number) => u >= a && u < b, trot = (u: number) => Math.floor(u / .08) % 2 + 1;
/** A curved slash: a band that thins out at both ends. */
function arc(R: R, x: number, y: number, r: number, a: number, b: number, col: string, w = 3) { for (let k = 0; k <= 110; k++) { const u = k / 110, t = (a + (b - a) * u) * Math.PI / 180, n = Math.max(1, Math.round(w * Math.sin(Math.PI * Math.min(1, .15 + u * .85)))); for (let i = 0; i < n; i++) R(col, x + Math.sin(t) * (r - i), y - Math.cos(t) * (r - i), 1.4, 1.4); } }
function spark(R: R, x: number, y: number, k: number, col = "#ffd166") { const n = Math.round(3 + k * 9); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2, l = i % 2 ? .7 : 1; for (let j = Math.round(n * k * .8); j < n; j++) R(j > n - 3 ? col : "#fff", x + Math.cos(a) * j * l, y + Math.sin(a) * j * l, j < 5 ? 2 : 1, j < 5 ? 2 : 1); } }
const ring = (R: R, x: number, y: number, rx: number, ry: number, col: string, n = 36, t = 0) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + t; R(col, x + Math.cos(a) * rx, y + Math.sin(a) * ry, 1, 1); } };
const dust = (R: R, x: number, y: number, k: number) => { if (k >= 0 && k < 1) for (let i = 0; i < 4; i++) R("#ffeed9", x - 4 - k * (4 + i * 3), y - 1 - i % 2 * 2 - k * 3, 2, 2); };
/** Each attack gives the pose, the place and the effects for a moment u. d is the way to the boss, hit is when it lands. */
const ATTACK: Record<Style, Move> = {
  slash: { len: 1.35, hit: .68, f(u, d) { const go = u < .42, back = u > .92;
    return { x: at(u, [.08, 0], [.4, d], [.92, d], [1.22, 0]), y: go ? -(trot(u) - 1) : back ? -at(u, [.92, 0], [1.07, 7], [1.22, 0]) : at(u, [.44, 0], [.52, -2], [.62, -2], [.68, 0]),
      p: { shear: at(u, [0, 0], [.1, 3], [.4, 3], [.48, -4], [.62, -4], [.67, 5], [.9, 5], [1.05, -2], [1.25, 0]), crouch: at(u, [.62, 0], [.68, 2], [.88, 2], [.95, 0], [1.2, 0], [1.24, 2], [1.32, 0]), stride: within(u, .44, .92) ? 2 : 0, step: go && u > .08 ? trot(u) : 0,
        tool: u > 1.26 ? null : { hx: at(u, [0, 12], [.4, 12], [.48, 8], [.62, 8], [.67, 17], [.9, 17], [1.05, 13]), hy: at(u, [.4, 10], [.48, 3], [.62, 3], [.67, 12], [.9, 12], [1.05, 10]), a: at(u, [0, 20], [.4, -30], [.48, -75], [.62, -85], [.68, 120], [.9, 128], [1.05, 40]) } },
      fx(R, x, y) { dust(R, x, y, (u - .1) / .3); if (within(u, .64, .78)) { arc(R, x + 5, y - 9, 19, -50, within(u, .64, .67) ? 60 : 135, "#fff", 5); if (u > .67) arc(R, x + 5, y - 9, 15, 0, 130, "#ffd166", 2); } } }; } },
  bash: { len: 1.6, hit: .86, f(u, d) { const go = u < .62, back = u > 1.05;
    return { x: at(u, [.08, 0], [.6, d - 5], [.78, d - 8], [.86, d + 5], [1.05, d + 3], [1.5, 0]), y: go || back && u < 1.5 ? -(Math.floor(u / .13) % 2) : 0,
      p: { shear: at(u, [0, 0], [.1, 1], [.6, 1], [.68, -4], [.79, -4], [.86, 5], [1.05, 4], [1.15, 0]), crouch: at(u, [.6, 0], [.68, 2], [.8, 2], [.86, 1], [1.05, 1], [1.12, 0]), stride: within(u, .62, 1.05) ? 2 : 0, step: go && u > .08 || back && u < 1.5 ? Math.floor(u / .13) % 2 + 1 : 0, shield: u > 1.52 ? null : [Math.round(at(u, [0, 7], [.6, 8], [.68, 4], [.79, 4], [.86, 14], [1.05, 13], [1.2, 8])), Math.round(at(u, [0, 6], [.7, 7], [.86, 4], [1.1, 6]))] },
      fx(R, x, y) { if (within(u, .86, 1.1)) { const k = (u - .86) / .24; ring(R, x + 15, y - 8, 4 + k * 12, 6 + k * 12, "#fff", 30); ring(R, x + 15, y - 8, 2 + k * 9, 4 + k * 9, "#ffd166", 20); } if (within(u, 1.12, 1.5)) { const k = (u - 1.12) / .38; ring(R, x, y - 8, 12, 12 - k * 2, "#7fa2ff", 26, k * 3); } } }; } },
  thrust: { len: 1.4, hit: .66, f(u, d) { const go = u < .4, back = u > .9;
    return { x: at(u, [.06, 0], [.4, d - 9], [.6, d - 11], [.66, d - 2], [.9, d - 3], [1.25, 0]), y: go || back && u < 1.25 ? -(trot(u) - 1) : 0,
      p: { shear: at(u, [0, 0], [.1, 3], [.4, 2], [.48, -4], [.6, -4], [.66, 5], [.9, 5], [1.05, 0]), crouch: within(u, .42, .95) ? 2 : 0, stride: within(u, .42, .95) ? 2 : 0, step: go && u > .06 || back && u < 1.25 ? trot(u) : 0, tool: { hx: at(u, [0, 14], [.4, 12], [.48, 6], [.6, 5], [.66, 18], [.9, 17], [1.1, 14]), hy: at(u, [0, 11], [.48, 11], [.66, 11], [1.1, 11]), a: at(u, [0, 0], [.2, 60], [.4, 85], [.9, 90], [1.15, 0]) } },
      fx(R, x, y) { dust(R, x, y, (u - .08) / .3); if (within(u, .62, .76)) for (let i = 0; i < 5; i++) R(i % 2 ? "#ffd166" : "#fff", x - 2 + i * 2, y - 10 + i * 2, 24 - Math.abs(i - 2) * 6, 1); } }; } },
  dash: { len: 1.2, hit: .3, hit2: .48, f(u, d) { const back = u > .62;
    return { x: at(u, [.16, 0], [.26, d + 2], [.4, d + 2], [.46, d + 5], [.62, d + 3], [1, 0]), y: back ? -at(u, [.62, 0], [.8, 17], [1, 0]) : within(u, .4, .5) ? -2 : 0,
      p: { shear: at(u, [0, 0], [.08, -3], [.15, -3], [.18, 6], [.27, 5], [.36, -2], [.42, -2], [.47, 5], [.62, 4], [.7, 0]), crouch: at(u, [0, 0], [.08, 3], [.16, 3], [.2, 1], [.62, 1], [.68, 0], [1, 0], [1.02, 3], [1.15, 0]), stride: within(u, .16, .62) ? 2 : 0, rot: back && u < 1 ? -Math.floor((u - .62) / .095) : 0, tool: back ? null : { hx: at(u, [0, 9], [.16, 7], [.24, 17], [.34, 9], [.42, 9], [.47, 18]), hy: at(u, [0, 12], [.24, 7], [.3, 13], [.4, 14], [.47, 5]), a: at(u, [0, -80], [.22, -60], [.3, 120], [.4, 150], [.47, 30]) } },
      ghosts: within(u, .17, .34) ? [.03, .06, .09] : back && u < 1 ? [.05] : [],
      fx(R, x, y) { dust(R, x, y, (u - .16) / .25); if (within(u, .27, .37)) arc(R, x + 3, y - 9, 17, 10, 150, "#fff", 4); if (within(u, .45, .56)) { arc(R, x + 3, y - 9, 17, 160, 20, "#fff", 4); arc(R, x + 3, y - 9, 13, 140, 30, "#ff9a3c", 2); } } }; } },
  bolt: { len: 1.75, hit: 1.02, f(u, d, t, id) { const { col = PLAIN, bolts: n = 1 } = LOOKS[id], cast = u > .78;
    return { x: 0, y: within(u, .2, .76) ? -1 - Math.round(Math.sin(u * 9) * .6 + .6) : 0,
      p: { shear: at(u, [0, 0], [.15, -2], [.74, -2], [.8, 4], [1.15, 3], [1.4, 0]), shut: within(u, .2, .7), step: Math.floor(u / .1) % 2 + 1, crouch: at(u, [.76, 0], [.8, 1], [1.2, 1], [1.4, 0]), tool: u > 1.6 && !LOOKS[id].held ? null : { hx: at(u, [0, 13], [.18, 13], [.74, 13], [.8, 18], [1.15, 17], [1.45, 14]), hy: at(u, [0, 11], [.18, 1], [.74, 0], [.8, 8], [1.15, 9], [1.45, 11]), a: at(u, [0, 0], [.74, -8], [.8, 58], [1.15, 58], [1.45, 0]) } },
      fx(R, x, y) { const ox = x + 5, oy = y - 27; if (within(u, .12, .8)) { const k = (u - .12) / .68; ring(R, x, y, 13, 3, col[1], 30, t * 3); ring(R, x, y, 9, 2, col[2], 16, -t * 4); for (let i = 0; i < 10; i++) { const q = 1 - (k * 2.2 + i * .37) % 1, a = i * 2.4 + k * 3; R(col[i % 2], ox + Math.cos(a) * q * 17, oy + Math.sin(a) * q * 13, 1, 1); } const r = 1 + k * 4; for (let j = -r; j <= r; j++) { const w = Math.sqrt(Math.max(0, r * r - j * j)); R(col[2], ox - w, oy + j, w * 2 + 1, 1); if (Math.abs(j) < r - 1) R(col[Math.abs(j) < r - 2.4 ? 0 : 1], ox - w + 1, oy + j, w * 2 - 1, 1); } }
        if (cast) for (let i = 0; i < n; i++) { const s = (u - .8 - i * .05) / .2; if (s < 0 || s > 1) continue; const bx = x + 16 + (d - 2) * s, by = y - 14 + (n > 1 ? Math.sin(s * 3.14) * (i - 1) * 14 : 0) + s * 3; for (let j = 0; j < 5; j++) R(col[Math.min(2, j >> 1)], bx - j * 3, by - 2 + (j > 2 ? 1 : 0), 3, j > 2 ? 2 : 4); R("#fff", bx, by - 1, 3, 2); }
        if (within(u, 1.0, 1.5)) { const k = (u - 1) / .5, bx = x + d + 18; if (n > 1) for (let i = 0; i < 3; i++) ring(R, bx + (i - 1) * 7, y - 12 + (i % 2) * 7, k * 9, k * 9, col[i % 3], 16); else for (let i = 0; i < 7; i++) { const h = Math.round((k < .25 ? k * 4 : 1) * (8 + i * 7 % 9)); if (k > .75 && i % 2) continue; for (let j = 0; j < h; j++) R(j > h - 3 ? "#fff" : i % 2 ? col[1] : "#dff3ff", bx - 13 + i * 4 + (j > h * .6 ? 1 : 0), y - j, j > h * .6 ? 1 : 3, 1); } } } }; } },
  prayer: { len: 1.9, hit: .9, f(u, d, t, id) { const { col = PLAIN } = LOOKS[id];
    return { x: 0, y: within(u, .25, 1.2) ? -2 - Math.round(Math.sin(u * 7) * .5 + .5) : 0,
      p: { shear: at(u, [0, 0], [.18, -1], [1.2, -1], [1.35, 0]), shut: within(u, .15, 1.25), hdy: within(u, .15, .55) ? 1 : 0, step: Math.floor(u / .16) % 2 + 1, tool: u > 1.7 ? null : { hx: at(u, [0, 13], [.55, 12], [.65, 13]), hy: at(u, [0, 11], [.15, 9], [.55, 9], [.65, 0], [1.25, 0], [1.45, 11]), a: 0 } },
      fx(R, x, y) { if (within(u, .2, 1.3)) { ring(R, x, y, 14, 3, col[2], 34, t * 2); ring(R, x + 0, y - 24, 6, 2, col[1], 20); } if (within(u, .6, .8)) spark(R, x + 6, y - 27, (u - .6) / .2, col[2]);
        if (within(u, .78, 1.2)) { const k = (u - .78) / .42, bx = x + d + 18, w = k < .2 ? 3 + k * 40 : k > .75 ? (1 - k) * 44 : 11; R(col[2], bx - w, 0, w * 2, y); R(col[1], bx - w * .7, 0, w * 1.4, y); R(col[0], bx - w * .35, 0, w * .7, y); ring(R, bx, y - 1, w + 5, 3, col[0], 30); }
        if (within(u, .95, 1.75)) for (let i = 0; i < 5; i++) { const k = ((u - .95) / .8 * 1.2 + i * .2) % 1, px = x - 11 + i * 6, py = y - 3 - k * 20; if (k < .85) { R("#4a7a30", px - 1, py, 5, 1); R("#4a7a30", px + 1, py - 2, 1, 5); R("#b9f08a", px, py, 3, 1); R("#b9f08a", px + 1, py - 1, 1, 3); } } } }; } },
};
/** Being hit: a flash, thrown back, and a stagger. A shieldbearer blocks, and a thief can dodge. */
const HIT: Move & { land: number } = { len: 1.05, land: .34, f(u, d, t, id, dodge) { const k = LOOKS[id].kind, v = u - .34;
  if (dodge) return { x: at(u, [.2, 0], [.3, -13], [.6, -13], [.85, 0]), y: -at(u, [.2, 0], [.27, 6], [.34, 0]), p: { shear: at(u, [.2, 0], [.28, -4], [.6, -2], [.8, 0]), crouch: within(u, .3, .62) ? 3 : 0, stride: within(u, .3, .62) ? 2 : 0 }, ghosts: within(u, .2, .42) ? [.05, .1] : [], fx() {} };
  if (k === "bash" || k === "thrust") return { x: at(u, [.34, 0], [.42, -5], [.7, -5], [.95, 0]), y: 0, p: { shear: at(u, [.1, 0], [.2, 3], [.34, 3], [.4, -2], [.7, 1], [.95, 0]), crouch: within(u, .15, .8) ? 2 : 0, stride: within(u, .15, .8) ? 2 : 0, shut: within(u, .34, .6), shield: k === "bash" && u < .95 ? [9, 5] : null, tool: k === "thrust" ? { hx: 14, hy: at(u, [.1, 11], [.2, 9]), a: at(u, [.1, 0], [.2, -25], [.7, -25], [.9, 0]) } : null }, fx(R, x, y) { if (v > 0 && v < .25) { ring(R, x + 13, y - 9, 3 + v * 30, 7 + v * 34, "#7fa2ff", 30); spark(R, x + 14, y - 9, v * 4, "#ffffff"); } } };
  return { x: at(u, [.34, 0], [.44, -12], [.7, -12], [1, 0]), y: v > 0 ? -at(u, [.34, 0], [.39, 5], [.45, 0]) : 0, flash: within(u, .34, .44), p: { shear: at(u, [.34, 0], [.38, -6], [.55, -5], [.7, 3], [.9, 1], [1, 0]), crouch: at(u, [.42, 0], [.5, 2], [.75, 3], [.95, 0]), stride: within(u, .4, .8) ? 2 : 0, hdx: within(u, .34, .5) ? -1 : 0, shut: within(u, .34, .85) }, fx(R, x, y) { if (v > 0 && v < .2) spark(R, x + 7, y - 9, v * 5, "#ff6a4a"); if (within(u, .5, .95)) for (let i = 0; i < 3; i++) { const a = u * 9 + i * 2.1; R("#ffd166", x + Math.cos(a) * 8, y - 19 + Math.sin(a) * 2, 2, 2); } dust(R, x + 3, y, (u - .4) / .3); } };
} };
/** Falling at 0 HP: thrown back, on the ground, and then the grave that the game already has. */
const FALL: Move & { land: number } = { len: 1.9, land: .34, f(u) { const v = u - .34; if (u > 1.45) return { x: -12, y: 0, grave: true, fx(R, x, y) { const k = (u - 1.45) / .35; if (k < 1) for (let i = 0; i < 7; i++) R("#ffeed9", x - 10 + i * 3.4 + (i - 3) * k * 3, y - 3 - i % 3 * 4 - k * 5, 4 - k * 3, 4 - k * 3); } };
  return { x: at(u, [.34, 0], [.62, -12]), y: v > 0 ? -at(u, [.34, 0], [.46, 9], [.62, 0], [.7, 3], [.78, 0]) : 0, flash: within(u, .34, .44), p: { shear: at(u, [.34, 0], [.4, -5], [.5, 0]), shut: v > 0, rot: u > .5 ? -1 : 0 }, fx(R, x, y) { if (v > 0 && v < .2) spark(R, x + 7, y - 9, v * 5, "#ff6a4a"); if (within(u, .62, .9)) { dust(R, x, y, (u - .62) / .28); dust(R, x + 14, y, (u - .62) / .28); } } }; } };
/** Standing still. Below half HP it slumps and pants. Below a quarter it kneels and leans on its weapon. */
function rest(id: string, t: number, hp: number): Frame {
  const h = LOOKS[id], b = Math.sin(t * (hp < .25 ? 7 : 5.2)) > 0 ? 1 : 0, wide = Math.floor(t * 1.4) % 3 === 0, drip = (R: R, x: number, y: number) => { const k = t * .9 % 1; if (k < .7) { R("#9cc4ea", x - 9 - k * 2, y - 14 + k * 9, 2, 2); R("#3f6fb0", x - 9 - k * 2, y - 13 + k * 9, 2, 1); } };
  const puff = (R: R, x: number, y: number) => { const k = t * .85 % 1; if (k < .5) R("#fff8ee", x + 11 + k * 8, y - 8 - k * 4, 2 + (k > .25 ? 1 : 0), 2); };
  if (hp < .25) return { x: Math.floor(t * 12) % 24 === 0 ? 1 : 0, y: 0, p: { shear: 3, crouch: 3, hdy: b, hdx: 1, stride: 1, shut: !wide, tool: h.kind === "bash" ? null : { hx: 16, hy: h.kind === "dash" ? 10 : h.kind === "slash" ? 6 : 9, a: h.kind === "slash" || h.kind === "dash" ? 180 : 4 }, shield: h.kind === "bash" ? [10, 6] as [number, number] : null }, fx(R, x, y) { drip(R, x, y); puff(R, x + 3, y + 3); if (Math.sin(t * 5) > .3) for (const [i, j] of [[-10, -4], [-9, -9], [11, -17]]) R("#ff6a4a", x + i, y + j, 1, 2); } };
  return { x: 0, y: 0, p: { shear: 1, crouch: 1 + b, hdy: 1, hdx: b, shut: Math.floor(t * 1.4) % 4 === 0, tool: h.held ? { hx: 14, hy: 12, a: 6 } : null }, fx(R, x, y) { drip(R, x, y); if (b) puff(R, x, y + 2); } };
}
const hand = (hx: number, hy: number): Tool => ({ name: "none", hx, hy, a: 0 }), beat = (t: number, s: number, n: number) => Math.floor(t / s) % n;
/** Other things to do while standing. All of them loop. u is the time since the start. */
const PLAIN = ["#ffffff", "#ffeed9", "#ffd166"];
type Gesture = Exclude<Animation, "attack" | "hit" | "dodge" | "fall" | "hurt" | "weak" | "own">;
type Loop = { name: string; len: number; f: (u: number, id: string) => Frame };
const GESTURE: Record<Gesture, Loop> = {
  look: { name: "Look around", len: 3.2, f: u => ({ p: { hdx: within(u, .3, 1.2) ? -2 : within(u, 1.5, 2.5) ? 2 : 0, shear: within(u, 1.5, 2.5) ? 1 : within(u, .3, 1.2) ? -1 : 0, hdy: within(u, 1.9, 2.3) ? -1 : 0, shut: within(u, 1.25, 1.45) } }) },
  stretch: { name: "Stretch and yawn", len: 2.8, f: u => ({ y: -at(u, [.4, 0], [.9, 2], [1.8, 2], [2, 0]), p: { shut: within(u, .4, 2), crouch: at(u, [0, 0], [.3, 2], [.5, 0], [2, 0], [2.1, 1], [2.4, 0]), shear: at(u, [.5, 0], [1, -2], [1.8, -2], [2, 0]), tool: within(u, .4, 2) ? hand(13, 2 - beat(u, .15, 2)) : null } }) },
  think: { name: "Think", len: 3, f: u => ({ p: { hdy: 1, shear: 1, shut: within(u, 1.2, 1.4), tool: hand(11, 9 - beat(u, .3, 2)) }, fx(R, x, y) { const n = Math.floor(u / .45) % 5; for (let i = 0; i < Math.min(3, n); i++) { R("#2a120c", x + 6 + i * 6, y - 26, 5, 5); R("#ffeed9", x + 7 + i * 6, y - 25, 3, 3); } } }) },
  wave: { name: "Wave", len: 1.8, f: u => ({ y: beat(u, .3, 2) ? -1 : 0, p: { shear: -1, tool: hand(beat(u, .15, 2) ? 16 : 13, 2) } }) },
  cheer: { name: "Cheer", len: 1.5, f: u => { const k = (u % .5) / .5; return { y: -Math.sin(k * 3.14) * 9, p: { crouch: k < .1 || k > .92 ? 2 : 0, shut: true, stride: k > .15 && k < .85 ? 1 : 0, tool: { hx: 13, hy: 0, a: beat(u, .125, 2) * 24 - 12 } }, fx(R, x, y) { for (let i = 0; i < 9; i++) { const q = (u * .9 + i * .23) % 1; R(["#ffd166", "#d94f3d", "#7fa2ff", "#8fe07a"][i % 4], x - 18 + i * 4.5, y - 34 + q * 32, 2, 2); } } }; } },
  sit: { name: "Sit down", len: 3, f: u => ({ p: { crouch: 4, stride: 2, shear: -1, hdy: beat(u, .75, 2), shut: within(u, 1.6, 1.8) } }) },
  sleep: { name: "Fall asleep", len: 3.2, f: u => ({ p: { crouch: 4, stride: 2, shut: true, shear: 1, hdx: 1, hdy: u % 1.6 > .8 ? 2 : 1 }, fx(R, x, y) { for (let i = 0; i < 2; i++) { const k = (u / 1.6 + i * .5) % 1, X = x + 9 + k * 8, Y = y - 16 - k * 14, s = k > .4 ? 5 : 3; if (k < .9) { R("#fff", X, Y, s, 1); for (let j = 1; j < s - 1; j++) R("#fff", X + s - 1 - j, Y + j, 1, 1); R("#fff", X, Y + s - 1, s, 1); } } } }) },
};
/** One move that only this class has. */
const OWN: Record<Style, Loop> = {
  slash: { name: "Twirl the sword", len: 1.8, f: u => ({ p: { shear: at(u, [.2, 0], [.3, -1], [1.2, -1], [1.3, 1], [1.7, 0]), stride: within(u, .2, 1.6) ? 1 : 0, tool: { hx: 16, hy: at(u, [0, 11], [.2, 7], [1.2, 7], [1.35, 10]), a: at(u, [0, 0], [.2, 0], [1.2, 1080], [1.35, 1125], [1.6, 1125], [1.75, 1080]) } }, fx(R, x, y) { if (within(u, .3, 1.2)) arc(R, x + 8, y - 9, 11, u * 1080 - 160, u * 1080 - 20, "#ffffffaa", 2); } }) },
  bash: { name: "Bang the shield", len: 1.6, f: u => { const k = u % .4 < .12; return { p: { shear: k ? 2 : 0, crouch: 1, stride: 1, shield: [k ? 11 : 9, 6] }, fx(R, x, y) { if (k) { ring(R, x + 13, y - 8, 9, 10, "#fff", 18); ring(R, x + 13, y - 8, 13, 14, "#7fa2ff", 14); } } }; } },
  dash: { name: "Toss a dagger", len: 1.4, f: u => { const k = Math.min(1, Math.max(0, (u - .2) / .9)), up = k > 0 && k < 1; return { p: { hdy: k > .15 && k < .8 ? -1 : 0, shear: -1, tool: up ? hand(15, 9) : { hx: 15, hy: 9, a: 0 } }, fx(R, x, y) { if (!up) return; const Y = y - 10 - Math.sin(k * 3.14) * 24, q = Math.floor(k * 12) % 4; R("#2a120c", x + 7 - (q % 2 ? 3 : 0), Y - (q % 2 ? 0 : 3), q % 2 ? 9 : 3, q % 2 ? 3 : 9); R("#e3e8f2", x + 8 - (q % 2 ? 3 : 0), Y + 1 - (q % 2 ? 0 : 3), q % 2 ? 7 : 1, q % 2 ? 1 : 7); R("#ffd166", x + 8, Y + 1, 1, 1); } }; } },
  bolt: { name: "Juggle magic", len: 2.4, f: (u, id) => ({ y: 0, p: { hdy: beat(u, .4, 2) ? -1 : 0, step: beat(u, .3, 2) + 1, tool: hand(14, 8) }, fx(R, x, y) { const c = LOOKS[id].col ?? PLAIN; for (let i = 0; i < 3; i++) { const a = u * 5.2 + i * 2.09, X = x + 9 + Math.cos(a) * 9, Y = y - 21 + Math.sin(a) * 6; R(c[2], X - 1, Y - 1, 5, 5); R(c[1], X, Y, 3, 3); R("#fff", X, Y, 1, 1); } } }) },
  prayer: { name: "Pray", len: 3, f: (u, id) => ({ y: -1 - beat(u, .5, 2), p: { shut: true, hdy: 1, step: beat(u, .3, 2) + 1, tool: hand(9, 10) }, fx(R, x, y) { const c = LOOKS[id].col ?? PLAIN; ring(R, x, y - 23, 7, 2, c[2], 26); for (let i = 0; i < 6; i++) { const k = (u / 1.5 + i / 6) % 1; R(c[1], x - 14 + i * 5.5, y - 2 - k * 24, 1, 2); } } }) },
  thrust: { name: "Plant the lance", len: 1.8, f: u => ({ p: { stride: 1, shear: at(u, [.3, -1], [.45, 0]), hdy: u > .45 ? -1 : 0, tool: { hx: 15, hy: at(u, [0, 9], [.3, 3], [.4, 11]), a: 0 } }, fx(R, x, y) { if (within(u, .4, .7)) { dust(R, x + 10, y, (u - .4) / .3); ring(R, x + 8, y, 4 + (u - .4) * 40, 2, "#ffeed9", 18); } } }) },
};
const pick = (id: string, k: Gesture | "own"): Loop => k === "own" ? OWN[LOOKS[id].kind] : GESTURE[k];
/** What a healthy hero does while waiting. Each one gets bored at another moment. */
function bored(id: string, t: number, seed: number, mine: boolean): ["own" | Gesture, number] | null {
  const quiet = t - typedAt.t; if (mine && quiet < 2.2) return ["think", t % GESTURE.think.len]; if (mine && quiet > 75) return ["sleep", t % GESTURE.sleep.len];
  const T = 13 + seed * 2.3, n = Math.floor((t + seed * 5) / T), u = (t + seed * 5) % T, k = (["own", "look", "stretch", "own", "look"] as const)[(n + seed) % 5]; return u < pick(id, k).len ? [k, u] : null;
}
/** Draws one hero with its feet on y and its middle on x. s is the size of a pixel, d the way to the foe in those pixels, flip looks to the left.
 *  It returns true while its attack lands. */
export function drawHero(c: Ctx, id: string, x: number, y: number, s: number, t: number, { act, hp = 1, d = 40, flip = false, seed = 0, mine = false }: { act?: Act; hp?: number; d?: number; flip?: boolean; seed?: number; mine?: boolean } = {}): boolean {
  const u = act ? t - act.t : 0, still = calm(), falling = hp <= 0 && act?.m === "fall" && u < FALL.len;
  if (hp <= 0 && (!falling || still)) { drawIdle(c, "grave", x, y, s, t); return false; }
  if (!LOOKS[id] || still) { drawIdle(c, id, x, y, s, t, { seed, still }); return false; }
  const h = LOOKS[id], R: R = (f, a, b, w, n) => { const l = flip ? 2 * x - x - (a - x) * s - w * s : x + (a - x) * s; c.fillStyle = f; c.fillRect(Math.round(l), Math.round(y + (b - y) * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(n * s))); };
  let f: Frame, move: Move | null = null, free = false; const dodge = act?.m === "dodge" && h.kind === "dash";
  if (act && u >= 0) move = falling ? FALL : hp <= 0 ? null : act.m === "attack" ? ATTACK[h.kind] : act.m === "hit" || act.m === "dodge" ? HIT : null;
  if (move && u >= move.len) move = null;
  if (move) f = move.f(u, Math.max(2, d), t, id, dodge);
  else if (act && u >= 0 && (act.m === "cheer" || act.m === "wave") && u < 4.5) f = pick(id, act.m).f(u % pick(id, act.m).len, id);
  else { const b = hp >= .5 ? bored(id, t, seed, mine) : null; if (b) f = pick(id, b[0]).f(b[1], id); else { f = rest(id, t, hp); free = hp >= .5; } }
  if (free && !h.held) { drawIdle(c, id, x, y, s, t, { seed }); return false; }
  if (free) f = { p: {} };
  const p: Pose = { ...f.p };
  if (move && !falling && hp < .5) { const e = Math.min(1, Math.min(u, move.len - u) / .15); p.crouch = (p.crouch ?? 0) + (1 - e) * (hp < .25 ? 3 : 1); } // a hurt hero gets up for it, and sinks down again
  if (h.held && !p.tool && !(move && "tool" in p) && !falling) p.tool = { hx: 14, hy: 11 + (free ? beat(t, .44, 2) : 0), a: 0 };
  const X = x + Math.round(f.x ?? 0), Y = y + Math.round(f.y ?? 0);
  if (f.grave) drawIdle(c, "grave", flip ? x - (X - x) * s : x + (X - x) * s, y, s, t);
  else { if (move) [...(f.ghosts ?? [])].reverse().forEach((g, i) => { const q = move.f(Math.max(0, u - g), Math.max(2, d), t, id, dodge); hero(R, id, x + Math.round(q.x ?? 0), y + Math.round(q.y ?? 0), { ...q.p, tint: i % 2 ? "#ffffff55" : "#ffffff33" }); }); hero(R, id, X, Y, { ...p, tint: f.flash ? "#ffffff" : "" }); }
  f.fx?.(R, X, f.grave ? y : Y);
  return act?.m === "attack" && !!move && [move.hit, move.hit2].some(k => k !== undefined && u >= k && u < k + .2);
}
/** One frame of one animation, u seconds after it began. For previews and checks: a fight uses drawHero. */
export function drawAnimation(c: Ctx, id: string, a: Animation, u: number, x: number, y: number, s = 1, d = 40) {
  const R: R = (f, i, j, w, h) => { c.fillStyle = f; c.fillRect(Math.round(x + (i - x) * s), Math.round(y + (j - y) * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))); };
  const f = a === "attack" ? ATTACK[LOOKS[id].kind].f(u, d, u, id) : a === "hit" || a === "dodge" ? HIT.f(u, d, u, id, a === "dodge") : a === "fall" ? FALL.f(u, d, u, id) : a === "hurt" ? rest(id, u, .4) : a === "weak" ? rest(id, u, .1) : pick(id, a).f(u % pick(id, a).len, id);
  const X = x + Math.round(f.x ?? 0), Y = y + Math.round(f.y ?? 0); if (f.grave) drawIdle(c, "grave", x + (X - x) * s, y, s, u); else hero(R, id, X, Y, { ...f.p, tint: f.flash ? "#ffffff" : "" }); f.fx?.(R, X, f.grave ? y : Y);
}
/** How long an animation takes. The ones for hurt heroes go on until they are healed. */
export const lengthOf = (id: string, a: Animation) => a === "attack" ? ATTACK[LOOKS[id].kind].len : a === "hit" || a === "dodge" ? HIT.len : a === "fall" ? FALL.len : a === "hurt" || a === "weak" ? 2 : pick(id, a).len;
/** Starts a move. Seats are numbered from 0. */
export const act = (seat: number, m: Act["m"], wait = 0) => { acts[seat] = { m, t: performance.now() / 1000 + wait }; };
