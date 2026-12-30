/* Story mode: walk through whole runs, alone or with friends (MODE=party), and check every page on the way. */
import { launch, player, host, join, write, answers, ok, finish, SHOTS } from "./lib.mjs";
const party = process.env.MODE === "party", tag = process.env.TAG ?? (party ? "party" : "solo"), size = process.env.SIZE?.split("x").map(Number) ?? [1360, 860], b = await launch(), vp = { width: size[0], height: size[1] };
const ps = [await player(b, "Ann", vp)]; const room = await host(ps[0], { mode: "story", level: "easy", hero: "Wizard" });
await ps[0].screenshot({ path: `${SHOTS}/story-${tag}-lobby.png` });
if (party) { for (const [n, h] of [["Bo", "Warrior"], ["Cy", "Thief"]]) { const p = await player(b, n, vp); ps.push(p); await join(p, room, h, true); } }
await ps[0].click("#ready:not(:disabled)"); for (const p of ps) await p.waitForSelector("main.story");
const t0 = Date.now(), seen = {}, stats = { scenes: 0, quests: 0, dice: 0, votes: 0, one: 0, boss: 0 }; let shots = 0, reloaded = false, wide = true, inside = true;
const shot = async (p, n) => { if (!seen[n]) { seen[n] = 1; shots++; await p.screenshot({ path: `${SHOTS}/story-${tag}-${n}.png` }); } };
const step = p => p.evaluate(() => { const m = document.querySelector("main"); if (m.classList.contains("ending")) return "end"; if (m.classList.contains("quest")) return "quest"; if (m.classList.contains("battle")) return "boss"; if (document.querySelector(".dice")) return "dice"; if (document.querySelector(".picks")) return "pick"; if (document.querySelector("#on")) return document.querySelector("#on").disabled ? "wait" : "on"; if (document.querySelector(".say")) return "say"; return "walk"; });
let k = Number(process.env.SEED ?? 1); const rnd = n => (k = (k * 1103515245 + 12345) & 0x7fffffff) % n;
/* One player's turn. Returns true when the story is over for them. */
async function act(p, i) {
  const s = await step(p); if (s === "end") return true;
  if (s !== "quest" && s !== "boss") { const r = await p.evaluate(() => { const t = document.querySelector(".talk").getBoundingClientRect(), q = document.querySelector(".picks"), g = document.querySelector(".say"); return { wide: document.documentElement.scrollWidth <= innerWidth, inside: t.bottom <= innerHeight && (!q || q.parentElement.scrollHeight <= q.parentElement.clientHeight + 1) && (!g || g.scrollHeight <= g.clientHeight + 1), html: document.querySelector(".talk").innerText.slice(0, 200) }; }).catch(() => null); if (r && !r.wide) { wide = false; await shot(p, "wide"); } if (r && !r.inside) { inside = false; console.log("too tall:", r.html.replace(/\n/g, " | ")); await shot(p, "tall"); } }
  const click = q => p.click(q, { timeout: 1500 }).catch(() => {});
  if (s === "walk") { if (i === 0 && !seen.walk) { await p.waitForTimeout(700); await shot(p, "walk"); } await p.waitForTimeout(120); }
  else if (s === "say") { if (i === 0 && await p.isVisible(".talk .portrait") && stats.scenes < 5 && !seen["say" + stats.scenes]) { await p.waitForTimeout(500); await click(".say"); await shot(p, "say" + stats.scenes); } else { await click(".say"); await click(".say"); } }
  else if (s === "dice") { if (i === 0) { stats.dice++; if (!seen.dice) { await p.waitForTimeout(1300); await shot(p, "dice"); } } await click(".dice"); }
  else if (s === "on") { if (i === 0) await shot(p, "result" + Object.keys(seen).filter(x => x.startsWith("result")).length % 3); await click("#on"); }
  else if (s === "wait") await p.waitForTimeout(150);
  else if (s === "pick") {
    if (await p.locator(".picks [aria-pressed=true]").count()) { await p.waitForTimeout(150); return false; }
    if (i === 0) { stats.scenes++; await p.waitForTimeout(400); const note = await p.textContent(".ask small").catch(() => ""); if (/decision|decides/.test(note)) { stats.one++; await shot(p, "lead"); } else if (/vote/i.test(note)) stats.votes++; await shot(p, "pick" + stats.scenes % 4); }
    else await p.waitForTimeout(380);
    if (i === 0 && !party && stats.scenes === 2 && !reloaded) { reloaded = true; const a = await p.textContent(".ask h3"); await p.reload(); await p.waitForSelector("main.story, main.quest"); if (party) return false; for (let j = 0; j < 40 && !await p.isVisible(".picks"); j++) { await click(".say"); await p.waitForTimeout(100); } ok("a reload comes back to the same scene", await p.textContent(".ask h3") === a); await p.waitForTimeout(400); }
    const l = p.locator(".picks button:not(.off)"), sql = p.locator(".picks button[data-kind=quest]"); if (await sql.count() && rnd(10) < 8) await sql.first().click({ timeout: 1500 }).catch(() => {}); else await l.nth(rnd(Math.max(1, await l.count()))).click({ timeout: 1500 }).catch(() => {});
  } else if (s === "boss") {
    const t = await p.textContent(".pb h3"); if (i === 0) { stats.boss++; await shot(p, "boss"); }
    await write(p, answers[t]); await p.waitForTimeout(i ? 1500 : 750); if (await p.isEnabled("#run").catch(() => false)) await click("#run"); await p.waitForFunction(o => document.querySelector("main.story") || document.querySelector(".pb h3")?.textContent !== o, t, { timeout: 6000 }).catch(() => {});
  } else if (s === "quest") {
    if (i !== 0) { await p.waitForTimeout(200); return false; }
    const t = await p.textContent(".pb h3"); stats.quests++; await p.waitForTimeout(300); await shot(p, "quest"); while (await p.locator(".blot").count()) await p.locator(".blot").first().click({ timeout: 1000 }).catch(() => {});
    if (stats.quests === 1) { await write(p, "SELECT 1"); await p.waitForTimeout(700); const h = await p.evaluate(() => 1); await p.click("#run"); await p.waitForSelector(".out.bad"); ok("a wrong answer keeps the quest open", h === 1 && await p.textContent(".pb h3") === t); }
    await write(p, answers[t]); await p.waitForTimeout(750); await p.click("#run"); await p.waitForSelector("main.story", { timeout: 8000 });
  }
  return false;
}
await Promise.all(ps.map(async (p, i) => { while (Date.now() - t0 < 120000 && !await act(p, i)); }));
for (const p of ps) ok(`${p.name} reached an ending`, await p.isVisible("main.ending h2"), await p.textContent("h2"));
if (party) ok("everyone read the same ending", new Set(await Promise.all(ps.map(p => p.textContent("h2")))).size === 1);
ok("scenes and quests happened", await ps[0].locator(".path li").count() >= 8 && stats.quests >= 3 && stats.boss > 0, JSON.stringify(stats) + ` ${((Date.now() - t0) / 1000).toFixed(0)}s`); ok("text always fits the box", inside); ok("nothing is wider than the screen", wide);
await ps[0].screenshot({ path: `${SHOTS}/story-${tag}-end.png`, fullPage: true }); ok("the road is listed", await ps[0].locator(".path li").count() >= 5);
await ps[0].click("#again"); await ps[0].waitForSelector(".lobby"); ok("another story can start", true); ok("no page errors", ps.every(p => !p.errs.length), ps.flatMap(p => p.errs).join().slice(0, 400)); await finish(b);
