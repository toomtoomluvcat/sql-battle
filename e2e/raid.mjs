/* A full raid: MODE=solo or MODE=party (three browsers). */
import { launch, player, ok, finish, host, join, strike, write, title, URL_, SHOTS } from "./lib.mjs";
const b = await launch(), solo = process.env.MODE !== "party", tag = solo ? "solo" : "party", a = await player(b, "Ann"), all = [a];
const room = await host(a, { mode: "raid", hero: solo ? "Warrior" : "Bishop" }); await a.waitForTimeout(300); await a.screenshot({ path: `${SHOTS}/raid-lobby-${tag}.png` });
if (solo) ok("one player can start", (await a.textContent("#ready")) === "Start alone"); else for (const [n, h] of [["Ben", "Shieldbearer"], ["Cat", "Wizard"]]) { const p = await player(b, n); await join(p, room, h, true); all.push(p); }
await a.click("#ready:not(:disabled)"); await a.waitForTimeout(500); await a.screenshot({ path: `${SHOTS}/raid-intro-${tag}.png` }); for (const p of all) await p.waitForSelector(".cm-content");
const hp = async p => +(await p.locator(".party .hp").nth(all.indexOf(p)).getAttribute("aria-valuenow")), boss = async () => +(await a.getAttribute(".bossbar .hp", "aria-valuenow")), h0 = await hp(a);
await write(a, "SELECT 1"); await a.click("#run"); await a.waitForSelector(".out h3:has-text('Wrong')"); await a.waitForTimeout(150); ok("a failed query costs no HP", await hp(a) === h0, `${h0} to ${await hp(a)}`);
ok("no hint or swap buttons", await a.locator(".belt button").count() === 0);
const b0 = await boss(); await strike(a); ok("one clear is one strike", b0 - await boss() === (solo ? 140 : 100), `${b0} to ${await boss()}`); await a.waitForTimeout(250); await a.screenshot({ path: `${SHOTS}/raid-battle-${tag}.png` });
if (!solo) { const t = await Promise.all(all.map(title)); ok("each hero has a different quest", new Set(t).size === 3, t.join(" / ")); }
await a.click("text=Logs"); const log = await a.textContent(".logs"); ok("logs tell the story", /wrong result/.test(log) && /hit the boss for/.test(log), log.slice(0, 160)); await a.screenshot({ path: `${SHOTS}/logs-${tag}.png` }); await a.reload(); await a.waitForSelector(".cm-content"); await a.click("text=Logs"); ok("logs survive a refresh", (await a.textContent(".logs")).includes("wrong result")); await a.click("text=Description");
const seen = new Set();
for (let i = 0; i < 60 && !await a.isVisible("text=goblin king has fallen"); i++) {
  if (await a.isVisible(".rest")) { const n = await a.textContent(".rest h3"); if (!seen.has(n)) { seen.add(n); await a.screenshot({ path: `${SHOTS}/rest${seen.size}-${tag}.png` }); } await a.waitForSelector(".rest", { state: "detached", timeout: 12000 }); await a.waitForTimeout(400); if (seen.size) await a.screenshot({ path: `${SHOTS}/room${seen.size + 1}-${tag}.png` }); continue; }
  await Promise.all(all.map(p => strike(p).catch(() => {})));
}
ok("all five rooms beaten", await a.isVisible("text=goblin king has fallen") && a.bosses === 5, `${a.bosses} bosses`); for (const p of all) await p.waitForSelector("text=goblin king has fallen"); await a.waitForTimeout(300); await a.screenshot({ path: `${SHOTS}/raid-won-${tag}.png` });
if (solo) { await a.click("#again"); await a.waitForSelector("#ready"); ok("raid again opens the camp", true); }
ok("no page errors", all.every(p => !p.errs.length), JSON.stringify(all.flatMap(p => p.errs))); await finish(b);
