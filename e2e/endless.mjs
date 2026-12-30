/* Endless raid: random bosses, their own quests, skins, a refresh in the middle. MODE=party for three browsers.
   MODE=lost needs a TEST_FAST server and plays until the party falls. */
import fs from "fs"; import { launch, player, ok, finish, host, join, strike, title, SHOTS } from "./lib.mjs";
const own = JSON.parse(fs.readFileSync(new URL("../backend/data/boss_quests.json", import.meta.url))), M = process.env.MODE ?? "solo", [w, h] = (process.env.SIZE ?? "1280x720").split("x").map(Number), tag = `${M}${w}`, b = await launch(), a = await player(b, "Ann", { width: w, height: h }), all = [a], shot = n => a.screenshot({ path: `${SHOTS}/endless-${tag}-${n}.png` });
const room = await host(a, { mode: "raid", endless: true, level: "easy", hero: "Wizard" });
ok("classic look first", await a.getAttribute(".looks button:nth-child(1)", "aria-checked") === "true"); await a.click(".looks button:nth-child(2)"); await a.waitForSelector(".looks button:nth-child(2)[aria-checked=true]"); ok("the second skin can be chosen", true); await a.waitForTimeout(300); await shot("lobby");
await a.click(".tier:has-text('Thief')"); await a.waitForTimeout(200); ok("no skin choice for the thief", await a.locator(".looks").count() === 0); await a.click(`.tier:has-text("${M === "lost" ? "Thief" : "Wizard"}")`); if (M !== "lost") { await a.waitForSelector(".looks"); await a.click(".looks button:nth-child(2)"); }
if (M === "party") for (const [n, c] of [["Ben", "Bishop"], ["Cat", "Warrior"]]) { const p = await player(b, n); await join(p, room, c, true); all.push(p); }
await a.click("#ready:not(:disabled)"); for (const p of all) await p.waitForSelector(".cm-content", { timeout: 15000 });
const boss = () => a.textContent(".bossbar b"), met = [], n = M === "party" ? 2 : 3; let asked = 0;
if (M === "lost") { await strike(a).catch(() => {}); await a.waitForSelector("#again", { timeout: 60000 }); ok("the run ends when the party falls", /beaten|fallen/.test(await a.textContent("h2")), await a.textContent(".lead")); await shot("lost"); await a.click("#again"); await a.waitForSelector("#ready"); ok("again opens the camp", true); }
else for (let f = 0; f < n; f++) {
  const name = await boss(), quests = await Promise.all(all.map(title)); met.push(name); await a.waitForTimeout(1100); await shot("floor" + f);
  if (own.some(q => quests.includes(q.title))) asked++; if (M === "party") ok("everyone has a different quest", new Set(quests).size === 3);
  ok(`floor ${f + 1}`, (await a.textContent(".floor b")) === `Boss ${f + 1}`, `${name}: ${quests.join(" / ")}`);
  if (f === 1 && M === "solo") { await a.reload(); await a.waitForSelector(".cm-content"); ok("a refresh keeps the boss", await boss() === name); }
  for (let i = 0; i < 9 && !await a.isVisible(".rest"); i++) { await Promise.all(all.map(p => strike(p).catch(() => {}))); if (i === 0) { await a.waitForTimeout(500); await shot("hit" + f); } }
  await a.waitForSelector(".rest"); await a.waitForTimeout(250); const next = await a.textContent(".rest h3"); await shot("rest" + f); await a.waitForSelector(".rest", { state: "detached", timeout: 13000 }); await a.waitForTimeout(300); ok("the announced boss comes", next.endsWith(await boss()), next);
}
if (M !== "lost") { ok("every boss is a new one", new Set(met).size === n, met.join(", ")); ok("bosses ask their own quests", asked >= n - 1, String(asked)); }
ok("no sideways scroll", await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); ok("no page errors", all.every(p => !p.errs.length), JSON.stringify(all.flatMap(p => p.errs))); await finish(b);
