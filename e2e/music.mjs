/* Music: a tune for every screen, and off means off. The browser is muted, so this counts notes. */
import { launch, player, ok, finish, host, URL_ } from "./lib.mjs";
const b = await launch(), a = await player(b, "Ann");
await a.addInitScript(() => { window.notes = []; const f = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { const o = f.call(this), go = o.start.bind(o); o.start = w => { window.notes.push(Math.round(o.frequency.value)); return go(w); }; return o; }; });
const heard = async ms => { await a.evaluate(() => { window.notes.length = 0; }); await a.waitForTimeout(ms); return a.evaluate(() => window.notes.join()); };
await a.goto(URL_); await a.click("text=Practice"); await a.waitForSelector(".book li"); const practice = await heard(2500); ok("practice has music", practice.length > 0);
await a.goto(URL_); await a.keyboard.press("ArrowDown"); const title = await heard(2500); ok("the title has another tune", title.length > 0 && title !== practice);
await host(a, { mode: "endless", hero: "Bishop" }); const camp = await heard(2500); ok("the camp has another tune", camp.length > 0 && camp !== title); await a.click("#ready"); await a.waitForSelector(".cm-content", { timeout: 15000 }); await a.waitForTimeout(2300); const fight = await heard(2500); ok("the fight has another tune", fight.length > 0 && fight !== camp);
await a.click("text=Menu"); await a.click("text=Music: on"); await a.waitForTimeout(700); ok("music can be turned off", !await heard(1500)); await a.reload(); await a.waitForSelector(".cm-content"); await a.keyboard.press("Shift"); await a.waitForTimeout(2600); ok("and it stays off after a refresh", !await heard(1200)); ok("no page errors", !a.errs.length, a.errs.join()); await finish(b);
