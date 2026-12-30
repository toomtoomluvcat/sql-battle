/* Layout at desktop, laptop and phone sizes: nothing cut off, no sideways scroll, and a solo duel start. */
import { launch, player, ok, finish, host, SHOTS, URL_ } from "./lib.mjs";
const b = await launch();
for (const [w, h] of [[1905, 950], [1280, 720], [390, 844]]) { const p = await player(b, "Front"); await p.setViewportSize({ width: w, height: h }); await p.goto(URL_); await p.waitForSelector(".scores tbody tr:nth-child(10)"); await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/front${w}.png`, fullPage: w < 600 });
  ok(`${w}x${h} the front page shows ten places`, await p.locator(".scores tbody tr").count() === 10); ok(`${w}x${h} the front page fits`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && (innerWidth < 900 || document.documentElement.scrollHeight <= innerHeight && document.querySelector(".front").getBoundingClientRect().bottom < innerHeight))); await p.close(); }
await Promise.all([[1360, 860], [1280, 720], [390, 844]].flatMap(([w, h]) => ["duel", "endless"].map(async mode => {
  const p = await player(b, `${mode}${w}`), tag = `${mode} ${w}x${h}`, phone = w < 600; await p.setViewportSize({ width: w, height: h });
  await host(p, { mode, level: "medium", hero: mode === "endless" ? "Thief" : "Wizard" }); const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  ok(tag + " lobby has no sideways scroll", await wide()); if (!phone) ok(tag + " lobby fits one screen", await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.querySelector("#ready").getBoundingClientRect().bottom < innerHeight && document.querySelector(".wrap").scrollHeight <= document.querySelector(".wrap").clientHeight + 1)); await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/l-${mode}${w}-lobby.png`, fullPage: phone });
  ok(tag + " no toast about yourself", !await p.isVisible(".toast"));
  ok(tag + " can start alone", (await p.textContent("#ready")) === "Start alone"); await p.click("#ready"); await p.waitForSelector(".tip1"); await p.waitForTimeout(250); ok(tag + " one tip on the loading screen", await p.locator(".tip1").count() === 1); await p.screenshot({ path: `${SHOTS}/l-${mode}${w}-tips.png` }); await p.waitForSelector(".cm-content", { timeout: 12000 }); await p.waitForTimeout(500);
  ok(tag + " battle has no sideways scroll", await wide());
  if (!phone) { const m = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { page: document.documentElement.scrollHeight - innerHeight, hud: r(".hud").top, belt: Math.round(r(".belt").bottom - innerHeight), ed: Math.round(r(".ed").height) }; }); ok(tag + " fits the window", m.page <= 0 && m.hud === 0 && m.belt <= 0 && m.ed >= 120, JSON.stringify(m)); }
  const seen = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().bottom, b = document.querySelector(".pb"), lim = innerWidth < 900 ? innerHeight : Math.min(innerHeight, y(".pb")); return { ask: y(".ask") <= lim, over: innerWidth < 900 ? 0 : b.scrollHeight - b.clientHeight }; });
  ok(tag + " task shows without scrolling", seen.ask, JSON.stringify(seen)); ok(tag + " no Esc label, no attack timer", !/Esc |Attacks everyone/.test(await p.textContent("main")));
  await p.screenshot({ path: `${SHOTS}/l-${mode}${w}.png`, fullPage: phone }); ok(tag + " no page errors", !p.errs.length, p.errs.join());
})));
/* Every quest: story, explanation and question in that order, with the question in view before any scrolling. */
const q = await player(b, "Reader"); await q.goto(URL_); await q.click("text=Practice"); await q.waitForSelector(".book li");
for (const [w, h] of [[1360, 860], [1280, 720], [390, 844]]) {
  await q.setViewportSize({ width: w, height: h }); const bad = []; let over = 0; await q.click(".book li:nth-child(1) button"); await q.waitForSelector(".brief");
  for (let i = 0; i < 170; i++) { const r = await q.evaluate(() => { scrollTo(0, 0); const pb = document.querySelector(".pb"), ps = document.querySelectorAll(".brief p"); pb.scrollTop = 0; return { t: document.querySelector(".pb h3").textContent, ok: ps.length === 3 && [...ps].every(p => p.textContent.length > 20) && !!document.querySelector(".why") && ps[2].getBoundingClientRect().bottom <= Math.min(innerHeight, pb.getBoundingClientRect().bottom), over: pb.scrollHeight > pb.clientHeight + 1 }; }); if (!r.ok) bad.push(r.t); if (r.over) over++; await q.click("[aria-label='Next quest']"); await q.waitForTimeout(15); }
  ok(`${w}x${h}: story first, question in view, all 170`, !bad.length, `${bad.join(", ")} (${over} need scrolling to reach the example)`); await q.click("text=All quests"); await q.waitForSelector(".book li"); }
await finish(b);
