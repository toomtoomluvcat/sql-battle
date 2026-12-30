// Writes cast.js from the game's own drawings. Run: node --experimental-strip-types mockup/idle/make.mjs
import { readFileSync, writeFileSync } from "fs"; import { registerHooks } from "module";
registerHooks({ resolve: (s, c, n) => n(s.startsWith("./") && !/\.\w+$/.test(s) ? s + ".ts" : s, c) });
const at = p => new URL("../../" + p, import.meta.url), json = p => JSON.parse(readFileSync(at(p)));
const { ART, PAL, HEROES } = await import(at("frontend/lib/sprites.ts")), { pose } = await import(at("frontend/lib/idle.ts")), { NEW_BOSSES, MOODS } = await import(at("frontend/lib/bosses.ts")), { drawEmote } = await import(at("frontend/lib/emotes.ts")), { TAUNTS } = await import(at("frontend/lib/taunts.ts"));
const WHEN = { wrong: "Your query is wrong", strike: "You hit the boss", bosshit: "The boss hits you", dodge: "You dodge", slow: "Nobody runs anything for 40 seconds", lowhero: "Your HP is low", lowboss: "The boss is almost beaten", down: "Someone falls", raise: "A bishop raises someone", random: "Now and then, for no reason" };
const cast = json("backend/data/story.json").cast ?? {}, wild = json("backend/data/bosses.json");
const old = { snaggle: "Snaggle the Shaman", mossback: "Mossback the Troll", hollow: "The Hollow Lord", ember: "Ember the Dragon", mogul: "King Mogul", demonking: "Malgrath, the Demon King" }, hero = Object.fromEntries(HEROES);
const frames = id => [0, 1, 2, 3].flatMap(f => [pose(id, f).art, pose(id, f, true).art]);
const who = (id, name) => ({ id, name, fr: frames(id), moods: MOODS[id] ?? [] });
const used = new Set([...Object.keys(old), ...Object.keys(hero), ...Object.keys(hero).map(h => h + "2"), "grave", ...NEW_BOSSES]);
const groups = [
  ["New bosses", "Every one has its own four poses.", wild.filter(b => NEW_BOSSES.includes(b.id)).map(b => who(b.id, b.name))],
  ["First bosses", "The first five, now part of the same random pool, and the Demon King from story mode.", Object.entries(old).map(e => who(...e))],
  ["Playable characters", "The classic look is the default. The second skin is a choice in the waiting room.", HEROES.flatMap(([id, n]) => ART[id + "2"] ? [who(id, n), who(id + "2", `${n}, second skin`)] : [who(id, n)])],
  ["Everyone else", "People you meet in story mode.", Object.keys(ART).filter(x => !used.has(x)).map(id => who(id, cast[id]?.name ?? id[0].toUpperCase() + id.slice(1)))],
];
const bubble = i => { const g = Array.from({ length: 21 }, () => Array(17).fill("")); drawEmote((f, x, y, w, h) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (g[b]?.[a] !== undefined) g[b][a] = f; }, i, 8, 20); return g; };
const bubbles = Object.fromEntries([...new Set([...Object.values(MOODS), ...Object.values(TAUNTS)].flat())].map(i => [i, bubble(i)]));
writeFileSync(new URL("cast.js", import.meta.url), `const PAL = ${JSON.stringify(PAL)};\nconst BUBBLES = ${JSON.stringify(bubbles)};\nconst TAUNTS = ${JSON.stringify(Object.entries(TAUNTS).map(([k, l]) => [WHEN[k], l]))};\nconst CAST = ${JSON.stringify(groups).replaceAll('{"id"', '\n{"id"')};\n`);
console.log(groups.map(g => `${g[0]} ${g[2].length}`).join(", "));
