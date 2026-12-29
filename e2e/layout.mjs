/* Layout at desktop, laptop and phone sizes: nothing cut off, no sideways scroll, and a solo duel start. */
import { launch, player, ok, finish, host, SHOTS } from "./lib.mjs";
const b = await launch();
await Promise.all([[1360, 860], [1280, 720], [390, 844]].flatMap(([w, h]) => ["duel", "raid"].map(async mode => {
  const p = await player(b, `${mode}${w}`), tag = `${mode} ${w}x${h}`, phone = w < 600; await p.setViewportSize({ width: w, height: h });
  await host(p, { mode, level: "medium", hero: mode === "raid" ? "Thief" : "Bard" }); const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  ok(tag + " lobby has no sideways scroll", await wide()); await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/l-${mode}${w}-lobby.png`, fullPage: phone });
  ok(tag + " no toast about yourself", !await p.isVisible(".toast"));
  ok(tag + " can start alone", (await p.textContent("#ready")) === "Start alone"); await p.click("#ready"); await p.waitForSelector(".tip1"); await p.waitForTimeout(250); ok(tag + " one tip on the loading screen", await p.locator(".tip1").count() === 1); await p.screenshot({ path: `${SHOTS}/l-${mode}${w}-tips.png` }); await p.waitForSelector(".cm-content", { timeout: 12000 }); await p.waitForTimeout(500);
  ok(tag + " battle has no sideways scroll", await wide());
  if (!phone) { const m = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { page: document.documentElement.scrollHeight - innerHeight, hud: r(".hud").top, belt: Math.round(r(".belt").bottom - innerHeight), ed: Math.round(r(".ed").height) }; }); ok(tag + " fits the window", m.page <= 0 && m.hud === 0 && m.belt <= 0 && m.ed >= 120, JSON.stringify(m)); }
  const seen = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().bottom, b = document.querySelector(".pb"), lim = innerWidth < 900 ? innerHeight : Math.min(innerHeight, y(".pb")); return { ask: y(".ask") <= lim, over: innerWidth < 900 ? 0 : b.scrollHeight - b.clientHeight }; });
  ok(tag + " task shows without scrolling", seen.ask && (h < 800 || phone || seen.over <= 0), JSON.stringify(seen)); ok(tag + " no Esc label, no attack timer", !/Esc |Attacks everyone/.test(await p.textContent("main")));
  await p.screenshot({ path: `${SHOTS}/l-${mode}${w}.png`, fullPage: phone }); ok(tag + " no page errors", !p.errs.length, p.errs.join());
})));
await finish(b);
