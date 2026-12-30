/* Plays thousands of runs with the card rules, to see that no hero is useless and no pile of cards lives forever. Run: node mockup/cards/sim.mjs */
import { readFileSync } from "fs"; import vm from "vm";
const box = { module: { exports: {} } }; vm.runInNewContext(readFileSync(new URL("cards.js", import.meta.url), "utf8"), box); const { CLASSES, CAP, CARDS, draft } = box.module.exports;
const BOSS = JSON.parse(readFileSync(new URL("../../backend/data/bosses.json", import.meta.url))).filter(b => b.hp), PACE = { easy: 1.7, mixed: 1.05 }, PARTY = [1, 1, 1.9, 2.7], rnd = Math.random;
const MORE = { hp: +(process.env.GROW_HP ?? .08), hit: +(process.env.GROW_HIT ?? .07), sq: +(process.env.GROW_SQ ?? .004) };
const worth = { attack: 3, twice: 3, crit: 3, fury: 1.5, twin: 1.5, dodge: 5, slow: 3, rest: 2.5, wall: 5, heal: 3, regen: 14, delay: 4, hp: 1, storm: 2, thorn: 2, drain: 5, patch: 5, magic: 2, start: 2, aegis: 2.5, first: .7, small: 1, phoenix: 1.2, dawn: 1, pardon: 40, comet: .8, late: 1.6, echo: .9, bell: 1, carry: .4, luck: 1, ally: 4 };
export function run({ cls, level = "mixed", secs, miss, pick = "random", cards = true, gift }) {
  const P = cls.map(c => ({ c, k: CLASSES[c], have: gift ? { [gift]: 1 } : {}, max: CLASSES[c].hp, hp: CLASSES[c].hp, sh: 0, clears: 0, up: {} })), solo = P.length === 1; let t = 0, carry = 0; const g = CARDS.find(c => c.id === gift); if (g) for (const p of P) { p.max = Math.round((p.max + (g.e.hp ?? 0)) * (1 - (g.e.cost ?? 0) / 100)); p.hp = p.max; }
  const v = (p, x) => CARDS.reduce((n, c) => n + (c.e[x] ?? 0) * (p.have[c.id] ?? 0), 0), M = p => (p.k.magic + v(p, "magic")) / p.k.magic, abs = p => (p.k.magic + v(p, "magic")) / 100;
  for (let f = 0; f < 400; f++) {
    if (cards) for (const p of P) { const o = draft(p.c, p.have, p.k.luck + v(p, "luck"), !solo, 3 + (v(p, "cards") ? 1 : 0)), s = c => Object.entries(c.e).reduce((n, [k, x]) => n + (worth[k] ?? 0) * x, 0), c = pick === "greedy" ? o.sort((a, b) => s(b) - s(a))[0] : o[Math.floor(rnd() * o.length)]; if (!c) continue; p.have[c.id] = (p.have[c.id] ?? 0) + 1; if (c.e.hp) { p.max += c.e.hp; p.hp += c.e.hp; } if (c.e.cost) { p.max = Math.round(p.max * (1 - c.e.cost / 100)); p.hp = Math.min(p.hp, p.max); } }
    const b = BOSS[Math.floor(rnd() * BOSS.length)], full = Math.round(b.hp * (1 + MORE.hp * f + MORE.sq * f * f) * PARTY[P.length] / 10) * 10, hit = Math.round(b.hit * (1 + MORE.hit * f + MORE.sq * f * f)), slow = Math.min(.3, Math.max(...P.map(p => v(p, "slow"))) / 100), pace = Math.round(b.every * Math.max(.6, 1 - .02 * f)) * PACE[level] * (1 + slow);
    let hp = Math.max(10, full - carry); carry = 0; const pd = P.map(() => 0); let next = t + 2 + pace + Math.max(...P.map(p => v(p, "late"))), tick = t + 10;
    const aeg = Math.max(...P.map(p => v(p, "aegis") * abs(p))), plan = p => t + secs * (rnd() < Math.min(1, level === "mixed" ? .2 + .08 * f : .08 * Math.max(0, f - 4)) ? (p.med = true, 1.6) : (p.med = false, 1)) * (.7 + .6 * rnd()), chip = n => { hp = Math.max(1, hp - n); };
    for (const p of P) { if (f) p.hp = p.hp <= 0 ? Math.round(p.max * .4) : Math.min(p.max, p.hp + p.max * Math.min(1, .5 + v(p, "rest") / 100)); p.sh = Math.min(CAP.shield, v(p, "start") * abs(p) + aeg); p.first = true; p.safe = v(p, "pardon") > 0; p.next = plan(p); }
    while (hp > 0) {
      t = Math.min(next, tick, ...P.filter(p => p.hp > 0).map(p => p.next)); if (t > 60000) return { floors: f, t, P };
      if (t === tick) { tick += 10; for (const p of P) if (p.hp > 0) p.hp = Math.min(p.max, p.hp + v(p, "regen") * abs(p)); continue; }
      if (t === next) {
        next += pace;
        for (const p of P) { if (p.hp <= 0) continue; if (p.safe) { p.safe = false; continue; } chip(v(p, "storm") * abs(p)); if (rnd() * 100 < Math.min(CAP.dodge, p.k.dodge + v(p, "dodge"))) continue; if (p.sh > 0) chip(v(p, "thorn") * abs(p)); const s = Math.min(p.sh, hit); p.sh -= s; p.hp -= hit - s; if (p.hp <= 0) { const u = !p.up.ph && v(p, "phoenix") ? "ph" : !p.up.dw && v(p, "dawn") ? "dw" : ""; if (u) { p.up[u] = 1; p.hp = p.max * .5; } } }
        if (P.every(p => p.hp <= 0)) return { floors: f, t, P }; continue;
      }
      const p = P.find(p => p.hp > 0 && p.next === t); if (rnd() < miss) { p.next = t + 15; continue; }
      p.clears++; let d = (p.med ? 150 : 100) * (p.k.attack + v(p, "attack") + (p.hp < p.max / 2 ? v(p, "fury") : 0) + v(p, "ally") * P.filter(x => x !== p && x.hp > 0).length) / 100; if (hp > full / 2) d *= 1 + v(p, "small") / 100; let n = 1;
      const e = p.k.e ?? {}; if (e.twice && rnd() * 100 < Math.min(CAP.twice, e.twice * M(p) + v(p, "twice"))) n++; if (rnd() * 100 < v(p, "twin")) n += .4; if (p.first) n += v(p, "echo") / 100; if (rnd() * 100 < Math.min(CAP.crit, v(p, "crit"))) d *= 2; d = d * n + (p.first ? v(p, "first") : 0) + (p.clears % 3 === 0 ? v(p, "comet") * abs(p) : 0); p.first = false;
      if (e.heal) { const h = e.heal * M(p) + v(p, "heal") * abs(p); let got = 0; for (const x of P) if (x.hp > 0) { const g = Math.min(h, x.max - x.hp); x.hp += g; got += g; } const x = P.find(x => x.hp <= 0); if (x) x.hp = v(p, "dawn") ? x.max : 60; d += got * v(p, "bell") / 100; }
      if (e.wall) for (const x of P) if (x.hp > 0) x.sh = Math.max(x.sh, Math.min(CAP.shield, x.sh + e.wall * M(p) + v(p, "wall") * abs(p)));
      if (e.delay) next += pace / (1 + slow) * Math.min(CAP.delay, Math.max(15, e.delay * M(p) - 2 * f) + v(p, "delay")) / 100;
      p.hp = Math.min(p.max, p.hp + v(p, "patch") * abs(p) + Math.min(d, hp) * v(p, "drain") / 100);
      if (hp - d <= 0 && v(p, "carry")) carry = Math.min(v(p, "carry"), d - hp); hp -= d; p.next = plan(p);
    }
    t += 25;
  }
  return { floors: 400, t, P };
}
const N = +(process.env.N ?? 400), stat = o => { const l = Array.from({ length: N }, () => run(o).floors).sort((a, b) => a - b); return `${l[N >> 1]} (${l[N * .1 | 0]}-${l[N * .95 | 0]})`.padEnd(13); };
const now = CARDS.length; console.log(now, "cards. Bosses beaten: middle run (bad day - great day)"); console.log("".padEnd(24), ...["no cards", "random", "greedy", "fast none", "fast random", "fast greedy", "Squire slow"].map(x => x.padEnd(13)));
const TEAMS = [["warrior"], ["bishop"], ["shieldbearer"], ["wizard"], ["thief"], ["warrior", "bishop"], ["shieldbearer", "wizard", "thief"]];
if (!process.env.CARDS) for (const cls of TEAMS) console.log(cls.map(c => c.slice(0, 7)).join("+").padEnd(24), ...[{ secs: 60, miss: .25, cards: false }, { secs: 60, miss: .25 }, { secs: 60, miss: .25, pick: "greedy" }, { secs: 25, miss: .1, cards: false }, { secs: 25, miss: .1 }, { secs: 25, miss: .1, pick: "greedy" }, { secs: 130, miss: .35, level: "easy" }].map(o => stat({ cls, ...o })));
// What one copy is worth on its own, in bosses. Cards that only show or choose something are worth 0 here.
if (process.env.CARDS) { const n = 1200, mean = (cls, gift) => { let k = 0; for (let i = 0; i < n; i++) k += run({ cls: [cls], secs: 40, miss: .2, cards: false, gift }).floors; return k / n; }, base = {}; for (const c of CARDS.filter(c => !c.party)) { const cls = c.of ?? "warrior"; base[cls] ??= mean(cls); console.log(c.r.padEnd(10), c.id.padEnd(11), (mean(cls, c.id) - base[cls]).toFixed(1)); } }
