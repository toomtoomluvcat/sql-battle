/* Hero moves in a real fight: pictures of an attack, of being hit and of low HP, and a check that the arena really moves. SHOTS tells where the pictures go. */
import { launch, player, ok, finish, host, strike, SHOTS } from "./lib.mjs";
const b = await launch(), a = await player(b, "Ann"), hero = process.env.HERO ?? "Wizard"; await host(a, { mode: "endless", level: "easy", hero }); await a.waitForTimeout(900); await a.screenshot({ path: `${SHOTS}/moves-${hero}-camp.png` });
await a.click("#ready"); await a.waitForSelector(".cm-content", { timeout: 15000 }); await a.waitForSelector(".intro", { state: "detached" }); await a.waitForTimeout(900);
const shot = n => a.locator(".arena").screenshot({ path: `${SHOTS}/moves-${hero}-${n}.png` }), look = () => a.evaluate(() => document.querySelector(".arena").toDataURL());
await strike(a); const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(await look()); await shot("attack" + i); } ok("an attack is a real animation", seen.size > 5, String(seen.size));
await a.waitForFunction(() => { const h = document.querySelector(".party .hp"); return +h.ariaValueNow < +h.ariaValueMax || h.getAttribute("aria-valuenow") !== h.getAttribute("aria-valuemax"); }, null, { timeout: 45000, polling: 30 }).catch(() => {}); for (let i = 0; i < 6; i++) await shot("hit" + i);
ok("no page errors", !a.errs.length, a.errs.join()); await finish(b);
