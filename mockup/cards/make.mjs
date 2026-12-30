// Copies the game's drawings (from ../moves/game.js) and the boss list next to this page. Run: node mockup/moves/make.mjs && node mockup/cards/make.mjs
import { copyFileSync, readFileSync, writeFileSync } from "fs";
const at = p => new URL(p, import.meta.url), json = f => JSON.parse(readFileSync(at("../../backend/data/" + f)));
copyFileSync(at("../moves/game.js"), at("game.js"));
const quests = json("boss_quests.json"); writeFileSync(at("bosses.js"), "const BOSSES = " + JSON.stringify(json("bosses.json").map(b => ({ id: b.id, name: b.name, place: b.place, about: [...new Set(quests.filter(q => q.boss === b.id).map(q => q.skill))] }))) + ";\n");
